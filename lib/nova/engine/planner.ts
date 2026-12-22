import {detectSensitiveAction} from './approvalGate';
import {selectBestAgentForSubtask} from './agentSelector';
import type {AgentCapabilityRecord} from './capabilityRegistry';
import {
  decomposeMissionDeterministically,
  inferPriorityFromText,
  type DecomposedMissionPlan,
} from './decomposer';
import {validateDependencyGraph} from './dependencyGraph';
import {
  MissionSubtaskSchema,
  type ConflictFinding,
  type MissionSubtask,
  type VerificationReport,
} from './schemas';
import type {BrainPlanResponse} from '../types';

/* ---------- MODULES 07 & 16: CENTRAL BRAIN PLANNING & AUTOMATIC REPLANNING ---------- */

export function buildMissionPlanFromBrainResponse(params: {
  brainPlan: BrainPlanResponse;
  executionId: string;
  registry: AgentCapabilityRecord[];
}): DecomposedMissionPlan {
  const priority = inferPriorityFromText(params.brainPlan.objective);

  const subtasks: MissionSubtask[] = params.brainPlan.steps.map((step, idx) => {
    const stepNumber = idx + 1;
    const targetRec = params.registry.find(
      (r) => r.agentId === step.agentId && r.enabled,
    );
    const selected = targetRec
      ? {
          agentId: targetRec.agentId,
          fallbackAgentId: params.registry.find(
            (r) => r.enabled && r.agentId !== targetRec.agentId,
          )?.agentId,
          outputContract: targetRec.outputContract,
        }
      : (() => {
          const dyn = selectBestAgentForSubtask(
            `${step.title} ${step.instructions}`,
            params.registry,
          );
          const dynRec = params.registry.find(
            (r) => r.agentId === dyn.selectedAgentId,
          );
          return {
            agentId: dyn.selectedAgentId,
            fallbackAgentId: dyn.fallbackAgentId,
            outputContract:
              dynRec?.outputContract ?? 'Structured specialist output.',
          };
        })();

    const rawDeps =
      'dependsOn' in step && Array.isArray((step as {dependsOn?: unknown}).dependsOn)
        ? ((step as {dependsOn?: number[]}).dependsOn ?? [])
        : typeof step.dependsOnStep === 'number'
          ? [step.dependsOnStep]
          : [];

    const validDeps = rawDeps.filter(
      (d) => Number.isInteger(d) && d >= 1 && d !== stepNumber && d <= params.brainPlan.steps.length,
    );

    const sensitive = detectSensitiveAction(
      `${step.title} ${step.instructions}`,
    );

    return MissionSubtaskSchema.parse({
      id: `${params.executionId}_st_${stepNumber}`,
      correlationId: `corr_${params.executionId}_${stepNumber}`,
      stepNumber,
      title: step.title.slice(0, 150),
      objective: step.instructions.slice(0, 900),
      instructions: step.instructions.slice(0, 7500),
      expectedOutput: selected.outputContract,
      agentId: selected.agentId,
      fallbackAgentId: selected.fallbackAgentId,
      category: step.category,
      dependsOn: validDeps,
      priority,
      sensitiveAction: sensitive.isSensitive,
      sensitiveReason: sensitive.reason,
      approvalStatus: sensitive.isSensitive ? 'pending' : 'not_required',
      status: 'pending',
      retryCount: 0,
      maxRetries: 2,
      timeoutMs: 25000,
    });
  });

  const graphCheck = validateDependencyGraph(subtasks);
  if (!graphCheck.valid) {
    // Normalize into safe linear chain if upstream LLM returned an invalid cycle
    for (let i = 0; i < subtasks.length; i += 1) {
      subtasks[i].dependsOn = i > 0 ? [subtasks[i - 1].stepNumber] : [];
    }
  }

  return {
    objective: params.brainPlan.objective,
    understanding: params.brainPlan.understanding,
    categories: params.brainPlan.categories,
    coordinationStrategy: params.brainPlan.coordinationStrategy,
    planMode: params.brainPlan.planMode,
    subtasks,
  };
}

