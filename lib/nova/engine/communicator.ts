import type {AgentCapabilityRecord} from './capabilityRegistry';
import {
  CollaborationMessageSchema,
  type CollaborationMessage,
  type CollaborationMessageType,
  type MissionSubtask,
} from './schemas';

/* ---------- MODULES 05 & 11: AGENT-TO-AGENT COMMUNICATION & HANDOFF ---------- */

export class LoopGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoopGuardError';
  }
}

export class UnauthorizedAgentChannelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnauthorizedAgentChannelError';
  }
}

const DEFAULT_MAX_HOPS = 5;

export function redactSensitiveTokens(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_GEMINI_KEY]')
    .replace(/sk-[0-9A-Za-z\-_]{20,}/g, '[REDACTED_SECRET_KEY]')
    .replace(/ghp_[0-9A-Za-z]{20,}/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
}

export function isAuthorizedChannel(
  fromAgentId: string,
  toAgentId: string,
  registry: AgentCapabilityRecord[],
): boolean {
  const fromRec = registry.find((r) => r.agentId === fromAgentId);
  const toRec = registry.find((r) => r.agentId === toAgentId);

  // Target agent must exist in registry and be enabled (unless error/log back to manager)
  if (!toRec) return false;
  if (!toRec.enabled && toAgentId !== 'manager') return false;
  if (!fromRec && fromAgentId !== 'system' && fromAgentId !== 'central_brain') {
    return false;
  }
  return true;
}

export function createCollaborationMessage(params: {
  id: string;
  executionId: string;
  correlationId: string;
  fromAgentId: string;
  toAgentId: string;
  subtaskId?: string;
  stepNumber?: number;
  messageType: CollaborationMessageType;
  hopCount: number;
  maxHops?: number;
  summary: string;
  payload: string;
  registry: AgentCapabilityRecord[];
  existingMessages?: CollaborationMessage[];
}): CollaborationMessage {
  const maxHops = params.maxHops ?? DEFAULT_MAX_HOPS;

  if (params.hopCount > maxHops) {
    throw new LoopGuardError(
      `Agent handoff hop limit exceeded (${params.hopCount} > ${maxHops}) for correlation ${params.correlationId}.`,
    );
  }

  if (
    !isAuthorizedChannel(params.fromAgentId, params.toAgentId, params.registry)
  ) {
    throw new UnauthorizedAgentChannelError(
      `Unauthorized or disabled agent channel: ${params.fromAgentId} -> ${params.toAgentId}.`,
    );
  }

  // Detect tight back-and-forth ping-pong loops on the same subtask
  if (params.subtaskId && params.existingMessages) {
    const samePairCount = params.existingMessages.filter(
      (m) =>
        m.subtaskId === params.subtaskId &&
        ((m.fromAgentId === params.fromAgentId &&
          m.toAgentId === params.toAgentId) ||
          (m.fromAgentId === params.toAgentId &&
            m.toAgentId === params.fromAgentId)),
    ).length;

    if (samePairCount >= maxHops) {
      throw new LoopGuardError(
        `Cyclic agent-to-agent loop blocked between "${params.fromAgentId}" and "${params.toAgentId}" on subtask ${params.subtaskId}.`,
      );
    }
  }

  return CollaborationMessageSchema.parse({
    id: params.id,
    executionId: params.executionId,
    correlationId: params.correlationId,
    fromAgentId: params.fromAgentId,
    toAgentId: params.toAgentId,
    subtaskId: params.subtaskId,
    stepNumber: params.stepNumber,
    messageType: params.messageType,
    hopCount: params.hopCount,
    maxHops,
    summary: redactSensitiveTokens(params.summary).slice(0, 480),
    payload: redactSensitiveTokens(params.payload).slice(0, 11500),
    timestamp: new Date().toISOString(),
  });
}

export function createAgentHandoff(params: {
  id: string;
  executionId: string;
  fromSubtask: MissionSubtask;
  toSubtask: MissionSubtask;
  hopCount: number;
  maxHops?: number;
  registry: AgentCapabilityRecord[];
  existingMessages?: CollaborationMessage[];
}): CollaborationMessage {
  const sanitizedOutput = redactSensitiveTokens(
    params.fromSubtask.output ?? 'No upstream output produced.',
  ).slice(0, 3500);

  return createCollaborationMessage({
    id: params.id,
    executionId: params.executionId,
    correlationId: params.toSubtask.correlationId,
    fromAgentId: params.fromSubtask.agentId,
    toAgentId: params.toSubtask.agentId,
    subtaskId: params.toSubtask.id,
    stepNumber: params.toSubtask.stepNumber,
    messageType: 'handoff',
    hopCount: params.hopCount,
    maxHops: params.maxHops,
    summary: `Step ${params.fromSubtask.stepNumber} (${params.fromSubtask.agentId}) handed off context to Step ${params.toSubtask.stepNumber} (${params.toSubtask.agentId}).`,
    payload: sanitizedOutput,
    registry: params.registry,
    existingMessages: params.existingMessages,
  });
}
