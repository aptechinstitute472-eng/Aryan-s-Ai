export type NavSection =
  | 'dashboard'
  | 'services'
  | 'mission'
  | 'brain'
  | 'chat'
  | 'agents'
  | 'tasks'
  | 'automation'
  | 'knowledge'
  | 'memory'
  | 'history'
  | 'monitoring'
  | 'settings';

export type NovaThemeId =
  | 'navy-cobalt'
  | 'obsidian-emerald'
  | 'graphite-crimson'
  | 'carbon-amber';

export type BuiltinAgentId =
  | 'research'
  | 'developer'
  | 'designer'
  | 'analyst'
  | 'writer'
  | 'planner'
  | 'automation'
  | 'security'
  | 'knowledge'
  | 'manager';

export type AgentId = BuiltinAgentId | (string & {});

export type AgentAccent = 'blue' | 'violet';

export type AgentRuntimeStatus = 'Active' | 'Idle' | 'Error';

export type ThinkingLevel = 'low' | 'medium' | 'high';

export type AgentIconKey =
  | 'search'
  | 'code'
  | 'palette'
  | 'bar-chart'
  | 'pen-tool'
  | 'calendar'
  | 'workflow'
  | 'shield'
  | 'book-open'
  | 'layers';

export interface AgentMagicPreset {
  id: string;
  label: string;
  summary: string;
  prompt: string;
  priority?: TaskPriority;
}

export interface AgentDefinition {
  id: AgentId;
  unitCode?: string;
  name: string;
  shortName: string;
  specialty: string;
  tagline?: string;
  responsibility: string;
  description: string;
  accent: AgentAccent;
  icon: AgentIconKey;
  defaultDirective: string;
  defaultThinkingLevel: ThinkingLevel;
  capabilities: string[];
  magicPresets?: AgentMagicPreset[];
  routingSignals: string[];
  outputContract: string;
  requiresApiConfig: boolean;
  freeTierCapability: string;
  futureAdapters: string[];
  isCustom?: boolean;
  createdAt?: string;
}

export interface AgentConfigState {
  id: AgentId;
  enabled: boolean;
  thinkingLevel: ThinkingLevel;
  customDirective: string;
  customName?: string;
  customSpecialty?: string;
  customResponsibility?: string;
  customDescription?: string;
}

export interface RoutingClassification {
  targetAgentId: AgentId;
  category: string;
  confidence: 'high' | 'medium' | 'low';
  rationale: string;
  recommendedPriority: TaskPriority;
  suggestedTitle: string;
  routingMode: 'gemini-classifier' | 'deterministic-rules';
  apiConfigured: boolean;
  classifiedAt: string;
  modelUsed?: string;
  usedFallback?: boolean;
  fallbackReason?: string;
}

export interface AgentRuntimeState {
  agentId: AgentId;
  status: AgentRuntimeStatus;
  reason: string;
  lastError?: string;
  lastUpdated?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  agentId: AgentId;
  routedByManager?: boolean;
  routingSummary?: string;
  routingMode?: 'gemini-classifier' | 'deterministic-rules';
  modelUsed?: string;
  latencyMs?: number;
  status: 'complete' | 'error' | 'streaming';
  errorMessage?: string;
}

export interface ConversationThread {
  id: string;
  title: string;
  agentId: AgentId;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  messages: ChatMessage[];
}

export type TaskPriority = 'normal' | 'high' | 'urgent';
export type TaskStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface NovaTask {
  id: string;
  title: string;
  instructions: string;
  agentId: AgentId;
  routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
  brainRunId?: string;
  workflowRunId?: string;
  stepNumber?: number;
  classificationCategory?: string;
  routingRationale?: string;
  routingMode?: 'gemini-classifier' | 'deterministic-rules';
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  executionCount: number;
}

export interface ExecutionRecord {
  id: string;
  taskId: string;
  taskTitle: string;
  agentId: AgentId;
  routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
  routingRationale?: string;
  prompt: string;
  output: string;
  status: 'completed' | 'failed' | 'cancelled';
  modelUsed: string;
  latencyMs: number;
  startedAt: string;
  completedAt: string;
  errorMessage?: string;
  executionMode: 'on-demand-server';
}

/* ---------- NOVA CENTRAL BRAIN & AGENT COMMUNICATION ---------- */

export type BrainPlanStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'skipped';

export interface BrainPlanStep {
  id: string;
  stepNumber: number;
  title: string;
  instructions: string;
  agentId: AgentId;
  category: string;
  dependsOnStep?: number;
  status: BrainPlanStepStatus;
  linkedTaskId?: string;
  output?: string;
  errorMessage?: string;
  latencyMs?: number;
  modelUsed?: string;
}

export interface AgentMessageEnvelope {
  id: string;
  runId: string;
  fromAgentId: AgentId;
  toAgentId: AgentId;
  stepNumber?: number;
  messageType: 'delegation' | 'result' | 'handoff' | 'consolidation' | 'error' | 'cancelled';
  summary: string;
  payload: string;
  timestamp: string;
}

