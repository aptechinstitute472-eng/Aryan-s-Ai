import {z} from 'zod';

/* ---------- MODULE 04: COLLABORATION PROTOCOL & ZOD SCHEMAS ---------- */

export const ThinkingLevelSchema = z.enum(['low', 'medium', 'high']);
export const TaskPrioritySchema = z.enum(['normal', 'high', 'urgent']);

export const SubtaskStatusSchema = z.enum([
  'pending',
  'ready',
  'awaiting_approval',
  'running',
  'completed',
  'failed',
  'blocked',
  'cancelled',
  'skipped',
]);

export const ApprovalStatusSchema = z.enum([
  'not_required',
  'pending',
  'approved',
  'rejected',
]);

export const MissionSubtaskSchema = z.object({
  id: z.string().min(1),
  correlationId: z.string().min(1),
  stepNumber: z.number().int().min(1),
  title: z.string().min(1).max(160),
  objective: z.string().min(1).max(1000),
  instructions: z.string().min(1).max(8000),
  expectedOutput: z.string().min(1).max(1000),
  agentId: z.string().min(1).max(64),
  fallbackAgentId: z.string().min(1).max(64).optional(),
  category: z.string().min(1).max(120),
  dependsOn: z.array(z.number().int().min(1)).default([]),
  priority: TaskPrioritySchema.default('normal'),
  sensitiveAction: z.boolean().default(false),
  sensitiveReason: z.string().max(300).optional(),
  approvalStatus: ApprovalStatusSchema.default('not_required'),
  status: SubtaskStatusSchema.default('pending'),
  retryCount: z.number().int().min(0).default(0),
  maxRetries: z.number().int().min(0).max(5).default(2),
  timeoutMs: z.number().int().min(100).max(120000).default(25000),
  output: z.string().optional(),
  errorMessage: z.string().optional(),
  modelUsed: z.string().optional(),
  usedFallbackAgent: z.boolean().optional(),
  latencyMs: z.number().min(0).optional(),
  tokensEstimated: z.number().min(0).optional(),
  tokensActual: z.number().min(0).optional(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
});

export type MissionSubtask = z.infer<typeof MissionSubtaskSchema>;
export type SubtaskStatus = z.infer<typeof SubtaskStatusSchema>;
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const CollaborationMessageTypeSchema = z.enum([
  'delegation',
  'handoff',
  'result',
  'feedback',
  'verification',
  'conflict',
  'replan',
  'approval_request',
  'error',
]);

export const CollaborationMessageSchema = z.object({
  id: z.string().min(1),
  executionId: z.string().min(1),
  correlationId: z.string().min(1),
  fromAgentId: z.string().min(1),
  toAgentId: z.string().min(1),
  subtaskId: z.string().optional(),
  stepNumber: z.number().int().min(1).optional(),
  messageType: CollaborationMessageTypeSchema,
  hopCount: z.number().int().min(0).max(20),
  maxHops: z.number().int().min(1).max(20).default(5),
  summary: z.string().min(1).max(500),
  payload: z.string().max(12000),
  timestamp: z.string(),
});

export type CollaborationMessage = z.infer<typeof CollaborationMessageSchema>;
export type CollaborationMessageType = z.infer<typeof CollaborationMessageTypeSchema>;

export const WorkingMemoryEntrySchema = z.object({
  id: z.string().min(1),
  executionId: z.string().min(1),
  correlationId: z.string().min(1),
  authorAgentId: z.string().min(1),
  key: z.string().min(1).max(120),
  value: z.string().min(1).max(10000),
  scope: z.literal('mission_only'),
  createdAt: z.string(),
});

export type WorkingMemoryEntry = z.infer<typeof WorkingMemoryEntrySchema>;

export const ConflictFindingSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(['low', 'medium', 'high']),
  topic: z.string().min(1),
  description: z.string().min(1),
  subtaskNumbers: z.array(z.number().int().min(1)),
  agentsInvolved: z.array(z.string()),
  requiresVerification: z.boolean(),
});

export type ConflictFinding = z.infer<typeof ConflictFindingSchema>;

