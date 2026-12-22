import type {ConflictFinding, MissionSubtask} from './schemas';

/* ---------- MODULE 13: RESULT AGGREGATION ---------- */

export interface AggregatedMissionResult {
  completedCount: number;
  failedCount: number;
  cancelledOrBlockedCount: number;
  synthesisPrompt: string;
  deterministicConsolidatedMarkdown: string;
}

export function aggregateSubtaskResults(params: {
  objective: string;
  subtasks: MissionSubtask[];
  conflicts: ConflictFinding[];
}): AggregatedMissionResult {
  const completed = params.subtasks
    .filter((s) => s.status === 'completed' && s.output?.trim())
    .sort((a, b) => a.stepNumber - b.stepNumber);

  const failed = params.subtasks.filter((s) => s.status === 'failed');
  const otherIncomplete = params.subtasks.filter(
    (s) => s.status === 'blocked' || s.status === 'cancelled',
  );

  const completedSection = completed
    .map(
      (s) =>
        `### Step ${s.stepNumber}: ${s.title} (${s.agentId})\n${s.output?.trim() ?? ''}`,
    )
    .join('\n\n---\n\n');

  const conflictSection =
    params.conflicts.length > 0
      ? `\n\n### Cross-Agent Conflict Alerts\n${params.conflicts
          .map((c) => `- **${c.severity.toUpperCase()} — ${c.topic}**: ${c.description}`)
          .join('\n')}`
      : '';

  const failureSection =
    failed.length > 0
      ? `\n\n### Unresolved Subtask Failures\n${failed
          .map((f) => `- Step ${f.stepNumber} (${f.title}): ${f.errorMessage ?? 'Execution failed'}`)
          .join('\n')}`
      : '';

  const deterministicConsolidatedMarkdown = [
    `## Consolidated Mission Deliverable`,
    `**Objective:** ${params.objective}`,
    `**Completed Subtasks:** ${completed.length} / ${params.subtasks.length}`,
    completedSection || '_No subtasks completed successfully._',
    conflictSection,
    failureSection,
  ]
    .filter(Boolean)
    .join('\n\n');

  const synthesisPrompt = `Original Mission Objective:\n${params.objective}\n\nCompleted Specialist Deliverables (${completed.length}/${params.subtasks.length}):\n${completedSection}${conflictSection}${failureSection}\n\nSynthesize these deliverables into ONE authoritative, coherent final deliverable. Explicitly resolve any flagged conflicts and note any remaining gaps honestly.`;

  return {
    completedCount: completed.length,
    failedCount: failed.length,
    cancelledOrBlockedCount: otherIncomplete.length,
    synthesisPrompt,
    deterministicConsolidatedMarkdown,
  };
}