export type BrainRunStatus =
  | 'planning'
  | 'planned'
  | 'running'
  | 'consolidating'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface BrainPlanResponse {
  objective: string;
  understanding: string;
  categories: string[];
  coordinationStrategy: string;
  planMode: 'gemini-brain' | 'deterministic-decomposer';
  apiConfigured: boolean;
  steps: Array<{
    stepNumber: number;
    title: string;
    instructions: string;
    agentId: AgentId;
    category: string;
    dependsOnStep?: number;
  }>;
  suggestedMemories: Array<{
    title: string;
    content: string;
    category: MemoryCategory;
  }>;
  modelUsed?: string;
  usedFallback?: boolean;
  fallbackReason?: string;
}

export interface BrainOrchestrationRun {
  id: string;
  objective: string;
  understanding: string;
  categories: string[];
  coordinationStrategy: string;
  planMode: 'gemini-brain' | 'deterministic-decomposer';
  apiConfigured: boolean;
  status: BrainRunStatus;
  steps: BrainPlanStep[];
  communications: AgentMessageEnvelope[];
  consolidatedOutput?: string;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
  totalLatencyMs?: number;
}

/* ---------- PERSISTENT MEMORY & TEMPORARY SESSION CONTEXT ---------- */

export type MemoryCategory =
  | 'preference'
  | 'project_context'
  | 'decision'
  | 'constraint';

export interface MemoryEntry {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  source: 'user' | 'brain_suggested';
  approved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemporarySessionNote {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface ProjectHistoryEntry {
  id: string;
  brainRunId?: string;
  workflowRunId?: string;
  title: string;
  summary: string;
  categories: string[];
  agentsInvolved: AgentId[];
  outcome: 'completed' | 'failed' | 'cancelled';
  createdAt: string;
}

/* ---------- AUTOMATION CENTER ---------- */

export interface TaskTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  agentId: AgentId;
  autoRoute: boolean;
  priority: TaskPriority;
  instructions: string;
  isBuiltin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStepSpec {
  id: string;
  stepNumber: number;
  title: string;
  agentId: AgentId;
  instructions: string;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  category: string;
  steps: WorkflowStepSpec[];
  isBuiltin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStepRun {
  stepId: string;
  stepNumber: number;
  title: string;
  agentId: AgentId;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  linkedTaskId?: string;
  output?: string;
  errorMessage?: string;
  latencyMs?: number;
}

export interface WorkflowRunRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  inputContext: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  steps: WorkflowStepRun[];
  logs: Array<{
    id: string;
    timestamp: string;
    level: 'info' | 'success' | 'warning' | 'error';
    message: string;
  }>;
  startedAt: string;
  completedAt?: string;
  totalLatencyMs?: number;
  errorMessage?: string;
}

/* ---------- KNOWLEDGE CENTER ---------- */

export type KnowledgeCategory =
  | 'architecture'
  | 'sop'
  | 'api_reference'
  | 'research_brief'
  | 'project_note';

export interface KnowledgeNote {
  id: string;
  title: string;
  category: KnowledgeCategory;
  tags: string[];
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  category: KnowledgeCategory;
  content: string;
  uploadedAt: string;
}

export interface UserProfileSettings {
  displayName: string;
  contactEmail?: string;
  roleTitle: string;
  workspaceLabel: string;
  theme: NovaThemeId;
  defaultAgentId: AgentId;
  defaultThinkingLevel: ThinkingLevel;
  responseStyle: 'concise' | 'balanced' | 'detailed';
  compactDensity: boolean;
  autoSaveHistory: boolean;
}

export interface NovaWorkspaceState {
  version: string;
  conversations: ConversationThread[];
  activeConversationId: string | null;
  tasks: NovaTask[];
  executions: ExecutionRecord[];
  brainRuns: BrainOrchestrationRun[];
  missions?: import('./engine/schemas').MissionExecutionRun[];
  memories: MemoryEntry[];
  projectHistory: ProjectHistoryEntry[];
  customAgents: AgentDefinition[];
  taskTemplates: TaskTemplate[];
  workflows: AutomationWorkflow[];
  workflowRuns: WorkflowRunRecord[];
  knowledgeNotes: KnowledgeNote[];
  knowledgeFiles: KnowledgeFile[];
  agentConfigs: Record<AgentId, AgentConfigState>;
  settings: UserProfileSettings;
}

export interface ModelHealthInfo {
  model: string;
  status: 'unknown' | 'healthy' | 'overloaded' | 'rate_limited' | 'unavailable' | 'error';
  lastStatusCode?: number;
  lastError?: string;
  lastLatencyMs?: number;
  lastCheckedAt?: string;
  cooldownUntil?: string;
}

export interface ServerHealthStatus {
  configured: boolean;
  model: string;
  fallbackChain?: string[];
  modelHealth?: ModelHealthInfo[];
  paidModelsBlocked?: boolean;
  version: string;
  executionMode: 'on-demand-server';
  tierMode: 'free-tier-first';
  checkedAt: string;
}

export interface IntegrationBlueprint {
  id: string;
  layer: string;
  title: string;
  activeImplementation: string;
  futureTarget: string;
  status: 'Active' | 'Adapter Ready' | 'Planned';
  requiresApiConfig: boolean;
  notes: string;
}