export const VerificationCriterionSchema = z.object({
  criterion: z.string().min(1),
  passed: z.boolean(),
  evidence: z.string(),
});

export const VerificationReportSchema = z.object({
  status: z.enum(['passed', 'needs_replan', 'failed']),
  score: z.number().min(0).max(100),
  summary: z.string().min(1),
  criteriaChecks: z.array(VerificationCriterionSchema),
  gaps: z.array(z.string()),
  conflictsDetected: z.array(ConflictFindingSchema),
  verifiedAt: z.string(),
  verifierMode: z.enum(['gemini-verifier', 'deterministic-verifier']),
  modelUsed: z.string().optional(),
});

export type VerificationReport = z.infer<typeof VerificationReportSchema>;

export const ResourceUsageSnapshotSchema = z.object({
  totalCalls: z.number().int().min(0),
  successfulCalls: z.number().int().min(0),
  failedCalls: z.number().int().min(0),
  rateLimitHits: z.number().int().min(0),
  totalLatencyMs: z.number().min(0),
  estimatedTokens: z.number().int().min(0),
  actualTokens: z.number().int().min(0),
  freeModelsUsed: z.array(z.string()),
  paidModelsBlocked: z.boolean(),
  maxCallsBudget: z.number().int().min(1),
  maxTokensBudget: z.number().int().min(100),
  budgetExceeded: z.boolean(),
});

export type ResourceUsageSnapshot = z.infer<typeof ResourceUsageSnapshotSchema>;

export const TimelineEventSchema = z.object({
  id: z.string().min(1),
  executionId: z.string().min(1),
  correlationId: z.string().min(1),
  type: z.enum([
    'mission_started',
    'plan_created',
    'wave_started',
    'subtask_started',
    'subtask_handoff',
    'subtask_retried',
    'fallback_agent_selected',
    'approval_required',
    'approval_resolved',
    'subtask_completed',
    'subtask_failed',
    'conflict_detected',
    'verification_completed',
    'plan_revised',
    'mission_completed',
    'mission_failed',
    'mission_cancelled',
  ]),
  subtaskId: z.string().optional(),
  agentId: z.string().optional(),
  message: z.string(),
  timestamp: z.string(),
  durationMs: z.number().optional(),
});

export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const AgentContributionSchema = z.object({
  agentId: z.string(),
  agentName: z.string(),
  subtasksCompleted: z.number().int().min(0),
  subtasksFailed: z.number().int().min(0),
  totalLatencyMs: z.number().min(0),
  estimatedTokens: z.number().int().min(0),
  modelsUsed: z.array(z.string()),
});

export type AgentContribution = z.infer<typeof AgentContributionSchema>;

export const FinalMissionReportSchema = z.object({
  executionId: z.string(),
  correlationId: z.string(),
  objective: z.string(),
  status: z.enum(['completed', 'partial', 'failed', 'cancelled']),
  startedAt: z.string(),
  completedAt: z.string(),
  totalDurationMs: z.number().min(0),
  completedSubtasks: z.array(
    z.object({
      stepNumber: z.number().int(),
      title: z.string(),
      agentId: z.string(),
      agentName: z.string(),
      modelUsed: z.string(),
      latencyMs: z.number(),
    }),
  ),
  failedSubtasks: z.array(
    z.object({
      stepNumber: z.number().int(),
      title: z.string(),
      agentId: z.string(),
      errorMessage: z.string(),
    }),
  ),
  agentContributions: z.array(AgentContributionSchema),
  conflictsDetected: z.array(ConflictFindingSchema),
  verificationReport: VerificationReportSchema.optional(),
  resourceUsage: ResourceUsageSnapshotSchema,
  replanCount: z.number().int().min(0),
  deliverables: z.string(),
  markdownReport: z.string(),
});

export type FinalMissionReport = z.infer<typeof FinalMissionReportSchema>;

export const MissionStatusSchema = z.enum([
  'planning',
  'planned',
  'running',
  'awaiting_approval',
  'verifying',
  'replanning',
  'completed',
  'partial',
  'failed',
  'cancelled',
]);

