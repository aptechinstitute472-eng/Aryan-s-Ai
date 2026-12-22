import type {MemoryEntry} from '../types';
import {
  WorkingMemoryEntrySchema,
  type MissionSubtask,
  type WorkingMemoryEntry,
} from './schemas';
import {redactSensitiveTokens} from './communicator';

/* ---------- MODULES 06 & 12: SHARED TASK CONTEXT & WORKING MEMORY ---------- */

/**
 * Isolated mission working-memory container. Scopes all read/write operations
 * strictly to a specific `executionId` so unrelated missions or user data never leak.
 */
export class MissionWorkingMemoryStore {
  private readonly store = new Map<string, WorkingMemoryEntry[]>();

  constructor(initialEntries?: WorkingMemoryEntry[]) {
    if (initialEntries) {
      for (const entry of initialEntries) {
        const list = this.store.get(entry.executionId) ?? [];
        list.push(WorkingMemoryEntrySchema.parse(entry));
        this.store.set(entry.executionId, list);
      }
    }
  }

  write(params: {
    id: string;
    executionId: string;
    correlationId: string;
    authorAgentId: string;
    key: string;
    value: string;
  }): WorkingMemoryEntry {
    const entry = WorkingMemoryEntrySchema.parse({
      id: params.id,
      executionId: params.executionId,
      correlationId: params.correlationId,
      authorAgentId: params.authorAgentId,
      key: params.key.slice(0, 110),
      value: redactSensitiveTokens(params.value).slice(0, 9500),
      scope: 'mission_only',
      createdAt: new Date().toISOString(),
    });
    const list = this.store.get(params.executionId) ?? [];
    list.push(entry);
    this.store.set(params.executionId, list);
    return entry;
  }

  getEntries(executionId: string): WorkingMemoryEntry[] {
    return [...(this.store.get(executionId) ?? [])];
  }

  purgeMission(executionId: string): void {
    this.store.delete(executionId);
  }
}

export function buildSharedTaskContext(params: {
  executionId: string;
  objective: string;
  subtask: MissionSubtask;
  allSubtasks: MissionSubtask[];
  workingMemory: WorkingMemoryEntry[];
  approvedUserMemories: MemoryEntry[];
}): string {
  const sections: string[] = [
    `Mission Execution ID: ${params.executionId}`,
    `Correlation ID: ${params.subtask.correlationId}`,
    `Overall Objective: ${params.objective}`,
    `Your Assigned Subtask #${params.subtask.stepNumber}: ${params.subtask.title}`,
    `Subtask Objective: ${params.subtask.objective}`,
    `Expected Deliverable: ${params.subtask.expectedOutput}`,
  ];

  const scopedApproved = params.approvedUserMemories
    .filter((m) => m.approved)
    .slice(0, 8);
  if (scopedApproved.length > 0) {
    sections.push(
      'Approved Workspace Constraints & Preferences:\n' +
        scopedApproved
          .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
          .join('\n'),
    );
  }

  const upstreamOutputs = params.subtask.dependsOn
    .map((depNum) => params.allSubtasks.find((s) => s.stepNumber === depNum))
    .filter((s): s is MissionSubtask => Boolean(s && s.output));

  if (upstreamOutputs.length > 0) {
    sections.push(
      'Upstream Prerequisite Handoffs:\n' +
        upstreamOutputs
          .map(
            (u) =>
              `[Step ${u.stepNumber} · ${u.agentId} · ${u.title}]:\n${redactSensitiveTokens(u.output ?? '').slice(0, 2600)}`,
          )
          .join('\n\n'),
    );
  }

  // Strictly mission-isolated working memory entries only
  const scopedMemory = params.workingMemory.filter(
    (entry) => entry.executionId === params.executionId,
  );
  if (scopedMemory.length > 0) {
    sections.push(
      'Mission Working Memory (Isolated):\n' +
        scopedMemory
          .slice(-8)
          .map((e) => `- (${e.authorAgentId}) ${e.key}: ${e.value.slice(0, 450)}`)
          .join('\n'),
    );
  }

  sections.push(`Instructions:\n${params.subtask.instructions}`);
  return sections.join('\n\n');
}
