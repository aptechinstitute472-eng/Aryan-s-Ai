import {detectSensitiveAction} from './approvalGate';
import {selectBestAgentForSubtask} from './agentSelector';
import type {AgentCapabilityRecord} from './capabilityRegistry';
import {
  MissionSubtaskSchema,
  type MissionSubtask,
} from './schemas';
import type {TaskPriority} from '../types';

/* ---------- MODULE 02: INTELLIGENT TASK DECOMPOSITION ---------- */

export interface DecomposedMissionPlan {
  objective: string;
  understanding: string;
  categories: string[];
  coordinationStrategy: string;
  planMode: 'gemini-brain' | 'deterministic-decomposer';
  subtasks: MissionSubtask[];
}

function makeSubtaskId(executionId: string, stepNumber: number): string {
  return `${executionId}_st_${stepNumber}`;
}

function makeCorrelationId(executionId: string, stepNumber: number): string {
  return `corr_${executionId}_${stepNumber}`;
}

export function inferPriorityFromText(text: string): TaskPriority {
  const lower = text.toLowerCase();
  if (/(urgent|critical|outage|incident|asap|breach)/i.test(lower)) {
    return 'urgent';
  }
  if (/(important|security|audit|production|release|architecture)/i.test(lower)) {
    return 'high';
  }
  return 'normal';
}

/**
 * Splits a complex command into independent parallelizable clauses +
 * sequential verification/synthesis stage cleanly with Zod validation.
 */
export function decomposeMissionDeterministically(
  rawObjective: string,
  executionId: string,
  registry: AgentCapabilityRecord[],
): DecomposedMissionPlan {
  const objective = rawObjective.trim();
  const priority = inferPriorityFromText(objective);

  // Split by semantic connectors while preserving compound domain clauses
  const rawClauses = objective
    .split(/(?:\n+|;\s+|\.\s+|\band also\b|\bthen\b|,\s+and\s+)/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 8);

  const clauses = rawClauses.length > 0 ? rawClauses.slice(0, 4) : [objective];
  const subtasks: MissionSubtask[] = [];
  const usedAgents = new Set<string>();

  // Detect explicit sequential chaining keywords ("then", "after", "based on")
  const hasExplicitSequence = /\b(then|after that|followed by|based on)\b/i.test(
    objective,
  );

  clauses.forEach((clause, idx) => {
    const stepNumber = idx + 1;
    const selection = selectBestAgentForSubtask(clause, registry, {
      excludeAgentIds:
        clauses.length > 1 ? Array.from(usedAgents) : undefined,
    });
    usedAgents.add(selection.selectedAgentId);

    const rec = registry.find((r) => r.agentId === selection.selectedAgentId);
    const sensitive = detectSensitiveAction(clause);

    const dependsOn: number[] =
      hasExplicitSequence && idx > 0 ? [idx] : [];

    const candidate = MissionSubtaskSchema.parse({
      id: makeSubtaskId(executionId, stepNumber),
      correlationId: makeCorrelationId(executionId, stepNumber),
      stepNumber,
      title: `${rec?.shortName ?? 'Specialist'}: ${clause.slice(0, 44)}${clause.length > 44 ? '…' : ''}`,
      objective: clause,
      instructions: `Execute subtask ${stepNumber} for overall mission: "${objective}". Focus specifically on: ${clause}`,
      expectedOutput: rec?.outputContract ?? 'Structured specialist deliverable.',
      agentId: selection.selectedAgentId,
      fallbackAgentId: selection.fallbackAgentId,
      category: rec?.specialty ?? 'General Execution',
      dependsOn,
      priority,
      sensitiveAction: sensitive.isSensitive,
      sensitiveReason: sensitive.reason,
      approvalStatus: sensitive.isSensitive ? 'pending' : 'not_required',
      status: 'pending',
      retryCount: 0,
      maxRetries: 2,
      timeoutMs: 25000,
    });

    subtasks.push(candidate);
  });

  // Add a dependent final review/integration step when multiple parallel branches exist
  if (subtasks.length >= 2) {
    const stepNumber = subtasks.length + 1;
    const parallelDeps = subtasks.map((s) => s.stepNumber);
    const hasManager = registry.some(
      (r) => r.agentId === 'manager' && r.enabled,
    );
    const finalAgent = hasManager
      ? registry.find((r) => r.agentId === 'manager')
      : registry.find((r) => r.enabled);

    if (finalAgent) {
      subtasks.push(
        MissionSubtaskSchema.parse({
          id: makeSubtaskId(executionId, stepNumber),
          correlationId: makeCorrelationId(executionId, stepNumber),
          stepNumber,
          title: 'Manager Integration & Acceptance Synthesis',
          objective: 'Consolidate all upstream agent deliverables and validate cohesion.',
          instructions: `Synthesize outputs from Steps ${parallelDeps.join(', ')} into one unified deliverable satisfying: "${objective}". Flag any contradictions or missing edge cases.`,
          expectedOutput: finalAgent.outputContract,
          agentId: finalAgent.agentId,
          fallbackAgentId: registry.find(
            (r) => r.enabled && r.agentId !== finalAgent.agentId,
          )?.agentId,
          category: 'Multi-Agent Integration',
          dependsOn: parallelDeps,
          priority,
          sensitiveAction: false,
          approvalStatus: 'not_required',
          status: 'pending',
          retryCount: 0,
          maxRetries: 2,
          timeoutMs: 25000,
        }),
      );
    }
  }

  const parallelCount = subtasks.filter((s) => s.dependsOn.length === 0).length;
  const categories = Array.from(new Set(subtasks.map((s) => s.category)));

  return {
    objective,
    understanding: `Decomposed mission into ${subtasks.length} coordinated subtask${subtasks.length === 1 ? '' : 's'} (${parallelCount} initial parallel branch${parallelCount === 1 ? '' : 'es'}).`,
    categories,
    coordinationStrategy:
      parallelCount > 1
        ? `Execute ${parallelCount} independent specialist subtasks concurrently, then run dependent synthesis sequentially.`
        : 'Execute subtasks in deterministic dependency order with typed agent handoffs and verification.',
    planMode: 'deterministic-decomposer',
    subtasks,
  };
}