export const MissionExecutionRunSchema = z.object({
  executionId: z.string(),
  correlationId: z.string(),
  objective: z.string(),
  understanding: z.string(),
  categories: z.array(z.string()),
  coordinationStrategy: z.string(),
  planMode: z.enum(['gemini-brain', 'deterministic-decomposer']),
  status: MissionStatusSchema,
  concurrencyLimit: z.number().int().min(1).max(5).default(2),
  replanCount: z.number().int().min(0).default(0),
  maxReplanAttempts: z.number().int().min(0).max(3).default(1),
  subtasks: z.array(MissionSubtaskSchema),
  communications: z.array(CollaborationMessageSchema),
  workingMemory: z.array(WorkingMemoryEntrySchema),
  timeline: z.array(TimelineEventSchema),
  conflicts: z.array(ConflictFindingSchema),
  verificationReport: VerificationReportSchema.optional(),
  resourceUsage: ResourceUsageSnapshotSchema,
  consolidatedOutput: z.string().optional(),
  finalReport: FinalMissionReportSchema.optional(),
  errorMessage: z.string().optional(),
  startedAt: z.string(),
  completedAt: z.string().optional(),
});

export type MissionExecutionRun = z.infer<typeof MissionExecutionRunSchema>;
export type MissionStatus = z.infer<typeof MissionStatusSchema>;

/* ---------- API ZOD VALIDATION SCHEMAS ---------- */

export const SubtaskExecuteOutputSchema = z.object({
  output: z.string().min(1),
  modelUsed: z.string().min(1),
  latencyMs: z.number().min(0),
  usedFallback: z.boolean().optional(),
  tokensActual: z.number().int().min(0).optional(),
  tokensEstimated: z.number().int().min(0).optional(),
});

export const ChatApiRequestSchema = z.object({
  prompt: z.string().trim().min(1, 'Prompt cannot be empty.').max(24000),
  agentId: z.string().trim().max(64).optional(),
  agentMeta: z
    .object({
      name: z.string().max(100).optional(),
      specialty: z.string().max(160).optional(),
      responsibility: z.string().max(400).optional(),
      outputContract: z.string().max(320).optional(),
    })
    .optional(),
  systemDirective: z.string().max(6000).optional(),
  thinkingLevel: ThinkingLevelSchema.optional(),
  responseStyle: z.enum(['concise', 'balanced', 'detailed']).optional(),
  historyContext: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(6000),
      }),
    )
    .max(12)
    .optional(),
  stream: z.boolean().optional(),
  executionId: z.string().max(80).optional(),
  correlationId: z.string().max(80).optional(),
});

export const RouteApiRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, 'Task or prompt text is required for classification.')
    .max(8000),
  customAgents: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        responsibility: z.string().min(1),
      }).passthrough(),
    )
    .max(25)
    .optional(),
  disabledAgentIds: z.array(z.string()).max(40).optional(),
});

export const BrainApiRequestSchema = z.object({
  objective: z
    .string()
    .trim()
    .min(1, 'Objective instructions are required for Central Brain.')
    .max(8000),
  approvedMemories: z.array(z.record(z.string(), z.unknown())).max(15).optional(),
  projectHistory: z.array(z.record(z.string(), z.unknown())).max(10).optional(),
  completedTaskTitles: z.array(z.string()).max(12).optional(),
  pendingTaskTitles: z.array(z.string()).max(12).optional(),
  customAgents: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        responsibility: z.string().min(1),
      }).passthrough(),
    )
    .max(25)
    .optional(),
  disabledAgentIds: z.array(z.string()).max(40).optional(),
});

export const VerifyApiRequestSchema = z.object({
  objective: z.string().trim().min(1).max(8000),
  consolidatedOutput: z.string().trim().min(1).max(32000),
  subtaskSummaries: z
    .array(
      z.object({
        stepNumber: z.number().int().min(1),
        title: z.string(),
        agentId: z.string(),
        status: z.string(),
        outputExcerpt: z.string().max(4000),
      }),
    )
    .max(12),
  conflicts: z.array(ConflictFindingSchema).optional(),
});
