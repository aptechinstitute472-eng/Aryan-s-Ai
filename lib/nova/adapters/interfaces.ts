import type {
  AgentDefinition,
  AgentId,
  BrainPlanResponse,
  MemoryEntry,
  NovaWorkspaceState,
  ProjectHistoryEntry,
  RoutingClassification,
  ServerHealthStatus,
  ThinkingLevel,
} from '../types';

export interface IStorageRepository {
  loadWorkspace(): NovaWorkspaceState;
  saveWorkspace(state: NovaWorkspaceState): void;
  clearWorkspace(): NovaWorkspaceState;
  exportSnapshot(state: NovaWorkspaceState): string;
}

export interface AgentMetaPayload {
  name: string;
  specialty: string;
  responsibility: string;
  outputContract: string;
}

export interface ChatDispatchRequest {
  prompt: string;
  agentId: AgentId;
  agentMeta?: AgentMetaPayload;
  systemDirective: string;
  thinkingLevel: ThinkingLevel;
  responseStyle: 'concise' | 'balanced' | 'detailed';
  historyContext: Array<{role: 'user' | 'assistant'; content: string}>;
  executionId?: string;
  correlationId?: string;
}

export interface ChatDispatchResponse {
  output: string;
  modelUsed: string;
  latencyMs: number;
  usedFallback?: boolean;
  tokensActual?: number;
}

export interface VerifyMissionRequest {
  objective: string;
  consolidatedOutput: string;
  subtaskSummaries: Array<{
    stepNumber: number;
    title: string;
    agentId: string;
    status: string;
    outputExcerpt: string;
  }>;
  conflicts?: import('../engine/schemas').ConflictFinding[];
}

export interface BrainPlanRequest {
  objective: string;
  approvedMemories: MemoryEntry[];
  projectHistory: ProjectHistoryEntry[];
  completedTaskTitles: string[];
  pendingTaskTitles: string[];
  customAgents?: AgentDefinition[];
  disabledAgentIds?: string[];
}

export interface RouteClassifyRequest {
  prompt: string;
  customAgents?: AgentDefinition[];
  disabledAgentIds?: string[];
}

export interface IAIProviderAdapter {
  checkHealth(): Promise<ServerHealthStatus>;
  classifyTask(
    prompt: string,
    options?: {
      customAgents?: AgentDefinition[];
      disabledAgentIds?: string[];
    },
  ): Promise<RoutingClassification>;
  planCentralBrain(
    request: BrainPlanRequest,
    signal?: AbortSignal,
  ): Promise<BrainPlanResponse>;
  verifyMission(
    request: VerifyMissionRequest,
    signal?: AbortSignal,
  ): Promise<import('../engine/schemas').VerificationReport>;
  dispatchPrompt(
    request: ChatDispatchRequest,
    onToken?: (partialText: string) => void,
    signal?: AbortSignal,
  ): Promise<ChatDispatchResponse>;
}