export function createMissionPlan(params: {
  objective: string;
  executionId: string;
  registry: AgentCapabilityRecord[];
  brainPlan?: BrainPlanResponse;
}): DecomposedMissionPlan {
  if (params.brainPlan && params.brainPlan.steps.length > 0) {
    return buildMissionPlanFromBrainResponse({
      brainPlan: params.brainPlan,
      executionId: params.executionId,
      registry: params.registry,
    });
  }
  return decomposeMissionDeterministically(
    params.objective,
    params.executionId,
    params.registry,
  );
}

/**
 * MODULE 16: Automatic Replanning
 * Injects corrective / reconciliation subtasks depending on previously completed steps
 * when output verification detects gaps or high-severity cross-agent conflicts.
 */
export function reviseMissionPlanForRecovery(params: {
  executionId: string;
  objective: string;
  existingSubtasks: MissionSubtask[];
  verification: VerificationReport;
  conflicts: ConflictFinding[];
  registry: AgentCapabilityRecord[];
  replanCycle: number;
}): {
  revisedSubtasks: MissionSubtask[];
  addedSubtasks: MissionSubtask[];
  revisionSummary: string;
} {
  const maxStep = params.existingSubtasks.reduce(
    (max, s) => Math.max(max, s.stepNumber),
    0,
  );
  const completedDeps = params.existingSubtasks
    .filter((s) => s.status === 'completed')
    .map((s) => s.stepNumber);

  const nextStepNum = maxStep + 1;
  const conflictDesc = params.conflicts.map((c) => c.description).join(' ');
  const gapDesc = params.verification.gaps.join(' ');

  const targetSelection = selectBestAgentForSubtask(
    params.conflicts.length > 0
      ? `security manager verify reconcile conflict ${conflictDesc}`
      : `reconcile verify quality gaps ${gapDesc}`,
    params.registry,
    {preferredAgentId: 'manager'},
  );

  const corrective = MissionSubtaskSchema.parse({
    id: `${params.executionId}_replan_${params.replanCycle}_${nextStepNum}`,
    correlationId: `corr_${params.executionId}_r${params.replanCycle}_${nextStepNum}`,
    stepNumber: nextStepNum,
    title:
      params.conflicts.length > 0
        ? `Conflict Resolution & Verification (Cycle ${params.replanCycle})`
        : `Deliverable Gap Remediation (Cycle ${params.replanCycle})`,
    objective: `Resolve verification findings: ${gapDesc || conflictDesc || 'Complete missing acceptance criteria.'}`,
    instructions: `Central Brain triggered Automatic Replanning (Cycle ${params.replanCycle}) for mission "${params.objective}".\n\nVerification Gaps:\n${params.verification.gaps.join('\n') || 'None'}\n\nCross-Agent Conflicts:\n${conflictDesc || 'None'}\n\nProduce a reconciled, verified correction resolving all gaps cleanly.`,
    expectedOutput:
      'Reconciled technical resolution explicitly resolving conflicts and closing every acceptance gap.',
    agentId: targetSelection.selectedAgentId,
    fallbackAgentId: targetSelection.fallbackAgentId,
    category: 'Verification & Replanning',
    dependsOn: completedDeps,
    priority: 'high',
    sensitiveAction: false,
    approvalStatus: 'not_required',
    status: 'pending',
    retryCount: 0,
    maxRetries: 2,
    timeoutMs: 25000,
  });

  // Reset previously failed non-blocked subtasks only if they were simple transient failures;
  // otherwise keep history immutable and append corrective subtask cleanly.
  const revisedSubtasks = [...params.existingSubtasks, corrective];
  return {
    revisedSubtasks,
    addedSubtasks: [corrective],
    revisionSummary: `Central Brain added Step #${nextStepNum} (${corrective.title}) assigned to ${corrective.agentId}.`,
  };
}
