import type {MemoryEntry} from '../types';
import {aggregateSubtaskResults} from './aggregator';
import {requiresUserApproval} from './approvalGate';
import {selectBestAgentForSubtask} from './agentSelector';
import type {AgentCapabilityRecord} from './capabilityRegistry';
import {
  LoopGuardError,
  createAgentHandoff,
  createCollaborationMessage,
} from './communicator';
import {detectOutputConflicts} from './conflictDetector';
import {
  getReadySubtasks,
  propagateBlockedDependencies,
  validateDependencyGraph,
} from './dependencyGraph';
import {reviseMissionPlanForRecovery} from './planner';
import {buildFinalMissionReport} from './reporter';
import {createResourceTracker} from './resourceTracker';
import {
  MissionExecutionRunSchema,
  SubtaskExecuteOutputSchema,
  type CollaborationMessage,
  type ConflictFinding,
  type MissionExecutionRun,
  type MissionSubtask,
  type TimelineEvent,
  type VerificationReport,
} from './schemas';
import {verifyMissionDeterministically} from './verifier';
import {
  MissionWorkingMemoryStore,
  buildSharedTaskContext,
} from './workingMemory';

/* ---------- AUTONOMOUS MULTI-AGENT MISSION EXECUTOR (ALL 20 MODULES) ---------- */

export interface AgentDispatchInput {
  executionId: string;
  correlationId: string;
  subtask: MissionSubtask;
  agentId: string;
  compiledPrompt: string;
  signal?: AbortSignal;
}

export interface AgentDispatchOutput {
  output: string;
  modelUsed: string;
  latencyMs: number;
  usedFallback?: boolean;
  tokensActual?: number;
}

export type MissionAgentDispatcher = (
  input: AgentDispatchInput,
) => Promise<AgentDispatchOutput>;

export type MissionConsolidator = (params: {
  executionId: string;
  objective: string;
  synthesisPrompt: string;
  signal?: AbortSignal;
}) => Promise<AgentDispatchOutput>;

export type MissionVerifierFn = (params: {
  objective: string;
  consolidatedOutput: string;
  subtasks: MissionSubtask[];
  conflicts: ConflictFinding[];
  signal?: AbortSignal;
}) => Promise<VerificationReport>;

export interface MissionExecutionOptions {
  enforceApprovalGates?: boolean;
  enableVerification?: boolean;
  enableAutoReplan?: boolean;
  maxCallsBudget?: number;
  maxTokensBudget?: number;
  retryBackoffBaseMs?: number;
  signal?: AbortSignal;
  onUpdate?: (snapshot: MissionExecutionRun) => void;
}

let seqCounter = 0;
function nextEngineId(prefix: string): string {
  seqCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${seqCounter}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isAbortLikeError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (!err || typeof err !== 'object') return false;
  return (err as {name?: unknown}).name === 'AbortError';
}

function isNonRecoverableAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /GEMINI_API_KEY|PERMISSION_DENIED|API_KEY_INVALID|401|403/i.test(msg);
}

function withSubtaskTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  subtaskTitle: string,
  externalSignal?: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `Subtask "${subtaskTitle}" timed out after ${timeoutMs}ms.`,
        ),
      );
    }, timeoutMs);

    const onAbort = () => {
      clearTimeout(timer);
      const abortErr = new Error('Mission execution aborted by user.');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };

    if (externalSignal?.aborted) {
      onAbort();
      return;
    }

    externalSignal?.addEventListener('abort', onAbort, {once: true});

    promise.then(
      (res) => {
        clearTimeout(timer);
        externalSignal?.removeEventListener('abort', onAbort);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        externalSignal?.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

/**
 * Runs an autonomous multi-agent mission DAG with:
 * - Parallel execution of independent subtasks (Module 08)
 * - Sequential dependency enforcement & cascade blocking (Modules 09, 10)
 * - Authorized agent comms & safe handoffs with loop guards (Modules 04, 05, 11)
 * - Isolated working memory per executionId (Modules 06, 12)
 * - Retries, timeouts & fallback agent selection (Module 17)
 * - Approval gates pausing sensitive steps (Module 19)
 * - Conflict detection, output verification & automatic replanning (Modules 14, 15, 16)
 * - Resource budget tracking & final report generation (Modules 18, 20)
 */
export async function executeAutonomousMission(params: {
  initialRun: MissionExecutionRun;
  registry: AgentCapabilityRecord[];
  approvedUserMemories: MemoryEntry[];
  dispatchAgent: MissionAgentDispatcher;
  consolidateResults?: MissionConsolidator;
  verifyDeliverable?: MissionVerifierFn;
  options?: MissionExecutionOptions;
}): Promise<MissionExecutionRun> {
  const opts = params.options ?? {};
  const enforceApprovalGates = opts.enforceApprovalGates ?? true;
  const enableVerification = opts.enableVerification ?? true;
  const enableAutoReplan = opts.enableAutoReplan ?? true;
  const retryBackoffBaseMs = opts.retryBackoffBaseMs ?? 120;

  let run: MissionExecutionRun = MissionExecutionRunSchema.parse({
    ...params.initialRun,
    status: 'running',
    errorMessage: undefined,
  });

  const memoryStore = new MissionWorkingMemoryStore(run.workingMemory);
  const resourceTracker = createResourceTracker({
    maxCallsBudget: opts.maxCallsBudget ?? run.resourceUsage.maxCallsBudget,
    maxTokensBudget: opts.maxTokensBudget ?? run.resourceUsage.maxTokensBudget,
  });

  const emitTimeline = (
    type: TimelineEvent['type'],
    message: string,
    extra?: {subtaskId?: string; agentId?: string; durationMs?: number},
  ) => {
    run.timeline = [
      ...run.timeline,
      {
        id: nextEngineId('evt'),
        executionId: run.executionId,
        correlationId: run.correlationId,
        type,
        message,
        timestamp: new Date().toISOString(),
        ...extra,
      },
    ];
  };

  const pushMessage = (msg: CollaborationMessage) => {
    run.communications = [...run.communications, msg];
  };

  const syncState = () => {
    run.workingMemory = memoryStore.getEntries(run.executionId);
    run.resourceUsage = resourceTracker.snapshot();
    opts.onUpdate?.({...run});
  };

  // Validate dependency graph first (Module 10)
  const graphCheck = validateDependencyGraph(run.subtasks);
  if (!graphCheck.valid) {
    run.status = 'failed';
    run.errorMessage = graphCheck.error;
    run.completedAt = new Date().toISOString();
    emitTimeline('mission_failed', graphCheck.error ?? 'Invalid dependency DAG.');
    syncState();
    return run;
  }

  emitTimeline(
    'mission_started',
    `Started autonomous mission (${run.subtasks.length} subtasks, concurrency limit ${run.concurrencyLimit}).`,
  );
  syncState();

  let currentWave = 0;

  const executeSingleSubtask = async (subtaskId: string): Promise<void> => {
    const idx = run.subtasks.findIndex((s) => s.id === subtaskId);
    if (idx === -1) return;
    let subtask = {...run.subtasks[idx]};

    // Check Approval Gate (Module 19)
    if (requiresUserApproval(subtask, enforceApprovalGates)) {
      subtask.status = 'awaiting_approval';
      subtask.approvalStatus = 'pending';
      run.subtasks[idx] = subtask;
      try {
        pushMessage(
          createCollaborationMessage({
            id: nextEngineId('msg'),
            executionId: run.executionId,
            correlationId: subtask.correlationId,
            fromAgentId: 'manager',
            toAgentId: subtask.agentId,
            subtaskId: subtask.id,
            stepNumber: subtask.stepNumber,
            messageType: 'approval_request',
            hopCount: 1,
            summary: `Subtask #${subtask.stepNumber} requires explicit user approval (${subtask.sensitiveReason ?? 'High-impact action'}).`,
            payload: subtask.instructions,
            registry: params.registry,
            existingMessages: run.communications,
          }),
        );
      } catch {
        // Non-fatal logging failure
      }
      emitTimeline(
        'approval_required',
        `Paused Step #${subtask.stepNumber} (${subtask.title}) awaiting user approval.`,
        {subtaskId: subtask.id, agentId: subtask.agentId},
      );
      syncState();
      return;
    }

    // Check Resource Budget (Module 18)
    const budgetCheck = resourceTracker.canDispatch();
    if (!budgetCheck.allowed) {
      subtask.status = 'failed';
      subtask.errorMessage = budgetCheck.reason;
      run.subtasks[idx] = subtask;
      emitTimeline('subtask_failed', budgetCheck.reason ?? 'Budget exceeded.', {
        subtaskId: subtask.id,
        agentId: subtask.agentId,
      });
      syncState();
      return;
    }

    // Emit delegation + upstream handoffs (Modules 05 & 11)
    try {
      pushMessage(
        createCollaborationMessage({
          id: nextEngineId('msg'),
          executionId: run.executionId,
          correlationId: subtask.correlationId,
          fromAgentId: 'manager',
          toAgentId: subtask.agentId,
          subtaskId: subtask.id,
          stepNumber: subtask.stepNumber,
          messageType: 'delegation',
          hopCount: 1,
          summary: `Delegated Step #${subtask.stepNumber} (${subtask.title}) to ${subtask.agentId}.`,
          payload: subtask.instructions,
          registry: params.registry,
          existingMessages: run.communications,
        }),
      );

      for (const depStep of subtask.dependsOn) {
        const upstream = run.subtasks.find((s) => s.stepNumber === depStep);
        if (upstream && upstream.status === 'completed') {
          const handoff = createAgentHandoff({
            id: nextEngineId('msg'),
            executionId: run.executionId,
            fromSubtask: upstream,
            toSubtask: subtask,
            hopCount: 2,
            registry: params.registry,
            existingMessages: run.communications,
          });
          pushMessage(handoff);
          emitTimeline(
            'subtask_handoff',
            handoff.summary,
            {subtaskId: subtask.id, agentId: subtask.agentId},
          );
        }
      }
    } catch (commErr) {
      if (commErr instanceof LoopGuardError) {
        subtask.status = 'failed';
        subtask.errorMessage = commErr.message;
        run.subtasks[idx] = subtask;
        emitTimeline('subtask_failed', commErr.message, {
          subtaskId: subtask.id,
          agentId: subtask.agentId,
        });
        syncState();
        return;
      }
    }

    subtask = {
      ...subtask,
      status: 'running',
      startedAt: new Date().toISOString(),
      errorMessage: undefined,
    };
    run.subtasks[idx] = subtask;
    emitTimeline(
      'subtask_started',
      `Running Step #${subtask.stepNumber}: ${subtask.title} on ${subtask.agentId}.`,
      {subtaskId: subtask.id, agentId: subtask.agentId},
    );
    syncState();

    const compiledPrompt = buildSharedTaskContext({
      executionId: run.executionId,
      objective: run.objective,
      subtask,
      allSubtasks: run.subtasks,
      workingMemory: memoryStore.getEntries(run.executionId),
      approvedUserMemories: params.approvedUserMemories,
    });

    // Retry + Fallback Agent Recovery Loop (Module 17)
    let activeAgentId = subtask.agentId;
    let usedFallbackAgent = false;
    const totalAttemptsAllowed = subtask.maxRetries + 1;

    for (let attempt = 1; attempt <= totalAttemptsAllowed; attempt += 1) {
      if (opts.signal?.aborted) {
        subtask.status = 'cancelled';
        subtask.errorMessage = 'Cancelled by user.';
        run.subtasks[idx] = subtask;
        syncState();
        return;
      }

      const attemptStart = Date.now();
      try {
        const rawRes = await withSubtaskTimeout(
          params.dispatchAgent({
            executionId: run.executionId,
            correlationId: subtask.correlationId,
            subtask,
            agentId: activeAgentId,
            compiledPrompt,
            signal: opts.signal,
          }),
          subtask.timeoutMs,
          subtask.title,
          opts.signal,
        );

        const validated = SubtaskExecuteOutputSchema.parse(rawRes);

        resourceTracker.recordSuccess({
          modelUsed: validated.modelUsed,
          latencyMs: validated.latencyMs,
          promptText: compiledPrompt,
          outputText: validated.output,
          actualTokens: validated.tokensActual,
        });

        subtask = {
          ...subtask,
          agentId: activeAgentId,
          usedFallbackAgent,
          status: 'completed',
          output: validated.output,
          modelUsed: validated.modelUsed,
          latencyMs: validated.latencyMs,
          tokensEstimated: Math.max(
            1,
            Math.ceil((compiledPrompt.length + validated.output.length) / 4),
          ),
          tokensActual: validated.tokensActual,
          retryCount: attempt - 1,
          completedAt: new Date().toISOString(),
          errorMessage: undefined,
        };
        run.subtasks[idx] = subtask;

        memoryStore.write({
          id: nextEngineId('wmem'),
          executionId: run.executionId,
          correlationId: subtask.correlationId,
          authorAgentId: activeAgentId,
          key: `step_${subtask.stepNumber}_result`,
          value: validated.output.slice(0, 1500),
        });

        try {
          pushMessage(
            createCollaborationMessage({
              id: nextEngineId('msg'),
              executionId: run.executionId,
              correlationId: subtask.correlationId,
              fromAgentId: activeAgentId,
              toAgentId: 'manager',
              subtaskId: subtask.id,
              stepNumber: subtask.stepNumber,
              messageType: 'result',
              hopCount: 2,
              summary: `${activeAgentId} completed Step #${subtask.stepNumber} via ${validated.modelUsed} (${validated.latencyMs} ms).`,
              payload: validated.output.slice(0, 2000),
              registry: params.registry,
              existingMessages: run.communications,
            }),
          );
        } catch {
          // Non-fatal
        }

        emitTimeline(
          'subtask_completed',
          `Completed Step #${subtask.stepNumber} (${activeAgentId}, ${validated.latencyMs} ms).`,
          {
            subtaskId: subtask.id,
            agentId: activeAgentId,
            durationMs: validated.latencyMs,
          },
        );
        syncState();
        return;
      } catch (err) {
        const elapsed = Date.now() - attemptStart;
        if (isAbortLikeError(err, opts.signal)) {
          subtask.status = 'cancelled';
          subtask.errorMessage = 'Mission cancelled by user.';
          run.subtasks[idx] = subtask;
          syncState();
          return;
        }

        const errMsg = err instanceof Error ? err.message : 'Subtask execution failed.';
        const isRateLimit = /429|rate limit|quota/i.test(errMsg);
        resourceTracker.recordFailure({
          latencyMs: elapsed,
          isRateLimit,
          promptText: compiledPrompt,
        });

        if (isNonRecoverableAuthError(err) || attempt >= totalAttemptsAllowed) {
          subtask = {
            ...subtask,
            agentId: activeAgentId,
            usedFallbackAgent,
            status: 'failed',
            retryCount: attempt - 1,
            errorMessage: errMsg,
            latencyMs: elapsed,
            completedAt: new Date().toISOString(),
          };
          run.subtasks[idx] = subtask;

          try {
            pushMessage(
              createCollaborationMessage({
                id: nextEngineId('msg'),
                executionId: run.executionId,
                correlationId: subtask.correlationId,
                fromAgentId: activeAgentId,
                toAgentId: 'manager',
                subtaskId: subtask.id,
                stepNumber: subtask.stepNumber,
                messageType: 'error',
                hopCount: 2,
                summary: `Step #${subtask.stepNumber} failed on ${activeAgentId}: ${errMsg}`,
                payload: errMsg,
                registry: params.registry,
                existingMessages: run.communications,
              }),
            );
          } catch {
            // Ignore
          }

          emitTimeline(
            'subtask_failed',
            `Failed Step #${subtask.stepNumber} on ${activeAgentId}: ${errMsg}`,
            {subtaskId: subtask.id, agentId: activeAgentId, durationMs: elapsed},
          );
          syncState();
          return;
        }

        // Recoverable failure -> retry with backoff, and switch to alternative fallback agent on final retry
        emitTimeline(
          'subtask_retried',
          `Retrying Step #${subtask.stepNumber} (attempt ${attempt + 1}/${totalAttemptsAllowed}) after error: ${errMsg}`,
          {subtaskId: subtask.id, agentId: activeAgentId},
        );

        if (attempt === totalAttemptsAllowed - 1) {
          const fallbackPick = selectBestAgentForSubtask(
            `${subtask.title} ${subtask.objective}`,
            params.registry,
            {
              preferredAgentId: subtask.fallbackAgentId,
              excludeAgentIds: [activeAgentId],
            },
          );
          if (fallbackPick.selectedAgentId !== activeAgentId) {
            activeAgentId = fallbackPick.selectedAgentId;
            usedFallbackAgent = true;
            emitTimeline(
              'fallback_agent_selected',
              `Failure recovery switched Step #${subtask.stepNumber} to alternative agent "${activeAgentId}".`,
              {subtaskId: subtask.id, agentId: activeAgentId},
            );
          }
        }

        syncState();
        if (retryBackoffBaseMs > 0) {
          await sleep(retryBackoffBaseMs * Math.pow(2, attempt - 1));
        }
      }
    }
  };

  // Wave Loop + Auto-Replanning Loop
  const runWaves = async (): Promise<
    'done' | 'cancelled' | 'awaiting_approval'
  > => {
    while (true) {
      if (opts.signal?.aborted) {
        run.status = 'cancelled';
        run.completedAt = new Date().toISOString();
        emitTimeline('mission_cancelled', 'Mission cancelled by user.');
        syncState();
        return 'cancelled';
      }

      // Propagate blocked downstream steps whenever prerequisites failed/cancelled
      run.subtasks = propagateBlockedDependencies(run.subtasks);

      const ready = getReadySubtasks(run.subtasks);
      if (ready.length === 0) {
        return 'done';
      }

      currentWave += 1;
      emitTimeline(
        'wave_started',
        `Execution Wave #${currentWave}: scheduling ${ready.length} ready subtask(s) (concurrency ${run.concurrencyLimit}).`,
      );
      syncState();

      // Bounded Concurrency Worker Pool (Module 08)
      const queue = [...ready];
      const workerCount = Math.min(run.concurrencyLimit, queue.length);
      const workers = Array.from({length: workerCount}, async () => {
        while (queue.length > 0) {
          const nextTask = queue.shift();
          if (!nextTask) break;
          await executeSingleSubtask(nextTask.id);
        }
      });

      await Promise.all(workers);

      // Pause cleanly if any subtask is awaiting approval gate
      const awaiting = run.subtasks.some((s) => s.status === 'awaiting_approval');
      if (awaiting) {
        run.status = 'awaiting_approval';
        syncState();
        return 'awaiting_approval';
      }
    }
  };

  const initialWaveOutcome = await runWaves();

  if (
    initialWaveOutcome === 'cancelled' ||
    initialWaveOutcome === 'awaiting_approval'
  ) {
    return run;
  }

  // Conflict Detection (Module 14) & Aggregation (Module 13)
  let conflicts = detectOutputConflicts(run.subtasks);
  run.conflicts = conflicts;
  if (conflicts.length > 0) {
    emitTimeline(
      'conflict_detected',
      `Detected ${conflicts.length} cross-agent output contradiction(s).`,
    );
  }

  let aggregated = aggregateSubtaskResults({
    objective: run.objective,
    subtasks: run.subtasks,
    conflicts,
  });

  if (aggregated.completedCount > 0 && params.consolidateResults) {
    const budgetOk = resourceTracker.canDispatch();
    if (budgetOk.allowed) {
      try {
        const synth = await params.consolidateResults({
          executionId: run.executionId,
          objective: run.objective,
          synthesisPrompt: aggregated.synthesisPrompt,
          signal: opts.signal,
        });
        resourceTracker.recordSuccess({
          modelUsed: synth.modelUsed,
          latencyMs: synth.latencyMs,
          promptText: aggregated.synthesisPrompt,
          outputText: synth.output,
          actualTokens: synth.tokensActual,
        });
        run.consolidatedOutput = synth.output;
      } catch {
        run.consolidatedOutput = aggregated.deterministicConsolidatedMarkdown;
      }
    } else {
      run.consolidatedOutput = aggregated.deterministicConsolidatedMarkdown;
    }
  } else {
    run.consolidatedOutput = aggregated.deterministicConsolidatedMarkdown;
  }

  // Output Verification (Module 15) + Automatic Replanning (Module 16)
  if (enableVerification && !opts.signal?.aborted) {
    run.status = 'verifying';
    syncState();

    const runVerification = async (): Promise<VerificationReport> => {
      if (params.verifyDeliverable) {
        try {
          return await params.verifyDeliverable({
            objective: run.objective,
            consolidatedOutput: run.consolidatedOutput ?? '',
            subtasks: run.subtasks,
            conflicts,
            signal: opts.signal,
          });
        } catch {
          // Graceful deterministic fallback if verifier API fails
        }
      }
      return verifyMissionDeterministically({
        objective: run.objective,
        subtasks: run.subtasks,
        consolidatedOutput: run.consolidatedOutput ?? '',
        conflicts,
      });
    };

    let verification = await runVerification();
    run.verificationReport = verification;
    emitTimeline('verification_completed', verification.summary);

    if (
      enableAutoReplan &&
      verification.status === 'needs_replan' &&
      run.replanCount < run.maxReplanAttempts &&
      resourceTracker.canDispatch().allowed
    ) {
      run.status = 'replanning';
      run.replanCount += 1;

      const revised = reviseMissionPlanForRecovery({
        executionId: run.executionId,
        objective: run.objective,
        existingSubtasks: run.subtasks,
        verification,
        conflicts,
        registry: params.registry,
        replanCycle: run.replanCount,
      });
      run.subtasks = revised.revisedSubtasks;
      emitTimeline('plan_revised', revised.revisionSummary);
      syncState();

      const replanWaveOutcome = await runWaves();

      if (
        replanWaveOutcome === 'cancelled' ||
        replanWaveOutcome === 'awaiting_approval'
      ) {
        return run;
      }

      conflicts = detectOutputConflicts(run.subtasks);
      run.conflicts = conflicts;
      aggregated = aggregateSubtaskResults({
        objective: run.objective,
        subtasks: run.subtasks,
        conflicts,
      });
      run.consolidatedOutput = aggregated.deterministicConsolidatedMarkdown;

      if (aggregated.completedCount > 0 && params.consolidateResults && resourceTracker.canDispatch().allowed) {
        try {
          const synth = await params.consolidateResults({
            executionId: run.executionId,
            objective: run.objective,
            synthesisPrompt: aggregated.synthesisPrompt,
            signal: opts.signal,
          });
          resourceTracker.recordSuccess({
            modelUsed: synth.modelUsed,
            latencyMs: synth.latencyMs,
            promptText: aggregated.synthesisPrompt,
            outputText: synth.output,
            actualTokens: synth.tokensActual,
          });
          run.consolidatedOutput = synth.output;
        } catch {
          // Keep aggregated markdown
        }
      }

      verification = await runVerification();
      run.verificationReport = verification;
      emitTimeline('verification_completed', verification.summary);
    }
  }

  // Final Status & Mission Report (Module 20)
  const completedCount = run.subtasks.filter(
    (s) => s.status === 'completed',
  ).length;
  const failedCount = run.subtasks.filter(
    (s) => s.status === 'failed' || s.status === 'blocked',
  ).length;

  const finalStatus: 'completed' | 'partial' | 'failed' =
    completedCount === 0
      ? 'failed'
      : failedCount > 0
        ? 'partial'
        : 'completed';

  run.status = finalStatus;
  run.completedAt = new Date().toISOString();
  if (finalStatus === 'failed') {
    run.errorMessage =
      run.subtasks.find((s) => s.errorMessage)?.errorMessage ??
      'All mission subtasks failed.';
    emitTimeline('mission_failed', run.errorMessage);
  } else {
    emitTimeline(
      'mission_completed',
      `Mission finished (${finalStatus}): ${completedCount}/${run.subtasks.length} subtasks completed.`,
    );
  }

  syncState();

  run.finalReport = buildFinalMissionReport({
    executionId: run.executionId,
    correlationId: run.correlationId,
    objective: run.objective,
    status: finalStatus,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    subtasks: run.subtasks,
    registry: params.registry,
    conflicts: run.conflicts,
    verificationReport: run.verificationReport,
    resourceUsage: run.resourceUsage,
    replanCount: run.replanCount,
    deliverables: run.consolidatedOutput ?? '',
  });

  opts.onUpdate?.({...run});
  return run;
}
