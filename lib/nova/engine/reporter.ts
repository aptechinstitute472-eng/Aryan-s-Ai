import type {AgentCapabilityRecord} from './capabilityRegistry';
import {
  FinalMissionReportSchema,
  type AgentContribution,
  type ConflictFinding,
  type FinalMissionReport,
  type MissionSubtask,
  type ResourceUsageSnapshot,
  type VerificationReport,
} from './schemas';

/* ---------- MODULE 20: MISSION REPORTING ---------- */

export function buildFinalMissionReport(params: {
  executionId: string;
  correlationId: string;
  objective: string;
  status: 'completed' | 'partial' | 'failed' | 'cancelled';
  startedAt: string;
  completedAt: string;
  subtasks: MissionSubtask[];
  registry: AgentCapabilityRecord[];
  conflicts: ConflictFinding[];
  verificationReport?: VerificationReport;
  resourceUsage: ResourceUsageSnapshot;
  replanCount: number;
  deliverables: string;
}): FinalMissionReport {
  const nameById = new Map(params.registry.map((r) => [r.agentId, r.name]));

  const completedSubtasks = params.subtasks
    .filter((s) => s.status === 'completed')
    .map((s) => ({
      stepNumber: s.stepNumber,
      title: s.title,
      agentId: s.agentId,
      agentName: nameById.get(s.agentId) ?? s.agentId,
      modelUsed: s.modelUsed ?? 'local-fallback',
      latencyMs: s.latencyMs ?? 0,
    }));

  const failedSubtasks = params.subtasks
    .filter(
      (s) =>
        s.status === 'failed' ||
        s.status === 'blocked' ||
        s.status === 'cancelled',
    )
    .map((s) => ({
      stepNumber: s.stepNumber,
      title: s.title,
      agentId: s.agentId,
      errorMessage: s.errorMessage ?? `Subtask status: ${s.status}`,
    }));

  const contribMap = new Map<string, AgentContribution>();
  for (const s of params.subtasks) {
    const existing = contribMap.get(s.agentId) ?? {
      agentId: s.agentId,
      agentName: nameById.get(s.agentId) ?? s.agentId,
      subtasksCompleted: 0,
      subtasksFailed: 0,
      totalLatencyMs: 0,
      estimatedTokens: 0,
      modelsUsed: [],
    };
    if (s.status === 'completed') existing.subtasksCompleted += 1;
    if (s.status === 'failed') existing.subtasksFailed += 1;
    existing.totalLatencyMs += s.latencyMs ?? 0;
    existing.estimatedTokens += s.tokensEstimated ?? 0;
    if (s.modelUsed && !existing.modelsUsed.includes(s.modelUsed)) {
      existing.modelsUsed.push(s.modelUsed);
    }
    contribMap.set(s.agentId, existing);
  }

  const startMs = Date.parse(params.startedAt) || Date.now();
  const endMs = Date.parse(params.completedAt) || Date.now();
  const totalDurationMs = Math.max(0, endMs - startMs);

  const agentContributions = Array.from(contribMap.values());

  const markdownLines: string[] = [
    `# Aryans.AgenTs — Final Mission Report`,
    ``,
    `- **Author:** Aryan.AgenTs (\`balocharyanjan@gmail.com\`)`,
    `- **Execution ID:** \`${params.executionId}\``,
    `- **Correlation ID:** \`${params.correlationId}\``,
    `- **Status:** ${params.status.toUpperCase()}`,
    `- **Duration:** ${totalDurationMs} ms`,
    `- **Replan Cycles:** ${params.replanCount}`,
    `- **Verification:** ${params.verificationReport ? `${params.verificationReport.status.toUpperCase()} (${params.verificationReport.score}/100)` : 'Not Run'}`,
    `- **Resource Usage:** ${params.resourceUsage.totalCalls} calls · ~${params.resourceUsage.estimatedTokens} est. tokens · Free models: ${params.resourceUsage.freeModelsUsed.join(', ') || 'None'}`,
    ``,
    `## Objective`,
    params.objective,
    ``,
    `## Completed Subtasks (${completedSubtasks.length})`,
    ...(completedSubtasks.length > 0
      ? completedSubtasks.map(
          (c) =>
            `- Step ${c.stepNumber}: **${c.title}** — ${c.agentName} (${c.modelUsed}, ${c.latencyMs} ms)`,
        )
      : ['- None']),
    ``,
    `## Failed / Incomplete Subtasks (${failedSubtasks.length})`,
    ...(failedSubtasks.length > 0
      ? failedSubtasks.map(
          (f) => `- Step ${f.stepNumber}: **${f.title}** — ${f.errorMessage}`,
        )
      : ['- None']),
    ``,
    `## Agent Contributions`,
    `| Agent | Completed | Failed | Latency (ms) | Est. Tokens |`,
    `| --- | ---: | ---: | ---: | ---: |`,
    ...agentContributions.map(
      (a) =>
        `| ${a.agentName} | ${a.subtasksCompleted} | ${a.subtasksFailed} | ${a.totalLatencyMs} | ${a.estimatedTokens} |`,
    ),
    ``,
    `## Deliverables`,
    params.deliverables || '_No consolidated deliverable generated._',
  ];

  return FinalMissionReportSchema.parse({
    executionId: params.executionId,
    correlationId: params.correlationId,
    objective: params.objective,
    status: params.status,
    startedAt: params.startedAt,
    completedAt: params.completedAt,
    totalDurationMs,
    completedSubtasks,
    failedSubtasks,
    agentContributions,
    conflictsDetected: params.conflicts,
    verificationReport: params.verificationReport,
    resourceUsage: params.resourceUsage,
    replanCount: params.replanCount,
    deliverables: params.deliverables,
    markdownReport: markdownLines.join('\n'),
  });
}
