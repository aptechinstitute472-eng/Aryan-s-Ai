'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {novaAIAdapter} from '@/lib/nova/adapters/aiClient';
import {
  createInitialWorkspaceState,
  workspaceRepository,
} from '@/lib/nova/adapters/localStorageRepository';
import {
  AGENT_MAP,
  SPECIALIZED_AGENTS,
  createDefaultAgentConfigs,
  resolveAgentDefinition,
} from '@/lib/nova/agents';
import {
  approveSubtaskGate,
  buildCapabilityRegistry,
  createMissionPlan,
  executeAutonomousMission,
  propagateBlockedDependencies,
  rejectSubtaskGate,
  type MissionExecutionRun,
} from '@/lib/nova/engine';
import {classifyPromptDeterministically} from '@/lib/nova/modules/registry';
import type {
  AgentAccent,
  AgentConfigState,
  AgentDefinition,
  AgentIconKey,
  AgentId,
  AgentMessageEnvelope,
  AgentRuntimeState,
  AutomationWorkflow,
  BrainOrchestrationRun,
  BrainPlanStep,
  ChatMessage,
  ConversationThread,
  ExecutionRecord,
  KnowledgeCategory,
  KnowledgeFile,
  KnowledgeNote,
  MemoryCategory,
  MemoryEntry,
  NavSection,
  NovaTask,
  NovaWorkspaceState,
  ProjectHistoryEntry,
  RoutingClassification,
  ServerHealthStatus,
  TaskPriority,
  TaskTemplate,
  TemporarySessionNote,
  ThinkingLevel,
  UserProfileSettings,
  WorkflowRunRecord,
  WorkflowStepSpec,
} from '@/lib/nova/types';

interface NovaContextValue {
  hydrated: boolean;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  workspace: NovaWorkspaceState;
  serverHealth: ServerHealthStatus | null;
  healthLoading: boolean;
  refreshHealth: () => Promise<void>;
  // Dynamic Agent Directory (10 built-in + custom user-created agents)
  allAgents: AgentDefinition[];
  getAgentDef: (agentId: AgentId) => AgentDefinition;
  createCustomAgent: (input: {
    name: string;
    specialty: string;
    responsibility: string;
    description: string;
    accent: AgentAccent;
    icon: AgentIconKey;
    defaultThinkingLevel: ThinkingLevel;
    defaultDirective: string;
    routingSignals: string[];
    outputContract: string;
  }) => AgentDefinition;
  updateAgentProfile: (
    agentId: AgentId,
    patch: {
      name?: string;
      specialty?: string;
      responsibility?: string;
      description?: string;
      accent?: AgentAccent;
      icon?: AgentIconKey;
      routingSignals?: string[];
      outputContract?: string;
    },
  ) => void;
  deleteCustomAgent: (agentId: AgentId) => void;
  // Real-time Agent Status & Routing
  agentStatuses: Record<string, AgentRuntimeState>;
  activeAgentIds: AgentId[];
  isRouting: boolean;
  lastRoutingDecision: RoutingClassification | null;
  clearAgentError: (agentId: AgentId) => void;
  classifyTaskViaManager: (prompt: string) => Promise<RoutingClassification>;
  // NOVA Central Brain & Task Recovery
  isBrainPlanning: boolean;
  isBrainRunning: boolean;
  activeBrainRunId: string | null;
  planWithCentralBrain: (objective: string) => Promise<BrainOrchestrationRun>;
  executeBrainRun: (
    runId: string,
    options?: {resumeFromFailed?: boolean},
  ) => Promise<void>;
  reassignBrainStepAgent: (
    runId: string,
    stepId: string,
    agentId: AgentId,
  ) => void;
  cancelBrainRun: (runId?: string) => void;
  deleteBrainRun: (runId: string) => void;
  // Autonomous Multi-Agent Mission Engine (20-Module Orchestrator)
  missions: MissionExecutionRun[];
  activeMissionId: string | null;
  isMissionRunning: boolean;
  launchAutonomousMission: (input: {
    objective: string;
    concurrencyLimit?: number;
    enforceApprovalGates?: boolean;
    enableVerification?: boolean;
    enableAutoReplan?: boolean;
    maxCallsBudget?: number;
    maxTokensBudget?: number;
  }) => Promise<MissionExecutionRun>;
  resumeApprovedMission: (
    executionId: string,
  ) => Promise<MissionExecutionRun | null>;
  approveMissionSubtask: (
    executionId: string,
    subtaskId: string,
  ) => Promise<void>;
  rejectMissionSubtask: (executionId: string, subtaskId: string) => void;
  cancelMission: (executionId: string) => void;
  deleteMission: (executionId: string) => void;
  // Persistent Memory & Ephemeral Session Notes
  temporaryNotes: TemporarySessionNote[];
  addTemporaryNote: (title: string, content: string) => TemporarySessionNote;
  deleteTemporaryNote: (id: string) => void;
  clearTemporaryNotes: () => void;
  promoteTemporaryNoteToMemory: (
    id: string,
    category: MemoryCategory,
  ) => void;
  addMemory: (input: {
    title: string;
    content: string;
    category: MemoryCategory;
    approved?: boolean;
  }) => MemoryEntry;
  updateMemory: (
    memoryId: string,
    patch: Partial<
      Pick<MemoryEntry, 'title' | 'content' | 'category' | 'approved'>
    >,
  ) => void;
  deleteMemory: (memoryId: string) => void;
  deleteProjectHistoryEntry: (id: string) => void;
  clearProjectHistory: () => void;
  // Automation Center (Templates & Multi-Step Workflows)
  isWorkflowRunning: boolean;
  activeWorkflowRunId: string | null;
  createTaskTemplate: (input: {
    name: string;
    description: string;
    category: string;
    agentId: AgentId;
    autoRoute: boolean;
    priority: TaskPriority;
    instructions: string;
  }) => TaskTemplate;
  updateTaskTemplate: (
    id: string,
    patch: Partial<
      Pick<
        TaskTemplate,
        | 'name'
        | 'description'
        | 'category'
        | 'agentId'
        | 'autoRoute'
        | 'priority'
        | 'instructions'
      >
    >,
  ) => void;
  deleteTaskTemplate: (id: string) => void;
  runTaskTemplate: (
    templateId: string,
    extraContext?: string,
    runImmediately?: boolean,
  ) => Promise<NovaTask>;
  createWorkflow: (input: {
    name: string;
    description: string;
    category: string;
    steps: Array<{
      title: string;
      agentId: AgentId;
      instructions: string;
    }>;
  }) => AutomationWorkflow;
  updateWorkflow: (
    id: string,
    patch: {
      name?: string;
      description?: string;
      category?: string;
      steps?: WorkflowStepSpec[];
    },
  ) => void;
  deleteWorkflow: (id: string) => void;
  executeWorkflow: (
    workflowId: string,
    inputContext: string,
    resumeRunId?: string,
  ) => Promise<WorkflowRunRecord | null>;
  cancelWorkflowRun: (runId?: string) => void;
  deleteWorkflowRun: (runId: string) => void;
  // Knowledge Center (Notes & Local Files)
  createKnowledgeNote: (input: {
    title: string;
    category: KnowledgeCategory;
    tags: string[];
    content: string;
    pinned?: boolean;
  }) => KnowledgeNote;
  updateKnowledgeNote: (
    id: string,
    patch: Partial<
      Pick<KnowledgeNote, 'title' | 'category' | 'tags' | 'content' | 'pinned'>
    >,
  ) => void;
  deleteKnowledgeNote: (id: string) => void;
  addKnowledgeFile: (input: {
    name: string;
    mimeType: string;
    sizeBytes: number;
    category: KnowledgeCategory;
    content: string;
  }) => KnowledgeFile;
  deleteKnowledgeFile: (id: string) => void;
  // Chat operations
  activeThread: ConversationThread | null;
  isStreaming: boolean;
  selectThread: (threadId: string) => void;
  startNewThread: (agentId?: AgentId) => string;
  setThreadAgent: (threadId: string, agentId: AgentId) => void;
  deleteThread: (threadId: string) => void;
  togglePinThread: (threadId: string) => void;
  renameThread: (threadId: string, title: string) => void;
  sendChatMessage: (
    prompt: string,
    agentId?: AgentId,
    threadIdOverride?: string,
    options?: {autoRoute?: boolean},
  ) => Promise<void>;
  stopStreaming: () => void;
  // Agent operations
  updateAgentConfig: (agentId: AgentId, patch: Partial<AgentConfigState>) => void;
  resetAgentConfigs: () => void;
  openChatWithAgent: (
    agentId: AgentId,
    initialPrompt?: string,
    options?: {autoRoute?: boolean},
  ) => void;
  openBrainWithObjective: (objective: string) => void;
  // Task & Execution operations
  createTask: (input: {
    title: string;
    instructions: string;
    agentId: AgentId;
    priority: TaskPriority;
    routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
    brainRunId?: string;
    workflowRunId?: string;
    stepNumber?: number;
    classificationCategory?: string;
    routingRationale?: string;
    routingMode?: 'gemini-classifier' | 'deterministic-rules';
  }) => NovaTask;
  submitTaskViaManager: (input: {
    prompt: string;
    title?: string;
    agentId?: AgentId;
    autoRoute: boolean;
    priority?: TaskPriority;
    routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
    runImmediately?: boolean;
  }) => Promise<{
    task: NovaTask;
    execution?: ExecutionRecord;
    routing?: RoutingClassification;
  }>;
  deleteTask: (taskId: string) => void;
  cancelTask: (taskId: string) => void;
  toggleTaskManualComplete: (taskId: string) => void;
  executeTask: (taskId: string) => Promise<ExecutionRecord | undefined>;
  runningTaskIds: string[];
  clearExecutionHistory: () => void;
  // Settings & Workspace operations
  updateSettings: (patch: Partial<UserProfileSettings>) => void;
  exportWorkspaceJson: () => string;
  resetWorkspace: () => void;
}

const NovaWorkspaceContext = createContext<NovaContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (!err || typeof err !== 'object') return false;
  return (err as {name?: unknown}).name === 'AbortError';
}

const noopSubscribe = () => () => {};

export function NovaWorkspaceProvider({
  children,
  initialNav = 'dashboard',
}: {
  children: React.ReactNode;
  initialNav?: NavSection;
}) {
  const [workspace, setWorkspace] = useState<NovaWorkspaceState>(() =>
    createInitialWorkspaceState(),
  );
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [storageReady, setStorageReady] = useState(false);
  const [activeNav, setActiveNavState] = useState<NavSection>(initialNav);
  const setActiveNav = useCallback((nav: NavSection) => {
    setActiveNavState(nav);
    if (typeof window !== 'undefined') {
      const nextPath = nav === 'dashboard' ? '/' : `/${nav}`;
      if (window.location.pathname !== nextPath) {
        window.history.pushState({nav}, '', nextPath);
      }
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\/|\/$/g, '');
      const validNav = [
        'dashboard',
        'services',
        'mission',
        'brain',
        'chat',
        'agents',
        'tasks',
        'automation',
        'knowledge',
        'memory',
        'history',
        'monitoring',
        'settings',
      ] as NavSection[];
      setActiveNavState(validNav.includes(path as NavSection)
        ? (path as NavSection)
        : 'dashboard');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [isBrainPlanning, setIsBrainPlanning] = useState(false);
  const [isBrainRunning, setIsBrainRunning] = useState(false);
  const [activeBrainRunId, setActiveBrainRunId] = useState<string | null>(null);
  const [isWorkflowRunning, setIsWorkflowRunning] = useState(false);
  const [activeWorkflowRunId, setActiveWorkflowRunId] = useState<string | null>(
    null,
  );
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [isMissionRunning, setIsMissionRunning] = useState(false);
  const [activeAgentIds, setActiveAgentIds] = useState<AgentId[]>([]);
  const [runningTaskIds, setRunningTaskIds] = useState<string[]>([]);
  const [lastRoutingDecision, setLastRoutingDecision] =
    useState<RoutingClassification | null>(null);
  const [clearedErrorTimestamps, setClearedErrorTimestamps] = useState<
    Record<string, string | undefined>
  >({});

  // Strictly ephemeral session scratchpad — never persisted to localStorage
  const [temporaryNotes, setTemporaryNotes] = useState<TemporarySessionNote[]>(
    [],
  );

  const abortControllerRef = useRef<AbortController | null>(null);
  const taskAbortControllersRef = useRef<Record<string, AbortController>>({});
  const brainAbortControllerRef = useRef<AbortController | null>(null);
  const workflowAbortControllerRef = useRef<AbortController | null>(null);
  const missionAbortControllersRef = useRef<Record<string, AbortController>>(
    {},
  );
  const workspaceRef = useRef<NovaWorkspaceState>(workspace);
  const serverHealthRef = useRef<ServerHealthStatus | null>(serverHealth);
  const tempNotesRef = useRef<TemporarySessionNote[]>(temporaryNotes);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  useEffect(() => {
    serverHealthRef.current = serverHealth;
  }, [serverHealth]);

  useEffect(() => {
    tempNotesRef.current = temporaryNotes;
  }, [temporaryNotes]);

  // Hydrate from IStorageRepository asynchronously after mount and reconcile any orphaned in-flight states
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const loaded = workspaceRepository.loadWorkspace();
      const now = new Date().toISOString();
      const hasOrphanedTasks = loaded.tasks.some((t) => t.status === 'running');
      const hasOrphanedMessages = loaded.conversations.some((c) =>
        c.messages.some((m) => m.status === 'streaming'),
      );
      const hasOrphanedMissions = (loaded.missions ?? []).some(
        (m) =>
          m.status === 'running' ||
          m.status === 'verifying' ||
          m.status === 'replanning',
      );
      const reconciled: NovaWorkspaceState =
        hasOrphanedTasks || hasOrphanedMessages || hasOrphanedMissions
          ? {
              ...loaded,
              tasks: loaded.tasks.map((t) =>
                t.status === 'running'
                  ? {...t, status: 'cancelled', updatedAt: now}
                  : t,
              ),
              missions: (loaded.missions ?? []).map((m) =>
                m.status === 'running' ||
                m.status === 'verifying' ||
                m.status === 'replanning'
                  ? {
                      ...m,
                      status: 'cancelled',
                      completedAt: now,
                      errorMessage:
                        m.errorMessage ||
                        'Mission interrupted before execution finished.',
                    }
                  : m,
              ),
              conversations: loaded.conversations.map((c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.status === 'streaming'
                    ? {
                        ...m,
                        status: 'error',
                        errorMessage:
                          m.errorMessage ||
                          'Session interrupted before response finished.',
                        content:
                          m.content ||
                          'Session interrupted before response finished.',
                      }
                    : m,
                ),
              })),
            }
          : loaded;
      workspaceRef.current = reconciled;
      setWorkspace(reconciled);
      setStorageReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist to IStorageRepository whenever state changes after initial load
  useEffect(() => {
    if (!hydrated || !storageReady) return;
    workspaceRepository.saveWorkspace(workspace);
  }, [workspace, hydrated, storageReady]);

  // Apply active theme token palette to root element
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', workspace.settings.theme);
  }, [workspace.settings.theme]);

  const allAgents = useMemo(() => {
    const base = [...SPECIALIZED_AGENTS, ...workspace.customAgents];
    return base.map((agent) =>
      resolveAgentDefinition(
        agent.id,
        workspace.customAgents,
        workspace.agentConfigs,
      ),
    );
  }, [workspace.customAgents, workspace.agentConfigs]);

  const getAgentDef = useCallback(
    (agentId: AgentId): AgentDefinition => {
      return resolveAgentDefinition(
        agentId,
        workspaceRef.current.customAgents,
        workspaceRef.current.agentConfigs,
      );
    },
    [],
  );

  const buildContextNoteBlock = useCallback((state: NovaWorkspaceState) => {
    const approvedMemories = state.memories.filter((m) => m.approved);
    const parts: string[] = [];
    if (approvedMemories.length > 0) {
      parts.push(
        `Approved User & Project Memories:\n${approvedMemories
          .slice(0, 8)
          .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
          .join('\n')}`,
      );
    }
    if (tempNotesRef.current.length > 0) {
      parts.push(
        `Temporary Session Scratchpad Notes (Current Session Only):\n${tempNotesRef.current
          .slice(0, 5)
          .map((n) => `- ${n.title}: ${n.content}`)
          .join('\n')}`,
      );
    }
    return parts.length > 0 ? `\n\n${parts.join('\n\n')}` : '';
  }, []);

  const markAgentActive = useCallback((agentId: AgentId, active: boolean) => {
    setActiveAgentIds((prev) => {
      if (active) {
        return prev.includes(agentId) ? prev : [...prev, agentId];
      }
      return prev.filter((id) => id !== agentId);
    });
  }, []);

  const clearAgentError = useCallback((agentId: AgentId) => {
    setClearedErrorTimestamps((prev) => ({
      ...prev,
      [agentId]: new Date().toISOString(),
    }));
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const status = await novaAIAdapter.checkHealth();
      setServerHealth(status);
    } catch {
      setServerHealth({
        configured: false,
        model: 'gemini-helium',
        version: '0.1.0',
        executionMode: 'on-demand-server',
        tierMode: 'free-tier-first',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const status = await novaAIAdapter.checkHealth();
        if (active) setServerHealth(status);
      } catch {
        if (active) {
          setServerHealth({
            configured: false,
            model: 'gemini-helium',
            version: '0.1.0',
            executionMode: 'on-demand-server',
            tierMode: 'free-tier-first',
            checkedAt: new Date().toISOString(),
          });
        }
      } finally {
        if (active) setHealthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const agentStatuses = useMemo(() => {
    const result: Record<string, AgentRuntimeState> = {};

    for (const agent of allAgents) {
      const id = agent.id;
      const cfg = workspace.agentConfigs[id];
      const hasRunningTask = workspace.tasks.some(
        (t) => t.agentId === id && runningTaskIds.includes(t.id),
      );
      const isCurrentlyActive = activeAgentIds.includes(id) || hasRunningTask;

      if (isCurrentlyActive) {
        result[id] = {
          agentId: id,
          status: 'Active',
          reason:
            (isRouting || isBrainPlanning) && id === 'manager'
              ? 'Analyzing & planning coordination'
              : 'Executing server request',
          lastUpdated: new Date().toISOString(),
        };
        continue;
      }

      let latestTime = '';
      let latestFailed = false;
      let latestErrorMsg: string | undefined;

      for (const thread of workspace.conversations) {
        for (const msg of thread.messages) {
          if (msg.role !== 'assistant' || msg.agentId !== id) continue;
          if (msg.status === 'streaming') continue;
          if (!latestTime || msg.timestamp > latestTime) {
            latestTime = msg.timestamp;
            latestFailed = msg.status === 'error';
            latestErrorMsg = msg.errorMessage;
          }
        }
      }

      for (const exec of workspace.executions) {
        if (exec.agentId !== id) continue;
        if (exec.status === 'cancelled') continue;
        if (!latestTime || exec.completedAt > latestTime) {
          latestTime = exec.completedAt;
          latestFailed = exec.status === 'failed';
          latestErrorMsg = exec.errorMessage;
        }
      }

      const clearedAt = clearedErrorTimestamps[id] ?? '';
      if (latestFailed && latestTime > clearedAt) {
        result[id] = {
          agentId: id,
          status: 'Error',
          reason: latestErrorMsg || 'Last execution failed',
          lastError: latestErrorMsg || 'Last execution failed',
          lastUpdated: latestTime,
        };
      } else {
        result[id] = {
          agentId: id,
          status: 'Idle',
          reason:
            cfg?.enabled !== false ? 'Ready (On-Demand)' : 'Paused in Agents',
          lastUpdated: latestTime || undefined,
        };
      }
    }

    return result;
  }, [
    allAgents,
    workspace.agentConfigs,
    workspace.tasks,
    workspace.conversations,
    workspace.executions,
    runningTaskIds,
    activeAgentIds,
    isRouting,
    isBrainPlanning,
    clearedErrorTimestamps,
  ]);

  /* ---------------- CUSTOM AGENT CRUD ---------------- */

  const createCustomAgent = useCallback(
    (input: {
      name: string;
      specialty: string;
      responsibility: string;
      description: string;
      accent: AgentAccent;
      icon: AgentIconKey;
      defaultThinkingLevel: ThinkingLevel;
      defaultDirective: string;
      routingSignals: string[];
      outputContract: string;
    }): AgentDefinition => {
      const now = new Date().toISOString();
      const id = makeId('agent');
      const cleanName = input.name.trim();
      const newAgent: AgentDefinition = {
        id,
        name: cleanName,
        shortName: cleanName.replace(/\s+Agent$/i, '').slice(0, 18) || cleanName,
        specialty: input.specialty.trim() || 'Custom Specialist',
        responsibility: input.responsibility.trim(),
        description: input.description.trim() || input.responsibility.trim(),
        accent: input.accent,
        icon: input.icon,
        defaultDirective: input.defaultDirective.trim(),
        defaultThinkingLevel: input.defaultThinkingLevel,
        capabilities: [input.specialty.trim() || 'Custom Capability'],
        routingSignals: input.routingSignals
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        outputContract:
          input.outputContract.trim() ||
          'Structured, actionable deliverable aligned with directive.',
        requiresApiConfig: true,
        freeTierCapability:
          'Custom prompt-scoped module running on free Gemini tier when configured.',
        futureAdapters: [],
        isCustom: true,
        createdAt: now,
      };

      const newConfig: AgentConfigState = {
        id,
        enabled: true,
        thinkingLevel: newAgent.defaultThinkingLevel,
        customDirective: newAgent.defaultDirective,
      };

      setWorkspace((prev) => ({
        ...prev,
        customAgents: [...prev.customAgents, newAgent],
        agentConfigs: {
          ...prev.agentConfigs,
          [id]: newConfig,
        },
      }));

      return newAgent;
    },
    [],
  );

  const updateAgentProfile = useCallback(
    (
      agentId: AgentId,
      patch: {
        name?: string;
        specialty?: string;
        responsibility?: string;
        description?: string;
        accent?: AgentAccent;
        icon?: AgentIconKey;
        routingSignals?: string[];
        outputContract?: string;
      },
    ) => {
      setWorkspace((prev) => {
        const isCustom = prev.customAgents.some((a) => a.id === agentId);
        if (isCustom) {
          return {
            ...prev,
            customAgents: prev.customAgents.map((a) => {
              if (a.id !== agentId) return a;
              const nextName = patch.name?.trim() || a.name;
              return {
                ...a,
                name: nextName,
                shortName:
                  nextName.replace(/\s+Agent$/i, '').slice(0, 18) || a.shortName,
                specialty: patch.specialty?.trim() || a.specialty,
                responsibility: patch.responsibility?.trim() || a.responsibility,
                description: patch.description?.trim() || a.description,
                accent: patch.accent ?? a.accent,
                icon: patch.icon ?? a.icon,
                routingSignals: patch.routingSignals ?? a.routingSignals,
                outputContract: patch.outputContract?.trim() || a.outputContract,
              };
            }),
          };
        }

        const existingCfg = prev.agentConfigs[agentId] ?? {
          id: agentId,
          enabled: true,
          thinkingLevel: 'medium',
          customDirective: AGENT_MAP[agentId]?.defaultDirective ?? '',
        };

        return {
          ...prev,
          agentConfigs: {
            ...prev.agentConfigs,
            [agentId]: {
              ...existingCfg,
              customName:
                patch.name !== undefined
                  ? patch.name.trim() || undefined
                  : existingCfg.customName,
              customSpecialty:
                patch.specialty !== undefined
                  ? patch.specialty.trim() || undefined
                  : existingCfg.customSpecialty,
              customResponsibility:
                patch.responsibility !== undefined
                  ? patch.responsibility.trim() || undefined
                  : existingCfg.customResponsibility,
              customDescription:
                patch.description !== undefined
                  ? patch.description.trim() || undefined
                  : existingCfg.customDescription,
            },
          },
        };
      });
    },
    [],
  );

  const deleteCustomAgent = useCallback((agentId: string) => {
    if (agentId in AGENT_MAP) return; // Never delete built-in 10 agents
    setWorkspace((prev) => {
      const nextConfigs = {...prev.agentConfigs};
      delete nextConfigs[agentId];
      return {
        ...prev,
        customAgents: prev.customAgents.filter((a) => a.id !== agentId),
        agentConfigs: nextConfigs,
        settings:
          prev.settings.defaultAgentId === agentId
            ? {...prev.settings, defaultAgentId: 'manager'}
            : prev.settings,
      };
    });
  }, []);

  /* ---------------- TEMPORARY & PERSISTENT MEMORY ---------------- */

  const addTemporaryNote = useCallback(
    (title: string, content: string): TemporarySessionNote => {
      const note: TemporarySessionNote = {
        id: makeId('tmp'),
        title: title.trim() || 'Session Note',
        content: content.trim(),
        createdAt: new Date().toISOString(),
      };
      setTemporaryNotes((prev) => [note, ...prev]);
      return note;
    },
    [],
  );

  const deleteTemporaryNote = useCallback((id: string) => {
    setTemporaryNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearTemporaryNotes = useCallback(() => {
    setTemporaryNotes([]);
  }, []);

  const addMemory = useCallback(
    (input: {
      title: string;
      content: string;
      category: MemoryCategory;
      approved?: boolean;
    }): MemoryEntry => {
      const now = new Date().toISOString();
      const entry: MemoryEntry = {
        id: makeId('mem'),
        title: input.title.trim(),
        content: input.content.trim(),
        category: input.category,
        source: 'user',
        approved: input.approved ?? true,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        memories: [entry, ...prev.memories],
      }));
      return entry;
    },
    [],
  );

  const promoteTemporaryNoteToMemory = useCallback(
    (id: string, category: MemoryCategory) => {
      const note = tempNotesRef.current.find((n) => n.id === id);
      if (!note) return;
      addMemory({
        title: note.title,
        content: note.content,
        category,
        approved: true,
      });
      setTemporaryNotes((prev) => prev.filter((n) => n.id !== id));
    },
    [addMemory],
  );

  const updateMemory = useCallback(
    (
      memoryId: string,
      patch: Partial<
        Pick<MemoryEntry, 'title' | 'content' | 'category' | 'approved'>
      >,
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        memories: prev.memories.map((m) =>
          m.id === memoryId
            ? {
                ...m,
                ...patch,
                updatedAt: new Date().toISOString(),
              }
            : m,
        ),
      }));
    },
    [],
  );

  const deleteMemory = useCallback((memoryId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== memoryId),
    }));
  }, []);

  const deleteProjectHistoryEntry = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      projectHistory: prev.projectHistory.filter((h) => h.id !== id),
    }));
  }, []);

  const clearProjectHistory = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      projectHistory: [],
    }));
  }, []);

  /* ---------------- KNOWLEDGE CENTER ---------------- */

  const createKnowledgeNote = useCallback(
    (input: {
      title: string;
      category: KnowledgeCategory;
      tags: string[];
      content: string;
      pinned?: boolean;
    }): KnowledgeNote => {
      const now = new Date().toISOString();
      const note: KnowledgeNote = {
        id: makeId('note'),
        title: input.title.trim(),
        category: input.category,
        tags: input.tags.map((t) => t.trim()).filter(Boolean),
        content: input.content.trim(),
        pinned: Boolean(input.pinned),
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        knowledgeNotes: [note, ...prev.knowledgeNotes],
      }));
      return note;
    },
    [],
  );

  const updateKnowledgeNote = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<KnowledgeNote, 'title' | 'category' | 'tags' | 'content' | 'pinned'>
      >,
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        knowledgeNotes: prev.knowledgeNotes.map((n) =>
          n.id === id
            ? {
                ...n,
                ...patch,
                updatedAt: new Date().toISOString(),
              }
            : n,
        ),
      }));
    },
    [],
  );

  const deleteKnowledgeNote = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      knowledgeNotes: prev.knowledgeNotes.filter((n) => n.id !== id),
    }));
  }, []);

  const addKnowledgeFile = useCallback(
    (input: {
      name: string;
      mimeType: string;
      sizeBytes: number;
      category: KnowledgeCategory;
      content: string;
    }): KnowledgeFile => {
      const file: KnowledgeFile = {
        id: makeId('file'),
        name: input.name.replace(/[/\\<>:"|?*]/g, '_').slice(0, 120),
        mimeType: input.mimeType || 'text/plain',
        sizeBytes: input.sizeBytes,
        category: input.category,
        content: input.content,
        uploadedAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        knowledgeFiles: [file, ...prev.knowledgeFiles],
      }));
      return file;
    },
    [],
  );

  const deleteKnowledgeFile = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      knowledgeFiles: prev.knowledgeFiles.filter((f) => f.id !== id),
    }));
  }, []);

  /* ---------------- CONVERSATION THREADS ---------------- */

  const activeThread = useMemo(() => {
    if (!workspace.activeConversationId) return null;
    return (
      workspace.conversations.find((c) => c.id === workspace.activeConversationId) ??
      null
    );
  }, [workspace.conversations, workspace.activeConversationId]);

  const selectThread = useCallback((threadId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      activeConversationId: threadId,
    }));
  }, []);

  const setThreadAgent = useCallback((threadId: string, agentId: AgentId) => {
    setWorkspace((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === threadId ? {...c, agentId} : c,
      ),
    }));
  }, []);

  const startNewThread = useCallback(
    (agentId?: AgentId): string => {
      const chosenAgent = agentId ?? workspaceRef.current.settings.defaultAgentId;
      const agentDef = getAgentDef(chosenAgent);
      const now = new Date().toISOString();
      const newThread: ConversationThread = {
        id: makeId('thread'),
        title: `New ${agentDef.shortName} Session`,
        agentId: chosenAgent,
        createdAt: now,
        updatedAt: now,
        pinned: false,
        messages: [],
      };
      setWorkspace((prev) => ({
        ...prev,
        conversations: [newThread, ...prev.conversations],
        activeConversationId: newThread.id,
      }));
      return newThread.id;
    },
    [getAgentDef],
  );

  const deleteThread = useCallback((threadId: string) => {
    setWorkspace((prev) => {
      const remaining = prev.conversations.filter((c) => c.id !== threadId);
      const nextActive =
        prev.activeConversationId === threadId
          ? (remaining[0]?.id ?? null)
          : prev.activeConversationId;
      return {
        ...prev,
        conversations: remaining,
        activeConversationId: nextActive,
      };
    });
  }, []);

  const togglePinThread = useCallback((threadId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === threadId ? {...c, pinned: !c.pinned} : c,
      ),
    }));
  }, []);

  const renameThread = useCallback((threadId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setWorkspace((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === threadId
          ? {...c, title: clean, updatedAt: new Date().toISOString()}
          : c,
      ),
    }));
  }, []);

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
    setIsRouting(false);
    setActiveAgentIds([]);
  }, []);

  const classifyTaskViaManager = useCallback(
    async (prompt: string): Promise<RoutingClassification> => {
      setIsRouting(true);
      markAgentActive('manager', true);
      try {
        const state = workspaceRef.current;
        const disabledIds = Object.values(state.agentConfigs)
          .filter((c) => !c.enabled)
          .map((c) => c.id);

        try {
          const decision = await novaAIAdapter.classifyTask(prompt, {
            customAgents: state.customAgents,
            disabledAgentIds: disabledIds,
          });
          const isTargetDisabled = disabledIds.includes(decision.targetAgentId);
          const safeDecision = isTargetDisabled
            ? classifyPromptDeterministically(
                prompt,
                Boolean(serverHealthRef.current?.configured),
                state.customAgents,
                disabledIds,
              )
            : decision;
          setLastRoutingDecision(safeDecision);
          return safeDecision;
        } catch (err) {
          const fallback = classifyPromptDeterministically(
            prompt,
            Boolean(serverHealthRef.current?.configured),
            state.customAgents,
            disabledIds,
          );
          const reason =
            err instanceof Error ? err.message : 'Routing endpoint unavailable';
          const enriched: RoutingClassification = {
            ...fallback,
            usedFallback: true,
            fallbackReason: reason,
            rationale: `${fallback.rationale} (Local routing fallback used because server routing failed.)`,
          };
          setLastRoutingDecision(enriched);
          return enriched;
        }
      } finally {
        setIsRouting(false);
        markAgentActive('manager', false);
      }
    },
    [markAgentActive],
  );

  const sendChatMessage = useCallback(
    async (
      prompt: string,
      agentOverride?: AgentId,
      threadIdOverride?: string,
      options?: {autoRoute?: boolean},
    ) => {
      const trimmed = prompt.trim();
      if (!trimmed || isStreaming || isRouting) return;

      const currentState = workspaceRef.current;
      let targetThreadId = threadIdOverride ?? currentState.activeConversationId;
      let targetThread = targetThreadId
        ? currentState.conversations.find((c) => c.id === targetThreadId) ?? null
        : null;

      let chosenAgentId: AgentId =
        agentOverride ?? targetThread?.agentId ?? currentState.settings.defaultAgentId;

      let routedByManager = false;
      let routingSummary: string | undefined;
      let routingMode: 'gemini-classifier' | 'deterministic-rules' | undefined;

      if (options?.autoRoute) {
        const decision = await classifyTaskViaManager(trimmed);
        chosenAgentId = decision.targetAgentId;
        routedByManager = true;
        routingMode = decision.routingMode;
        const routedDef = getAgentDef(decision.targetAgentId);
        routingSummary = `${routedDef.name} · ${decision.category} — ${decision.rationale}`;
      }

      const chosenDef = getAgentDef(chosenAgentId);
      const now = new Date().toISOString();

      if (!targetThread) {
        const created: ConversationThread = {
          id: makeId('thread'),
          title: trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed,
          agentId: chosenAgentId,
          createdAt: now,
          updatedAt: now,
          pinned: false,
          messages: [],
        };
        targetThreadId = created.id;
        targetThread = created;
      }

      const userMsg: ChatMessage = {
        id: makeId('msg'),
        role: 'user',
        content: trimmed,
        timestamp: now,
        agentId: chosenAgentId,
        routedByManager,
        routingSummary,
        routingMode,
        status: 'complete',
      };

      const assistantMsgId = makeId('msg');
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: now,
        agentId: chosenAgentId,
        routedByManager,
        routingSummary,
        routingMode,
        status: 'streaming',
      };

      const contextNoteBlock = buildContextNoteBlock(currentState);
      const historyContext = targetThread.messages
        .filter((m) => m.status === 'complete' && m.content.trim().length > 0)
        .map((m) => ({role: m.role, content: m.content}));

      const autoTitle =
        targetThread.messages.length === 0
          ? trimmed.length > 48
            ? `${trimmed.slice(0, 48)}…`
            : trimmed
          : targetThread.title;

      setWorkspace((prev) => {
        const exists = prev.conversations.some((c) => c.id === targetThreadId);
        const updatedThread: ConversationThread = {
          ...(targetThread as ConversationThread),
          title: autoTitle,
          agentId: chosenAgentId,
          updatedAt: now,
          messages: [...targetThread!.messages, userMsg, assistantPlaceholder],
        };
        const conversations = exists
          ? prev.conversations.map((c) =>
              c.id === targetThreadId ? updatedThread : c,
            )
          : [updatedThread, ...prev.conversations];
        return {
          ...prev,
          conversations,
          activeConversationId: targetThreadId,
        };
      });

      const agentConfig = currentState.agentConfigs[chosenAgentId];
      if (agentConfig && !agentConfig.enabled) {
        const pausedError = `${chosenDef.name} is currently paused. Re-enable it in AI Agents to execute requests.`;
        setWorkspace((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === targetThreadId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: pausedError,
                          status: 'error',
                          errorMessage: pausedError,
                        }
                      : m,
                  ),
                }
              : c,
          ),
        }));
        return;
      }

      const thinkingLevel: ThinkingLevel =
        agentConfig?.thinkingLevel ?? currentState.settings.defaultThinkingLevel;
      const systemDirective =
        (agentConfig?.customDirective ?? chosenDef.defaultDirective) +
        contextNoteBlock;

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);
      markAgentActive(chosenAgentId, true);

      const startedMs = Date.now();

      try {
        const response = await novaAIAdapter.dispatchPrompt(
          {
            prompt: trimmed,
            agentId: chosenAgentId,
            agentMeta: {
              name: chosenDef.name,
              specialty: chosenDef.specialty,
              responsibility: chosenDef.responsibility,
              outputContract: chosenDef.outputContract,
            },
            systemDirective,
            thinkingLevel,
            responseStyle: currentState.settings.responseStyle,
            historyContext,
          },
          (accumulated) => {
            setWorkspace((prev) => ({
              ...prev,
              conversations: prev.conversations.map((c) =>
                c.id === targetThreadId
                  ? {
                      ...c,
                      updatedAt: new Date().toISOString(),
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? {...m, content: accumulated, status: 'streaming'}
                          : m,
                      ),
                    }
                  : c,
              ),
            }));
          },
          controller.signal,
        );

        const finishedAt = new Date().toISOString();
        const finalLatency = response.latencyMs || Date.now() - startedMs;

        setWorkspace((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === targetThreadId
              ? {
                  ...c,
                  updatedAt: finishedAt,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: response.output || m.content,
                          modelUsed: response.modelUsed,
                          latencyMs: finalLatency,
                          status: 'complete',
                        }
                      : m,
                  ),
                }
              : c,
          ),
        }));
      } catch (err) {
        const isAbort = isAbortError(err, controller.signal);
        const errorText = isAbort
          ? 'Generation stopped by user.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach NOVA server endpoint.';

        setWorkspace((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === targetThreadId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: m.content || errorText,
                          status: isAbort ? 'complete' : 'error',
                          errorMessage: isAbort ? undefined : errorText,
                        }
                      : m,
                  ),
                }
              : c,
          ),
        }));
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
        markAgentActive(chosenAgentId, false);
      }
    },
    [
      isStreaming,
      isRouting,
      classifyTaskViaManager,
      getAgentDef,
      buildContextNoteBlock,
      markAgentActive,
    ],
  );

  const updateAgentConfig = useCallback(
    (agentId: AgentId, patch: Partial<AgentConfigState>) => {
      setWorkspace((prev) => {
        const existing = prev.agentConfigs[agentId] ?? {
          id: agentId,
          enabled: true,
          thinkingLevel: 'medium',
          customDirective:
            prev.customAgents.find((a) => a.id === agentId)?.defaultDirective ??
            AGENT_MAP[agentId]?.defaultDirective ??
            '',
        };
        return {
          ...prev,
          agentConfigs: {
            ...prev.agentConfigs,
            [agentId]: {
              ...existing,
              ...patch,
            },
          },
        };
      });
    },
    [],
  );

  const resetAgentConfigs = useCallback(() => {
    setWorkspace((prev) => {
      const defaults = createDefaultAgentConfigs();
      for (const ca of prev.customAgents) {
        defaults[ca.id] = {
          id: ca.id,
          enabled: true,
          thinkingLevel: ca.defaultThinkingLevel,
          customDirective: ca.defaultDirective,
        };
      }
      return {
        ...prev,
        agentConfigs: defaults,
      };
    });
  }, []);

  const openChatWithAgent = useCallback(
    (
      agentId: AgentId,
      initialPrompt?: string,
      options?: {autoRoute?: boolean},
    ) => {
      const threadId = startNewThread(agentId);
      setActiveNav('chat');
      if (initialPrompt && initialPrompt.trim()) {
        void sendChatMessage(initialPrompt, agentId, threadId, options);
      }
    },
    [startNewThread, sendChatMessage],
  );

  const openBrainWithObjective = useCallback((objective: string) => {
    setActiveNav('brain');
    if (typeof window !== 'undefined' && objective.trim()) {
      window.sessionStorage.setItem('nova_brain_prefill', objective.trim());
    }
  }, []);

  /* ---------------- TASKS & CANCELLATION ---------------- */

  const createTask = useCallback(
    (input: {
      title: string;
      instructions: string;
      agentId: AgentId;
      priority: TaskPriority;
      routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
      brainRunId?: string;
      workflowRunId?: string;
      stepNumber?: number;
      classificationCategory?: string;
      routingRationale?: string;
      routingMode?: 'gemini-classifier' | 'deterministic-rules';
    }): NovaTask => {
      const now = new Date().toISOString();
      const newTask: NovaTask = {
        id: makeId('task'),
        title: input.title.trim(),
        instructions: input.instructions.trim(),
        agentId: input.agentId,
        routedBy: input.routedBy ?? 'direct',
        brainRunId: input.brainRunId,
        workflowRunId: input.workflowRunId,
        stepNumber: input.stepNumber,
        classificationCategory: input.classificationCategory,
        routingRationale: input.routingRationale,
        routingMode: input.routingMode,
        priority: input.priority,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        executionCount: 0,
      };
      setWorkspace((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      return newTask;
    },
    [],
  );

  const deleteTask = useCallback((taskId: string) => {
    taskAbortControllersRef.current[taskId]?.abort();
    delete taskAbortControllersRef.current[taskId];
    setRunningTaskIds((prev) => prev.filter((id) => id !== taskId));
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const cancelTask = useCallback(
    (taskId: string) => {
      const now = new Date().toISOString();
      const controller = taskAbortControllersRef.current[taskId];
      if (controller) {
        delete taskAbortControllersRef.current[taskId];
        controller.abort();
        setRunningTaskIds((prev) => prev.filter((id) => id !== taskId));
        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? {...t, status: 'cancelled', updatedAt: now} : t,
          ),
        }));
        return;
      }

      const target = workspaceRef.current.tasks.find((t) => t.id === taskId);
      setRunningTaskIds((prev) => prev.filter((id) => id !== taskId));
      if (target) {
        markAgentActive(target.agentId, false);
      }

      if (!target || (target.status !== 'pending' && target.status !== 'running')) {
        return;
      }

      const cancelRecord: ExecutionRecord = {
        id: makeId('exec'),
        taskId: target.id,
        taskTitle: target.title,
        agentId: target.agentId,
        routedBy: target.routedBy,
        routingRationale: target.routingRationale,
        prompt: target.instructions,
        output: '',
        status: 'cancelled',
        modelUsed: serverHealthRef.current?.model ?? 'gemini-helium',
        latencyMs: 0,
        startedAt: now,
        completedAt: now,
        errorMessage: 'Task cancelled by user before completion.',
        executionMode: 'on-demand-server',
      };

      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId && (t.status === 'pending' || t.status === 'running')
            ? {...t, status: 'cancelled', updatedAt: now}
            : t,
        ),
        executions: [cancelRecord, ...prev.executions],
      }));
    },
    [markAgentActive],
  );

  const toggleTaskManualComplete = useCallback(
    (taskId: string) => {
      const target = workspaceRef.current.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const markingDone = target.status !== 'completed';
      const now = new Date().toISOString();

      if (markingDone) {
        const controller = taskAbortControllersRef.current[taskId];
        if (controller) {
          delete taskAbortControllersRef.current[taskId];
          controller.abort();
        }
        setRunningTaskIds((prev) => prev.filter((id) => id !== taskId));
        markAgentActive(target.agentId, false);
      }

      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: markingDone ? 'completed' : 'pending',
                updatedAt: now,
              }
            : t,
        ),
      }));
    },
    [markAgentActive],
  );

  const executeTaskByObject = useCallback(
    async (task: NovaTask): Promise<ExecutionRecord | undefined> => {
      if (taskAbortControllersRef.current[task.id]) {
        return undefined;
      }

      const state = workspaceRef.current;
      const agentConfig = state.agentConfigs[task.agentId];
      const agent = getAgentDef(task.agentId);
      const startedAt = new Date().toISOString();
      const startMs = Date.now();
      const activeFallbackModel =
        serverHealthRef.current?.model ?? 'gemini-helium';

      if (agentConfig && !agentConfig.enabled) {
        const pausedMsg = `${agent.name} is paused. Enable it in AI Agents before running this task.`;
        const failedRecord: ExecutionRecord = {
          id: makeId('exec'),
          taskId: task.id,
          taskTitle: task.title,
          agentId: task.agentId,
          routedBy: task.routedBy,
          routingRationale: task.routingRationale,
          prompt: task.instructions,
          output: '',
          status: 'failed',
          modelUsed: activeFallbackModel,
          latencyMs: 0,
          startedAt,
          completedAt: startedAt,
          errorMessage: pausedMsg,
          executionMode: 'on-demand-server',
        };
        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  status: 'failed',
                  updatedAt: startedAt,
                  lastRunAt: startedAt,
                  executionCount: t.executionCount + 1,
                }
              : t,
          ),
          executions: [failedRecord, ...prev.executions],
        }));
        return failedRecord;
      }

      const controller = new AbortController();
      taskAbortControllersRef.current[task.id] = controller;

      setRunningTaskIds((prev) =>
        prev.includes(task.id) ? prev : [...prev, task.id],
      );
      markAgentActive(task.agentId, true);
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id ? {...t, status: 'running', updatedAt: startedAt} : t,
        ),
      }));

      const contextNoteBlock = buildContextNoteBlock(state);
      const taskPrompt = `Task Title: ${task.title}\nPriority: ${task.priority}\n\nInstructions:\n${task.instructions}`;

      try {
        const result = await novaAIAdapter.dispatchPrompt(
          {
            prompt: taskPrompt,
            agentId: task.agentId,
            agentMeta: {
              name: agent.name,
              specialty: agent.specialty,
              responsibility: agent.responsibility,
              outputContract: agent.outputContract,
            },
            systemDirective:
              (agentConfig?.customDirective ?? agent.defaultDirective) +
              contextNoteBlock,
            thinkingLevel:
              agentConfig?.thinkingLevel ?? state.settings.defaultThinkingLevel,
            responseStyle: state.settings.responseStyle,
            historyContext: [],
          },
          undefined,
          controller.signal,
        );

        if (controller.signal.aborted) {
          throw new DOMException('Task cancelled by user.', 'AbortError');
        }

        const completedAt = new Date().toISOString();
        const record: ExecutionRecord = {
          id: makeId('exec'),
          taskId: task.id,
          taskTitle: task.title,
          agentId: task.agentId,
          routedBy: task.routedBy,
          routingRationale: task.routingRationale,
          prompt: task.instructions,
          output: result.output,
          status: 'completed',
          modelUsed: result.modelUsed,
          latencyMs: result.latencyMs || Date.now() - startMs,
          startedAt,
          completedAt,
          executionMode: 'on-demand-server',
        };

        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  status: 'completed',
                  updatedAt: completedAt,
                  lastRunAt: completedAt,
                  executionCount: t.executionCount + 1,
                }
              : t,
          ),
          executions: [record, ...prev.executions],
        }));
        return record;
      } catch (err) {
        const completedAt = new Date().toISOString();
        const isCancelled = isAbortError(err, controller.signal);
        const latestTask = workspaceRef.current.tasks.find(
          (t) => t.id === task.id,
        );
        const preserveManualDone =
          isCancelled && latestTask?.status === 'completed';
        const errMsg = isCancelled
          ? preserveManualDone
            ? 'In-flight run stopped because task was marked done.'
            : 'Task cancelled by user.'
          : err instanceof Error
            ? err.message
            : 'Task execution failed on server.';

        const record: ExecutionRecord = {
          id: makeId('exec'),
          taskId: task.id,
          taskTitle: task.title,
          agentId: task.agentId,
          routedBy: task.routedBy,
          routingRationale: task.routingRationale,
          prompt: task.instructions,
          output: '',
          status: isCancelled ? 'cancelled' : 'failed',
          modelUsed: activeFallbackModel,
          latencyMs: Date.now() - startMs,
          startedAt,
          completedAt,
          errorMessage: errMsg,
          executionMode: 'on-demand-server',
        };

        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  status: preserveManualDone
                    ? 'completed'
                    : isCancelled
                      ? 'cancelled'
                      : 'failed',
                  updatedAt: completedAt,
                  lastRunAt: completedAt,
                  executionCount: t.executionCount + 1,
                }
              : t,
          ),
          executions: [record, ...prev.executions],
        }));
        return record;
      } finally {
        if (taskAbortControllersRef.current[task.id] === controller) {
          delete taskAbortControllersRef.current[task.id];
        }
        setRunningTaskIds((prev) => prev.filter((id) => id !== task.id));
        markAgentActive(task.agentId, false);
      }
    },
    [getAgentDef, buildContextNoteBlock, markAgentActive],
  );

  const executeTask = useCallback(
    async (taskId: string): Promise<ExecutionRecord | undefined> => {
      const task = workspaceRef.current.tasks.find((t) => t.id === taskId);
      if (!task) return undefined;
      return executeTaskByObject(task);
    },
    [executeTaskByObject],
  );

  const submitTaskViaManager = useCallback(
    async (input: {
      prompt: string;
      title?: string;
      agentId?: AgentId;
      autoRoute: boolean;
      priority?: TaskPriority;
      routedBy?: 'manager-auto' | 'central-brain' | 'automation' | 'direct';
      runImmediately?: boolean;
    }): Promise<{
      task: NovaTask;
      execution?: ExecutionRecord;
      routing?: RoutingClassification;
    }> => {
      const trimmed = input.prompt.trim();
      let assignedAgent: AgentId = input.agentId ?? 'manager';
      let routing: RoutingClassification | undefined;

      if (input.autoRoute) {
        routing = await classifyTaskViaManager(trimmed);
        assignedAgent = routing.targetAgentId;
      }

      const assignedDef = getAgentDef(assignedAgent);
      const task = createTask({
        title:
          input.title?.trim() ||
          routing?.suggestedTitle ||
          (trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed),
        instructions: trimmed,
        agentId: assignedAgent,
        priority: input.priority ?? routing?.recommendedPriority ?? 'normal',
        routedBy:
          input.routedBy ?? (input.autoRoute ? 'manager-auto' : 'direct'),
        classificationCategory: routing?.category ?? assignedDef.specialty,
        routingRationale: routing?.rationale,
        routingMode: routing?.routingMode,
      });

      let execution: ExecutionRecord | undefined;
      if (input.runImmediately) {
        execution = await executeTaskByObject(task);
      }

      const finalTask: NovaTask = execution
        ? {
            ...task,
            status: execution.status,
            updatedAt: execution.completedAt,
            lastRunAt: execution.completedAt,
            executionCount: task.executionCount + 1,
          }
        : task;

      return {task: finalTask, execution, routing};
    },
    [classifyTaskViaManager, getAgentDef, createTask, executeTaskByObject],
  );

  /* ---------------- NOVA CENTRAL BRAIN ORCHESTRATION & RECOVERY ---------------- */

  const planWithCentralBrain = useCallback(
    async (objective: string): Promise<BrainOrchestrationRun> => {
      const trimmed = objective.trim();
      if (!trimmed) {
        throw new Error('Objective instructions cannot be empty.');
      }

      const state = workspaceRef.current;
      const approvedMemories = state.memories.filter((m) => m.approved);
      const completedTaskTitles = state.tasks
        .filter((t) => t.status === 'completed')
        .map((t) => t.title);
      const pendingTaskTitles = state.tasks
        .filter((t) => t.status === 'pending' || t.status === 'running')
        .map((t) => t.title);
      const disabledIds = Object.values(state.agentConfigs)
        .filter((c) => !c.enabled)
        .map((c) => c.id);

      setIsBrainPlanning(true);
      markAgentActive('manager', true);

      try {
        const plan = await novaAIAdapter.planCentralBrain({
          objective: trimmed,
          approvedMemories,
          projectHistory: state.projectHistory.slice(0, 6),
          completedTaskTitles,
          pendingTaskTitles,
          customAgents: state.customAgents,
          disabledAgentIds: disabledIds,
        });

        const now = new Date().toISOString();
        const runId = makeId('brain');

        const steps: BrainPlanStep[] = plan.steps.map((s) => ({
          id: makeId('step'),
          stepNumber: s.stepNumber,
          title: s.title,
          instructions: s.instructions,
          agentId: s.agentId,
          category: s.category,
          dependsOnStep: s.dependsOnStep,
          status: 'pending',
        }));

        const initialComms: AgentMessageEnvelope[] = [
          {
            id: makeId('comm'),
            runId,
            fromAgentId: 'manager',
            toAgentId: steps[0]?.agentId ?? 'manager',
            messageType: 'delegation',
            summary: `Central Brain identified [${plan.categories.join(', ')}] and planned ${steps.length} step(s).`,
            payload: plan.coordinationStrategy,
            timestamp: now,
          },
        ];

        const run: BrainOrchestrationRun = {
          id: runId,
          objective: plan.objective,
          understanding: plan.understanding,
          categories: plan.categories,
          coordinationStrategy: plan.coordinationStrategy,
          planMode: plan.planMode,
          apiConfigured: plan.apiConfigured,
          status: 'planned',
          steps,
          communications: initialComms,
          startedAt: now,
        };

        const newSuggestedMemories: MemoryEntry[] = plan.suggestedMemories
          .filter(
            (sm) =>
              !state.memories.some(
                (existing) =>
                  existing.title.toLowerCase() === sm.title.toLowerCase(),
              ),
          )
          .map((sm) => ({
            id: makeId('mem'),
            title: sm.title,
            content: sm.content,
            category: sm.category,
            source: 'brain_suggested',
            approved: false,
            createdAt: now,
            updatedAt: now,
          }));

        setWorkspace((prev) => ({
          ...prev,
          brainRuns: [run, ...prev.brainRuns],
          memories:
            newSuggestedMemories.length > 0
              ? [...newSuggestedMemories, ...prev.memories]
              : prev.memories,
        }));

        return run;
      } finally {
        setIsBrainPlanning(false);
        markAgentActive('manager', false);
      }
    },
    [markAgentActive],
  );

  const appendBrainCommunication = useCallback(
    (runId: string, envelope: AgentMessageEnvelope) => {
      setWorkspace((prev) => ({
        ...prev,
        brainRuns: prev.brainRuns.map((r) =>
          r.id === runId
            ? {...r, communications: [...r.communications, envelope]}
            : r,
        ),
      }));
    },
    [],
  );

  const reassignBrainStepAgent = useCallback(
    (runId: string, stepId: string, agentId: AgentId) => {
      setWorkspace((prev) => ({
        ...prev,
        brainRuns: prev.brainRuns.map((r) =>
          r.id === runId
            ? {
                ...r,
                steps: r.steps.map((s) =>
                  s.id === stepId ? {...s, agentId} : s,
                ),
              }
            : r,
        ),
      }));
    },
    [],
  );

  const executeBrainRun = useCallback(
    async (runId: string, options?: {resumeFromFailed?: boolean}) => {
      if (isBrainRunning) return;
      const run = workspaceRef.current.brainRuns.find((r) => r.id === runId);
      if (!run) return;

      const resume = Boolean(options?.resumeFromFailed);
      const controller = new AbortController();
      brainAbortControllerRef.current = controller;
      const runStartMs = Date.now();

      setIsBrainRunning(true);
      setActiveBrainRunId(runId);

      setWorkspace((prev) => ({
        ...prev,
        brainRuns: prev.brainRuns.map((r) =>
          r.id === runId
            ? {
                ...r,
                status: 'running',
                errorMessage: undefined,
                completedAt: undefined,
                consolidatedOutput: resume ? r.consolidatedOutput : undefined,
                steps: r.steps.map((s) =>
                  resume && s.status === 'completed'
                    ? s
                    : {
                        ...s,
                        status: 'pending',
                        output: undefined,
                        errorMessage: undefined,
                      },
                ),
              }
            : r,
        ),
      }));

      const memoryContext = buildContextNoteBlock(workspaceRef.current);

      const stepResults: Array<{
        stepNumber: number;
        agentId: AgentId;
        title: string;
        output: string;
      }> = [];

      const agentsInvolved = new Set<AgentId>(['manager']);
      let aborted = false;
      let failed = false;
      let failureMessage = '';

      if (resume) {
        appendBrainCommunication(runId, {
          id: makeId('comm'),
          runId,
          fromAgentId: 'manager',
          toAgentId: 'manager',
          messageType: 'delegation',
          summary:
            'Manager Agent initiated task recovery from previously failed/cancelled step.',
          payload:
            'Completed step outputs preserved and carried forward into remaining steps.',
          timestamp: new Date().toISOString(),
        });
      }

      const freshRunSnapshot =
        workspaceRef.current.brainRuns.find((r) => r.id === runId) ?? run;

      for (let i = 0; i < freshRunSnapshot.steps.length; i += 1) {
        if (controller.signal.aborted) {
          aborted = true;
          break;
        }

        const step = freshRunSnapshot.steps[i];
        const agent = getAgentDef(step.agentId);
        agentsInvolved.add(step.agentId);

        if (resume && step.status === 'completed' && step.output) {
          stepResults.push({
            stepNumber: step.stepNumber,
            agentId: step.agentId,
            title: step.title,
            output: step.output,
          });
          continue;
        }

        const stateSnapshot = workspaceRef.current;
        const agentCfg = stateSnapshot.agentConfigs[step.agentId];

        const linkedTask = createTask({
          title: `Brain Step ${step.stepNumber}: ${step.title}`,
          instructions: step.instructions,
          agentId: step.agentId,
          priority: 'high',
          routedBy: 'central-brain',
          brainRunId: runId,
          stepNumber: step.stepNumber,
          classificationCategory: step.category,
          routingRationale: `Coordinated by Aryans.AgenTs Central Brain under "${run.objective.slice(0, 64)}"`,
        });

        appendBrainCommunication(runId, {
          id: makeId('comm'),
          runId,
          fromAgentId: 'manager',
          toAgentId: step.agentId,
          stepNumber: step.stepNumber,
          messageType: 'delegation',
          summary: `Manager delegated Step ${step.stepNumber} (${step.title}) to ${agent.name}.`,
          payload: step.instructions,
          timestamp: new Date().toISOString(),
        });

        const priorResult = stepResults[stepResults.length - 1];
        if (priorResult) {
          const priorDef = getAgentDef(priorResult.agentId);
          appendBrainCommunication(runId, {
            id: makeId('comm'),
            runId,
            fromAgentId: priorResult.agentId,
            toAgentId: step.agentId,
            stepNumber: step.stepNumber,
            messageType: 'handoff',
            summary: `${priorDef.shortName} passed Step ${priorResult.stepNumber} context to ${agent.shortName}.`,
            payload: priorResult.output.slice(0, 600),
            timestamp: new Date().toISOString(),
          });
        }

        const stepStartIso = new Date().toISOString();
        const stepStartMs = Date.now();

        setRunningTaskIds((prev) => [...prev, linkedTask.id]);
        markAgentActive(step.agentId, true);

        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === linkedTask.id
              ? {...t, status: 'running', updatedAt: stepStartIso}
              : t,
          ),
          brainRuns: prev.brainRuns.map((r) =>
            r.id === runId
              ? {
                  ...r,
                  steps: r.steps.map((s) =>
                    s.id === step.id
                      ? {
                          ...s,
                          status: 'running',
                          linkedTaskId: linkedTask.id,
                        }
                      : s,
                  ),
                }
              : r,
          ),
        }));

        if (agentCfg && !agentCfg.enabled) {
          const pausedErr = `${agent.name} is paused in AI Agents. Re-enable it or reassign Step ${step.stepNumber} to resume.`;
          failed = true;
          failureMessage = pausedErr;

          const errRecord: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: step.agentId,
            routedBy: 'central-brain',
            routingRationale: linkedTask.routingRationale,
            prompt: step.instructions,
            output: '',
            status: 'failed',
            modelUsed: serverHealthRef.current?.model ?? 'gemini-helium',
            latencyMs: 0,
            startedAt: stepStartIso,
            completedAt: new Date().toISOString(),
            errorMessage: pausedErr,
            executionMode: 'on-demand-server',
          };

          appendBrainCommunication(runId, {
            id: makeId('comm'),
            runId,
            fromAgentId: step.agentId,
            toAgentId: 'manager',
            stepNumber: step.stepNumber,
            messageType: 'error',
            summary: `${agent.name} is paused; execution stopped for recovery.`,
            payload: pausedErr,
            timestamp: new Date().toISOString(),
          });

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {...t, status: 'failed', executionCount: 1}
                : t,
            ),
            executions: [errRecord, ...prev.executions],
            brainRuns: prev.brainRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.id === step.id
                        ? {...s, status: 'failed', errorMessage: pausedErr}
                        : s,
                    ),
                  }
                : r,
            ),
          }));

          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(step.agentId, false);
          break;
        }

        const handoffText =
          stepResults.length > 0
            ? `\n\nContext from preceding specialist steps:\n${stepResults
                .map(
                  (r) =>
                    `[Step ${r.stepNumber} — ${getAgentDef(r.agentId).name} (${r.title})]:\n${r.output}`,
                )
                .join('\n\n')}`
            : '';

        const compiledStepPrompt = `Overall Central Brain Objective: ${run.objective}\nAssigned Step ${step.stepNumber} (${step.title}):\n${step.instructions}${handoffText}`;

        try {
          const response = await novaAIAdapter.dispatchPrompt(
            {
              prompt: compiledStepPrompt,
              agentId: step.agentId,
              agentMeta: {
                name: agent.name,
                specialty: agent.specialty,
                responsibility: agent.responsibility,
                outputContract: agent.outputContract,
              },
              systemDirective:
                (agentCfg?.customDirective ?? agent.defaultDirective) +
                memoryContext,
              thinkingLevel:
                agentCfg?.thinkingLevel ??
                stateSnapshot.settings.defaultThinkingLevel,
              responseStyle: stateSnapshot.settings.responseStyle,
              historyContext: [],
            },
            (accumulated) => {
              setWorkspace((prev) => ({
                ...prev,
                brainRuns: prev.brainRuns.map((r) =>
                  r.id === runId
                    ? {
                        ...r,
                        steps: r.steps.map((s) =>
                          s.id === step.id ? {...s, output: accumulated} : s,
                        ),
                      }
                    : r,
                ),
              }));
            },
            controller.signal,
          );

          const finishedIso = new Date().toISOString();
          const latencyMs = response.latencyMs || Date.now() - stepStartMs;

          const execRecord: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: step.agentId,
            routedBy: 'central-brain',
            routingRationale: linkedTask.routingRationale,
            prompt: step.instructions,
            output: response.output,
            status: 'completed',
            modelUsed: response.modelUsed,
            latencyMs,
            startedAt: stepStartIso,
            completedAt: finishedIso,
            executionMode: 'on-demand-server',
          };

          stepResults.push({
            stepNumber: step.stepNumber,
            agentId: step.agentId,
            title: step.title,
            output: response.output,
          });

          appendBrainCommunication(runId, {
            id: makeId('comm'),
            runId,
            fromAgentId: step.agentId,
            toAgentId: 'manager',
            stepNumber: step.stepNumber,
            messageType: 'result',
            summary: `${agent.name} returned Step ${step.stepNumber} results to Manager Agent (${latencyMs} ms).`,
            payload: response.output,
            timestamp: finishedIso,
          });

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {
                    ...t,
                    status: 'completed',
                    updatedAt: finishedIso,
                    lastRunAt: finishedIso,
                    executionCount: 1,
                  }
                : t,
            ),
            executions: [execRecord, ...prev.executions],
            brainRuns: prev.brainRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.id === step.id
                        ? {
                            ...s,
                            status: 'completed',
                            output: response.output,
                            latencyMs,
                            modelUsed: response.modelUsed,
                          }
                        : s,
                    ),
                  }
                : r,
            ),
          }));
        } catch (err) {
          const isAbort = isAbortError(err, controller.signal);
          const finishedIso = new Date().toISOString();
          const msg = isAbort
            ? 'Brain orchestration cancelled by user.'
            : err instanceof Error
              ? err.message
              : 'Step execution failed.';

          if (isAbort) {
            aborted = true;
          } else {
            failed = true;
            failureMessage = msg;
          }

          const execRecord: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: step.agentId,
            routedBy: 'central-brain',
            routingRationale: linkedTask.routingRationale,
            prompt: step.instructions,
            output: '',
            status: isAbort ? 'cancelled' : 'failed',
            modelUsed: serverHealthRef.current?.model ?? 'gemini-helium',
            latencyMs: Date.now() - stepStartMs,
            startedAt: stepStartIso,
            completedAt: finishedIso,
            errorMessage: msg,
            executionMode: 'on-demand-server',
          };

          appendBrainCommunication(runId, {
            id: makeId('comm'),
            runId,
            fromAgentId: step.agentId,
            toAgentId: 'manager',
            stepNumber: step.stepNumber,
            messageType: isAbort ? 'cancelled' : 'error',
            summary: isAbort
              ? `Step ${step.stepNumber} cancelled by user.`
              : `${agent.name} reported an error in Step ${step.stepNumber}.`,
            payload: msg,
            timestamp: finishedIso,
          });

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {
                    ...t,
                    status: isAbort ? 'cancelled' : 'failed',
                    updatedAt: finishedIso,
                    lastRunAt: finishedIso,
                    executionCount: 1,
                  }
                : t,
            ),
            executions: [execRecord, ...prev.executions],
            brainRuns: prev.brainRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.id === step.id
                        ? {
                            ...s,
                            status: isAbort ? 'cancelled' : 'failed',
                            errorMessage: msg,
                          }
                        : s,
                    ),
                  }
                : r,
            ),
          }));

          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(step.agentId, false);
          break;
        } finally {
          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(step.agentId, false);
        }
      }

      // Consolidation Phase via Manager Agent
      if (!aborted && !failed && stepResults.length > 0) {
        setWorkspace((prev) => ({
          ...prev,
          brainRuns: prev.brainRuns.map((r) =>
            r.id === runId ? {...r, status: 'consolidating'} : r,
          ),
        }));
        markAgentActive('manager', true);

        const managerDef = getAgentDef('manager');
        const managerCfg = workspaceRef.current.agentConfigs.manager;
        const synthesisPrompt = `Original User Objective:\n${run.objective}\n\nSpecialist Agent Reports:\n${stepResults
          .map(
            (r) =>
              `### Step ${r.stepNumber} — ${getAgentDef(r.agentId).name} (${r.title})\n${r.output}`,
          )
          .join(
            '\n\n',
          )}\n\nPlease synthesize all specialist outputs into a clear, unified, actionable Consolidated Final Response for Aryan.AgenTs.`;

        try {
          const finalRes = await novaAIAdapter.dispatchPrompt(
            {
              prompt: synthesisPrompt,
              agentId: 'manager',
              agentMeta: {
                name: managerDef.name,
                specialty: managerDef.specialty,
                responsibility: managerDef.responsibility,
                outputContract: managerDef.outputContract,
              },
              systemDirective:
                (managerCfg?.customDirective ?? managerDef.defaultDirective) +
                memoryContext,
              thinkingLevel:
                managerCfg?.thinkingLevel ??
                workspaceRef.current.settings.defaultThinkingLevel,
              responseStyle: workspaceRef.current.settings.responseStyle,
              historyContext: [],
            },
            (accumulated) => {
              setWorkspace((prev) => ({
                ...prev,
                brainRuns: prev.brainRuns.map((r) =>
                  r.id === runId ? {...r, consolidatedOutput: accumulated} : r,
                ),
              }));
            },
            controller.signal,
          );

          const finishedAt = new Date().toISOString();
          const totalLatencyMs = Date.now() - runStartMs;

          appendBrainCommunication(runId, {
            id: makeId('comm'),
            runId,
            fromAgentId: 'manager',
            toAgentId: 'manager',
            messageType: 'consolidation',
            summary: `Manager Agent synthesized ${stepResults.length} specialist reports into final response.`,
            payload: finalRes.output,
            timestamp: finishedAt,
          });

          const historyEntry: ProjectHistoryEntry = {
            id: makeId('proj'),
            brainRunId: runId,
            title:
              run.objective.length > 72
                ? `${run.objective.slice(0, 72)}…`
                : run.objective,
            summary: run.understanding,
            categories: run.categories,
            agentsInvolved: Array.from(agentsInvolved),
            outcome: 'completed',
            createdAt: finishedAt,
          };

          setWorkspace((prev) => ({
            ...prev,
            brainRuns: prev.brainRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    status: 'completed',
                    consolidatedOutput: finalRes.output,
                    completedAt: finishedAt,
                    totalLatencyMs,
                  }
                : r,
            ),
            projectHistory: [historyEntry, ...prev.projectHistory],
          }));
        } catch (err) {
          const isAbort = isAbortError(err, controller.signal);
          const finishedAt = new Date().toISOString();
          const msg = isAbort
            ? 'Consolidation cancelled by user.'
            : err instanceof Error
              ? err.message
              : 'Manager consolidation failed.';

          const historyEntry: ProjectHistoryEntry = {
            id: makeId('proj'),
            brainRunId: runId,
            title:
              run.objective.length > 72
                ? `${run.objective.slice(0, 72)}…`
                : run.objective,
            summary: msg,
            categories: run.categories,
            agentsInvolved: Array.from(agentsInvolved),
            outcome: isAbort ? 'cancelled' : 'failed',
            createdAt: finishedAt,
          };

          setWorkspace((prev) => ({
            ...prev,
            brainRuns: prev.brainRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    status: isAbort ? 'cancelled' : 'failed',
                    errorMessage: msg,
                    completedAt: finishedAt,
                    totalLatencyMs: Date.now() - runStartMs,
                  }
                : r,
            ),
            projectHistory: [historyEntry, ...prev.projectHistory],
          }));
        } finally {
          markAgentActive('manager', false);
        }
      } else if (aborted || failed) {
        const finishedAt = new Date().toISOString();
        const finalStatus = aborted ? 'cancelled' : 'failed';
        const finalErr = aborted
          ? 'Central Brain execution cancelled by user.'
          : failureMessage;

        const historyEntry: ProjectHistoryEntry = {
          id: makeId('proj'),
          brainRunId: runId,
          title:
            run.objective.length > 72
              ? `${run.objective.slice(0, 72)}…`
              : run.objective,
          summary: finalErr,
          categories: run.categories,
          agentsInvolved: Array.from(agentsInvolved),
          outcome: finalStatus,
          createdAt: finishedAt,
        };

        setWorkspace((prev) => ({
          ...prev,
          brainRuns: prev.brainRuns.map((r) =>
            r.id === runId
              ? {
                  ...r,
                  status: finalStatus,
                  errorMessage: finalErr,
                  completedAt: finishedAt,
                  totalLatencyMs: Date.now() - runStartMs,
                  steps: r.steps.map((s) =>
                    s.status === 'pending'
                      ? {...s, status: aborted ? 'cancelled' : 'pending'}
                      : s,
                  ),
                }
              : r,
          ),
          projectHistory: [historyEntry, ...prev.projectHistory],
        }));
      }

      brainAbortControllerRef.current = null;
      setIsBrainRunning(false);
      setActiveBrainRunId(null);
    },
    [
      isBrainRunning,
      buildContextNoteBlock,
      getAgentDef,
      createTask,
      appendBrainCommunication,
      markAgentActive,
    ],
  );

  const cancelBrainRun = useCallback((runId?: string) => {
    brainAbortControllerRef.current?.abort();
    if (runId) {
      const now = new Date().toISOString();
      setWorkspace((prev) => ({
        ...prev,
        brainRuns: prev.brainRuns.map((r) =>
          r.id === runId &&
          (r.status === 'planned' ||
            r.status === 'running' ||
            r.status === 'consolidating')
            ? {
                ...r,
                status: 'cancelled',
                errorMessage: 'Cancelled by user.',
                completedAt: now,
                steps: r.steps.map((s) =>
                  s.status === 'pending' || s.status === 'running'
                    ? {...s, status: 'cancelled'}
                    : s,
                ),
              }
            : r,
        ),
      }));
    }
  }, []);

  const deleteBrainRun = useCallback(
    (runId: string) => {
      if (activeBrainRunId === runId) {
        brainAbortControllerRef.current?.abort();
      }
      setWorkspace((prev) => ({
        ...prev,
        brainRuns: prev.brainRuns.filter((r) => r.id !== runId),
      }));
    },
    [activeBrainRunId],
  );

  /* ---------------- AUTONOMOUS MULTI-AGENT MISSION ENGINE ---------------- */

  const runMissionInternal = useCallback(
    async (
      seedRun: MissionExecutionRun,
      options: {
        enforceApprovalGates?: boolean;
        enableVerification?: boolean;
        enableAutoReplan?: boolean;
        maxCallsBudget?: number;
        maxTokensBudget?: number;
      },
    ): Promise<MissionExecutionRun> => {
      const controller = new AbortController();
      missionAbortControllersRef.current[seedRun.executionId] = controller;
      setIsMissionRunning(true);
      setActiveMissionId(seedRun.executionId);

      const upsertMission = (snapshot: MissionExecutionRun) => {
        setWorkspace((prev) => {
          const existing = prev.missions ?? [];
          const found = existing.some(
            (m) => m.executionId === snapshot.executionId,
          );
          const nextMissions = found
            ? existing.map((m) =>
                m.executionId === snapshot.executionId ? snapshot : m,
              )
            : [snapshot, ...existing];
          return {
            ...prev,
            missions: nextMissions.slice(0, 20),
          };
        });
      };

      upsertMission(seedRun);

      const stateSnap = workspaceRef.current;
      const registry = buildCapabilityRegistry(
        [...SPECIALIZED_AGENTS, ...stateSnap.customAgents],
        stateSnap.agentConfigs,
        agentStatuses,
      );
      const approvedMemories = stateSnap.memories.filter((m) => m.approved);
      const contextNoteBlock = buildContextNoteBlock(stateSnap);

      try {
        const finalRun = await executeAutonomousMission({
          initialRun: seedRun,
          registry,
          approvedUserMemories: approvedMemories,
          dispatchAgent: async (input) => {
            const agentDef = getAgentDef(input.agentId);
            const agentCfg =
              workspaceRef.current.agentConfigs[input.agentId];
            if (agentCfg && !agentCfg.enabled) {
              throw new Error(
                `${agentDef.name} is disabled in AI Agents settings.`,
              );
            }
            markAgentActive(input.agentId, true);
            try {
              const res = await novaAIAdapter.dispatchPrompt(
                {
                  prompt: input.compiledPrompt,
                  agentId: input.agentId,
                  agentMeta: {
                    name: agentDef.name,
                    specialty: agentDef.specialty,
                    responsibility: agentDef.responsibility,
                    outputContract: agentDef.outputContract,
                  },
                  systemDirective:
                    (agentCfg?.customDirective ?? agentDef.defaultDirective) +
                    contextNoteBlock,
                  thinkingLevel:
                    agentCfg?.thinkingLevel ??
                    workspaceRef.current.settings.defaultThinkingLevel,
                  responseStyle:
                    workspaceRef.current.settings.responseStyle,
                  historyContext: [],
                  executionId: input.executionId,
                  correlationId: input.correlationId,
                },
                undefined,
                input.signal,
              );
              return {
                output: res.output,
                modelUsed: res.modelUsed,
                latencyMs: res.latencyMs,
                tokensActual: res.tokensActual,
              };
            } finally {
              markAgentActive(input.agentId, false);
            }
          },
          consolidateResults: async (params) => {
            const managerDef = getAgentDef('manager');
            const managerCfg = workspaceRef.current.agentConfigs.manager;
            markAgentActive('manager', true);
            try {
              const res = await novaAIAdapter.dispatchPrompt(
                {
                  prompt: params.synthesisPrompt,
                  agentId: 'manager',
                  agentMeta: {
                    name: managerDef.name,
                    specialty: managerDef.specialty,
                    responsibility: managerDef.responsibility,
                    outputContract: managerDef.outputContract,
                  },
                  systemDirective:
                    (managerCfg?.customDirective ??
                      managerDef.defaultDirective) + contextNoteBlock,
                  thinkingLevel:
                    managerCfg?.thinkingLevel ??
                    workspaceRef.current.settings.defaultThinkingLevel,
                  responseStyle:
                    workspaceRef.current.settings.responseStyle,
                  historyContext: [],
                  executionId: params.executionId,
                },
                undefined,
                params.signal,
              );
              return {
                output: res.output,
                modelUsed: res.modelUsed,
                latencyMs: res.latencyMs,
                tokensActual: res.tokensActual,
              };
            } finally {
              markAgentActive('manager', false);
            }
          },
          verifyDeliverable: async (params) => {
            return novaAIAdapter.verifyMission(
              {
                objective: params.objective,
                consolidatedOutput: params.consolidatedOutput,
                subtaskSummaries: params.subtasks.map((s) => ({
                  stepNumber: s.stepNumber,
                  title: s.title,
                  agentId: s.agentId,
                  status: s.status,
                  outputExcerpt: (s.output ?? s.expectedOutput).slice(0, 1200),
                })),
                conflicts: params.conflicts,
              },
              params.signal,
            );
          },
          options: {
            enforceApprovalGates: options.enforceApprovalGates ?? true,
            enableVerification: options.enableVerification ?? true,
            enableAutoReplan: options.enableAutoReplan ?? true,
            maxCallsBudget:
              options.maxCallsBudget ?? seedRun.resourceUsage.maxCallsBudget,
            maxTokensBudget:
              options.maxTokensBudget ?? seedRun.resourceUsage.maxTokensBudget,
            retryBackoffBaseMs: 250,
            signal: controller.signal,
            onUpdate: (snapshot) => {
              upsertMission(snapshot);
            },
          },
        });

        upsertMission(finalRun);

        if (
          finalRun.status === 'completed' ||
          finalRun.status === 'partial' ||
          finalRun.status === 'failed' ||
          finalRun.status === 'cancelled'
        ) {
          const historyEntry: ProjectHistoryEntry = {
            id: makeId('proj'),
            brainRunId: finalRun.executionId,
            title:
              finalRun.objective.length > 72
                ? `${finalRun.objective.slice(0, 72)}…`
                : finalRun.objective,
            summary:
              finalRun.verificationReport?.summary ??
              finalRun.understanding ??
              finalRun.errorMessage ??
              'Autonomous multi-agent mission execution.',
            categories: finalRun.categories,
            agentsInvolved: Array.from(
              new Set(finalRun.subtasks.map((s) => s.agentId)),
            ),
            outcome:
              finalRun.status === 'partial' ? 'completed' : finalRun.status,
            createdAt: finalRun.completedAt ?? new Date().toISOString(),
          };
          setWorkspace((prev) => ({
            ...prev,
            projectHistory: [historyEntry, ...prev.projectHistory],
          }));
        }

        return finalRun;
      } finally {
        delete missionAbortControllersRef.current[seedRun.executionId];
        setIsMissionRunning(false);
        setActiveMissionId(null);
      }
    },
    [agentStatuses, buildContextNoteBlock, getAgentDef, markAgentActive],
  );

  const launchAutonomousMission = useCallback(
    async (input: {
      objective: string;
      concurrencyLimit?: number;
      enforceApprovalGates?: boolean;
      enableVerification?: boolean;
      enableAutoReplan?: boolean;
      maxCallsBudget?: number;
      maxTokensBudget?: number;
    }): Promise<MissionExecutionRun> => {
      const cleanObjective = input.objective.trim();
      if (!cleanObjective) {
        throw new Error('Please enter a mission objective.');
      }

      const executionId = makeId('msn');
      const correlationId = makeId('corr');
      const stateSnap = workspaceRef.current;
      const registry = buildCapabilityRegistry(
        [...SPECIALIZED_AGENTS, ...stateSnap.customAgents],
        stateSnap.agentConfigs,
        agentStatuses,
      );

      let brainPlan;
      try {
        brainPlan = await novaAIAdapter.planCentralBrain({
          objective: cleanObjective,
          approvedMemories: stateSnap.memories.filter((m) => m.approved),
          projectHistory: stateSnap.projectHistory.slice(0, 5),
          completedTaskTitles: stateSnap.tasks
            .filter((t) => t.status === 'completed')
            .slice(0, 6)
            .map((t) => t.title),
          pendingTaskTitles: stateSnap.tasks
            .filter((t) => t.status === 'pending')
            .slice(0, 6)
            .map((t) => t.title),
          customAgents: stateSnap.customAgents,
          disabledAgentIds: Object.entries(stateSnap.agentConfigs)
            .filter(([, cfg]) => !cfg.enabled)
            .map(([id]) => id),
        });
      } catch {
        brainPlan = undefined;
      }

      const plan = createMissionPlan({
        objective: cleanObjective,
        executionId,
        registry,
        brainPlan,
      });

      const maxCallsBudget = Math.max(4, Math.min(30, input.maxCallsBudget ?? 16));
      const maxTokensBudget = Math.max(
        4000,
        Math.min(120000, input.maxTokensBudget ?? 60000),
      );
      const concurrencyLimit = Math.max(
        1,
        Math.min(4, input.concurrencyLimit ?? 2),
      );

      const seedRun: MissionExecutionRun = {
        executionId,
        correlationId,
        objective: plan.objective,
        understanding: plan.understanding,
        categories: plan.categories,
        coordinationStrategy: plan.coordinationStrategy,
        planMode: plan.planMode,
        status: 'planned',
        concurrencyLimit,
        replanCount: 0,
        maxReplanAttempts: 1,
        subtasks: plan.subtasks,
        communications: [],
        workingMemory: [],
        conflicts: [],
        timeline: [],
        resourceUsage: {
          totalCalls: 0,
          successfulCalls: 0,
          failedCalls: 0,
          rateLimitHits: 0,
          totalLatencyMs: 0,
          estimatedTokens: 0,
          actualTokens: 0,
          freeModelsUsed: [],
          paidModelsBlocked: true,
          maxCallsBudget,
          maxTokensBudget,
          budgetExceeded: false,
        },
        startedAt: new Date().toISOString(),
      };

      return runMissionInternal(seedRun, {
        enforceApprovalGates: input.enforceApprovalGates ?? true,
        enableVerification: input.enableVerification ?? true,
        enableAutoReplan: input.enableAutoReplan ?? true,
        maxCallsBudget,
        maxTokensBudget,
      });
    },
    [agentStatuses, runMissionInternal],
  );

  const resumeApprovedMission = useCallback(
    async (executionId: string): Promise<MissionExecutionRun | null> => {
      const target = (workspaceRef.current.missions ?? []).find(
        (m) => m.executionId === executionId,
      );
      if (!target) return null;
      return runMissionInternal(target, {
        enforceApprovalGates: true,
        enableVerification: true,
        enableAutoReplan: true,
      });
    },
    [runMissionInternal],
  );

  const approveMissionSubtask = useCallback(
    async (executionId: string, subtaskId: string) => {
      const target = (workspaceRef.current.missions ?? []).find(
        (m) => m.executionId === executionId,
      );
      if (!target) return;
      const updatedSubtasks = approveSubtaskGate(target.subtasks, subtaskId);
      const updatedRun: MissionExecutionRun = {
        ...target,
        status: 'running',
        subtasks: updatedSubtasks,
        timeline: [
          ...target.timeline,
          {
            id: makeId('evt'),
            executionId,
            correlationId: target.correlationId,
            type: 'approval_resolved',
            subtaskId,
            message: 'User approved gated subtask execution.',
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setWorkspace((prev) => ({
        ...prev,
        missions: (prev.missions ?? []).map((m) =>
          m.executionId === executionId ? updatedRun : m,
        ),
      }));
      await runMissionInternal(updatedRun, {
        enforceApprovalGates: true,
        enableVerification: true,
        enableAutoReplan: true,
      });
    },
    [runMissionInternal],
  );

  const rejectMissionSubtask = useCallback(
    (executionId: string, subtaskId: string) => {
      setWorkspace((prev) => ({
        ...prev,
        missions: (prev.missions ?? []).map((m) => {
          if (m.executionId !== executionId) return m;
          const nextSubtasks = propagateBlockedDependencies(
            rejectSubtaskGate(m.subtasks, subtaskId),
          );
          return {
            ...m,
            status: 'cancelled',
            completedAt: new Date().toISOString(),
            errorMessage: 'Mission aborted after approval gate rejection.',
            subtasks: nextSubtasks,
            timeline: [
              ...m.timeline,
              {
                id: makeId('evt'),
                executionId,
                correlationId: m.correlationId,
                type: 'approval_resolved',
                subtaskId,
                message: 'User rejected sensitive action at approval gate.',
                timestamp: new Date().toISOString(),
              },
            ],
          };
        }),
      }));
    },
    [],
  );

  const cancelMission = useCallback((executionId: string) => {
    missionAbortControllersRef.current[executionId]?.abort();
    const now = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      missions: (prev.missions ?? []).map((m) =>
        m.executionId === executionId &&
        (m.status === 'running' ||
          m.status === 'verifying' ||
          m.status === 'replanning' ||
          m.status === 'awaiting_approval')
          ? {
              ...m,
              status: 'cancelled',
              completedAt: now,
              errorMessage: 'Mission cancelled by user.',
            }
          : m,
      ),
    }));
  }, []);

  const deleteMission = useCallback((executionId: string) => {
    missionAbortControllersRef.current[executionId]?.abort();
    setWorkspace((prev) => ({
      ...prev,
      missions: (prev.missions ?? []).filter(
        (m) => m.executionId !== executionId,
      ),
    }));
  }, []);

  /* ---------------- AUTOMATION CENTER (TEMPLATES & WORKFLOWS) ---------------- */

  const createTaskTemplate = useCallback(
    (input: {
      name: string;
      description: string;
      category: string;
      agentId: AgentId;
      autoRoute: boolean;
      priority: TaskPriority;
      instructions: string;
    }): TaskTemplate => {
      const now = new Date().toISOString();
      const tpl: TaskTemplate = {
        id: makeId('tpl'),
        name: input.name.trim(),
        description: input.description.trim(),
        category: input.category.trim() || 'Custom',
        agentId: input.agentId,
        autoRoute: input.autoRoute,
        priority: input.priority,
        instructions: input.instructions.trim(),
        isBuiltin: false,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        taskTemplates: [tpl, ...prev.taskTemplates],
      }));
      return tpl;
    },
    [],
  );

  const updateTaskTemplate = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          TaskTemplate,
          | 'name'
          | 'description'
          | 'category'
          | 'agentId'
          | 'autoRoute'
          | 'priority'
          | 'instructions'
        >
      >,
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        taskTemplates: prev.taskTemplates.map((t) =>
          t.id === id
            ? {...t, ...patch, updatedAt: new Date().toISOString()}
            : t,
        ),
      }));
    },
    [],
  );

  const deleteTaskTemplate = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      taskTemplates: prev.taskTemplates.filter((t) => t.id !== id),
    }));
  }, []);

  const runTaskTemplate = useCallback(
    async (
      templateId: string,
      extraContext?: string,
      runImmediately = true,
    ): Promise<NovaTask> => {
      const tpl = workspaceRef.current.taskTemplates.find(
        (t) => t.id === templateId,
      );
      if (!tpl) {
        throw new Error('Template not found.');
      }

      const trimmedExtra = extraContext?.trim() ?? '';
      const compiledInstructions = trimmedExtra
        ? `${tpl.instructions}\n\nTarget Context:\n${trimmedExtra}`
        : tpl.instructions;

      const {task} = await submitTaskViaManager({
        prompt: compiledInstructions,
        title: trimmedExtra
          ? `${tpl.name}: ${trimmedExtra.slice(0, 42)}`
          : tpl.name,
        agentId: tpl.autoRoute ? undefined : tpl.agentId,
        autoRoute: tpl.autoRoute,
        priority: tpl.priority,
        routedBy: 'automation',
        runImmediately,
      });

      return task;
    },
    [submitTaskViaManager],
  );

  const createWorkflow = useCallback(
    (input: {
      name: string;
      description: string;
      category: string;
      steps: Array<{
        title: string;
        agentId: AgentId;
        instructions: string;
      }>;
    }): AutomationWorkflow => {
      const now = new Date().toISOString();
      const workflow: AutomationWorkflow = {
        id: makeId('wf'),
        name: input.name.trim(),
        description: input.description.trim(),
        category: input.category.trim() || 'Custom Workflow',
        steps: input.steps.map((s, idx) => ({
          id: makeId('wfstep'),
          stepNumber: idx + 1,
          title: s.title.trim(),
          agentId: s.agentId,
          instructions: s.instructions.trim(),
        })),
        isBuiltin: false,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        workflows: [workflow, ...prev.workflows],
      }));
      return workflow;
    },
    [],
  );

  const updateWorkflow = useCallback(
    (
      id: string,
      patch: {
        name?: string;
        description?: string;
        category?: string;
        steps?: WorkflowStepSpec[];
      },
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        workflows: prev.workflows.map((w) =>
          w.id === id
            ? {...w, ...patch, updatedAt: new Date().toISOString()}
            : w,
        ),
      }));
    },
    [],
  );

  const deleteWorkflow = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      workflows: prev.workflows.filter((w) => w.id !== id),
    }));
  }, []);

  const appendWorkflowLog = useCallback(
    (
      runId: string,
      level: 'info' | 'success' | 'warning' | 'error',
      message: string,
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        workflowRuns: prev.workflowRuns.map((r) =>
          r.id === runId
            ? {
                ...r,
                logs: [
                  ...r.logs,
                  {
                    id: makeId('wflog'),
                    timestamp: new Date().toISOString(),
                    level,
                    message,
                  },
                ],
              }
            : r,
        ),
      }));
    },
    [],
  );

  const executeWorkflow = useCallback(
    async (
      workflowId: string,
      inputContext: string,
      resumeRunId?: string,
    ): Promise<WorkflowRunRecord | null> => {
      if (isWorkflowRunning) return null;
      const workflow = workspaceRef.current.workflows.find(
        (w) => w.id === workflowId,
      );
      if (!workflow || workflow.steps.length === 0) return null;

      const cleanContext =
        inputContext.trim() || 'General NOVA workspace deliverable';
      const existingResumeRun = resumeRunId
        ? workspaceRef.current.workflowRuns.find((r) => r.id === resumeRunId)
        : undefined;

      const runId = existingResumeRun?.id ?? makeId('wfrun');
      const startIso = new Date().toISOString();
      const startMs = Date.now();
      const controller = new AbortController();
      workflowAbortControllerRef.current = controller;

      setIsWorkflowRunning(true);
      setActiveWorkflowRunId(runId);

      const initialRun: WorkflowRunRecord = existingResumeRun
        ? {
            ...existingResumeRun,
            status: 'running',
            errorMessage: undefined,
            completedAt: undefined,
            steps: existingResumeRun.steps.map((s) =>
              s.status === 'completed'
                ? s
                : {...s, status: 'pending', errorMessage: undefined},
            ),
            logs: [
              ...existingResumeRun.logs,
              {
                id: makeId('wflog'),
                timestamp: startIso,
                level: 'info',
                message: 'Resumed workflow execution from incomplete step.',
              },
            ],
          }
        : {
            id: runId,
            workflowId: workflow.id,
            workflowName: workflow.name,
            inputContext: cleanContext,
            status: 'running',
            steps: workflow.steps.map((s) => ({
              stepId: s.id,
              stepNumber: s.stepNumber,
              title: s.title,
              agentId: s.agentId,
              status: 'pending',
            })),
            logs: [
              {
                id: makeId('wflog'),
                timestamp: startIso,
                level: 'info',
                message: `Started "${workflow.name}" with ${workflow.steps.length} step(s).`,
              },
            ],
            startedAt: startIso,
          };

      setWorkspace((prev) => ({
        ...prev,
        workflowRuns: existingResumeRun
          ? prev.workflowRuns.map((r) => (r.id === runId ? initialRun : r))
          : [initialRun, ...prev.workflowRuns],
      }));

      const contextNoteBlock = buildContextNoteBlock(workspaceRef.current);
      const completedOutputs: Array<{
        stepNumber: number;
        title: string;
        agentName: string;
        output: string;
      }> = [];
      const agentsInvolved = new Set<AgentId>();
      let aborted = false;
      let failed = false;
      let failureMessage = '';

      for (let i = 0; i < initialRun.steps.length; i += 1) {
        if (controller.signal.aborted) {
          aborted = true;
          break;
        }

        const stepRun = initialRun.steps[i];
        const stepSpec =
          workflow.steps.find((s) => s.id === stepRun.stepId) ??
          workflow.steps[i];
        const agent = getAgentDef(stepRun.agentId);
        agentsInvolved.add(stepRun.agentId);

        if (existingResumeRun && stepRun.status === 'completed' && stepRun.output) {
          completedOutputs.push({
            stepNumber: stepRun.stepNumber,
            title: stepRun.title,
            agentName: agent.name,
            output: stepRun.output,
          });
          continue;
        }

        const resolvedInstructions = stepSpec.instructions.replaceAll(
          '{{input}}',
          cleanContext,
        );
        const priorContext =
          completedOutputs.length > 0
            ? `\n\nOutputs from preceding workflow steps:\n${completedOutputs
                .map(
                  (o) =>
                    `[Step ${o.stepNumber} — ${o.agentName} (${o.title})]:\n${o.output}`,
                )
                .join('\n\n')}`
            : '';

        const linkedTask = createTask({
          title: `${workflow.name} · Step ${stepRun.stepNumber}: ${stepRun.title}`,
          instructions: resolvedInstructions,
          agentId: stepRun.agentId,
          priority: 'high',
          routedBy: 'automation',
          workflowRunId: runId,
          stepNumber: stepRun.stepNumber,
          classificationCategory: workflow.category,
          routingRationale: `Automated workflow "${workflow.name}"`,
        });

        const stepStartIso = new Date().toISOString();
        const stepStartMs = Date.now();
        setRunningTaskIds((prev) => [...prev, linkedTask.id]);
        markAgentActive(stepRun.agentId, true);

        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === linkedTask.id
              ? {...t, status: 'running', updatedAt: stepStartIso}
              : t,
          ),
          workflowRuns: prev.workflowRuns.map((r) =>
            r.id === runId
              ? {
                  ...r,
                  steps: r.steps.map((s) =>
                    s.stepId === stepRun.stepId
                      ? {...s, status: 'running', linkedTaskId: linkedTask.id}
                      : s,
                  ),
                }
              : r,
          ),
        }));

        appendWorkflowLog(
          runId,
          'info',
          `Dispatching Step ${stepRun.stepNumber} (${stepRun.title}) to ${agent.name}.`,
        );

        const stateSnap = workspaceRef.current;
        const agentCfg = stateSnap.agentConfigs[stepRun.agentId];
        if (agentCfg && !agentCfg.enabled) {
          const pausedErr = `${agent.name} is paused in AI Agents. Re-enable it to run this workflow step.`;
          failed = true;
          failureMessage = pausedErr;

          const errRec: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: stepRun.agentId,
            routedBy: 'automation',
            routingRationale: linkedTask.routingRationale,
            prompt: resolvedInstructions,
            output: '',
            status: 'failed',
            modelUsed: serverHealthRef.current?.model ?? 'gemini-helium',
            latencyMs: 0,
            startedAt: stepStartIso,
            completedAt: new Date().toISOString(),
            errorMessage: pausedErr,
            executionMode: 'on-demand-server',
          };

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {...t, status: 'failed', executionCount: 1}
                : t,
            ),
            executions: [errRec, ...prev.executions],
            workflowRuns: prev.workflowRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.stepId === stepRun.stepId
                        ? {...s, status: 'failed', errorMessage: pausedErr}
                        : s,
                    ),
                  }
                : r,
            ),
          }));

          appendWorkflowLog(runId, 'error', pausedErr);
          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(stepRun.agentId, false);
          break;
        }

        try {
          const res = await novaAIAdapter.dispatchPrompt(
            {
              prompt: `Workflow: ${workflow.name}\nInput Context: ${cleanContext}\n\nStep ${stepRun.stepNumber} (${stepRun.title}):\n${resolvedInstructions}${priorContext}`,
              agentId: stepRun.agentId,
              agentMeta: {
                name: agent.name,
                specialty: agent.specialty,
                responsibility: agent.responsibility,
                outputContract: agent.outputContract,
              },
              systemDirective:
                (agentCfg?.customDirective ?? agent.defaultDirective) +
                contextNoteBlock,
              thinkingLevel:
                agentCfg?.thinkingLevel ?? stateSnap.settings.defaultThinkingLevel,
              responseStyle: stateSnap.settings.responseStyle,
              historyContext: [],
            },
            (accumulated) => {
              setWorkspace((prev) => ({
                ...prev,
                workflowRuns: prev.workflowRuns.map((r) =>
                  r.id === runId
                    ? {
                        ...r,
                        steps: r.steps.map((s) =>
                          s.stepId === stepRun.stepId
                            ? {...s, output: accumulated}
                            : s,
                        ),
                      }
                    : r,
                ),
              }));
            },
            controller.signal,
          );

          const finishedIso = new Date().toISOString();
          const latencyMs = res.latencyMs || Date.now() - stepStartMs;

          const execRecord: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: stepRun.agentId,
            routedBy: 'automation',
            routingRationale: linkedTask.routingRationale,
            prompt: resolvedInstructions,
            output: res.output,
            status: 'completed',
            modelUsed: res.modelUsed,
            latencyMs,
            startedAt: stepStartIso,
            completedAt: finishedIso,
            executionMode: 'on-demand-server',
          };

          completedOutputs.push({
            stepNumber: stepRun.stepNumber,
            title: stepRun.title,
            agentName: agent.name,
            output: res.output,
          });

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {
                    ...t,
                    status: 'completed',
                    updatedAt: finishedIso,
                    lastRunAt: finishedIso,
                    executionCount: 1,
                  }
                : t,
            ),
            executions: [execRecord, ...prev.executions],
            workflowRuns: prev.workflowRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.stepId === stepRun.stepId
                        ? {
                            ...s,
                            status: 'completed',
                            output: res.output,
                            latencyMs,
                          }
                        : s,
                    ),
                  }
                : r,
            ),
          }));

          appendWorkflowLog(
            runId,
            'success',
            `Step ${stepRun.stepNumber} completed by ${agent.name} (${latencyMs} ms).`,
          );
        } catch (err) {
          const isAbort = isAbortError(err, controller.signal);
          const finishedIso = new Date().toISOString();
          const msg = isAbort
            ? 'Workflow cancelled by user.'
            : err instanceof Error
              ? err.message
              : 'Workflow step failed.';

          if (isAbort) {
            aborted = true;
          } else {
            failed = true;
            failureMessage = msg;
          }

          const execRecord: ExecutionRecord = {
            id: makeId('exec'),
            taskId: linkedTask.id,
            taskTitle: linkedTask.title,
            agentId: stepRun.agentId,
            routedBy: 'automation',
            routingRationale: linkedTask.routingRationale,
            prompt: resolvedInstructions,
            output: '',
            status: isAbort ? 'cancelled' : 'failed',
            modelUsed: serverHealthRef.current?.model ?? 'gemini-helium',
            latencyMs: Date.now() - stepStartMs,
            startedAt: stepStartIso,
            completedAt: finishedIso,
            errorMessage: msg,
            executionMode: 'on-demand-server',
          };

          setWorkspace((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === linkedTask.id
                ? {
                    ...t,
                    status: isAbort ? 'cancelled' : 'failed',
                    updatedAt: finishedIso,
                    lastRunAt: finishedIso,
                    executionCount: 1,
                  }
                : t,
            ),
            executions: [execRecord, ...prev.executions],
            workflowRuns: prev.workflowRuns.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.stepId === stepRun.stepId
                        ? {
                            ...s,
                            status: isAbort ? 'cancelled' : 'failed',
                            errorMessage: msg,
                          }
                        : s,
                    ),
                  }
                : r,
            ),
          }));

          appendWorkflowLog(runId, isAbort ? 'warning' : 'error', msg);
          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(stepRun.agentId, false);
          break;
        } finally {
          setRunningTaskIds((prev) => prev.filter((id) => id !== linkedTask.id));
          markAgentActive(stepRun.agentId, false);
        }
      }

      const finalStatus: WorkflowRunRecord['status'] = aborted
        ? 'cancelled'
        : failed
          ? 'failed'
          : 'completed';
      const completedAt = new Date().toISOString();
      const totalLatencyMs = Date.now() - startMs;

      appendWorkflowLog(
        runId,
        finalStatus === 'completed'
          ? 'success'
          : finalStatus === 'cancelled'
            ? 'warning'
            : 'error',
        `Workflow finished with status: ${finalStatus}.`,
      );

      const historyEntry: ProjectHistoryEntry = {
        id: makeId('proj'),
        workflowRunId: runId,
        title: `Workflow: ${workflow.name}`,
        summary:
          finalStatus === 'completed'
            ? `Executed ${completedOutputs.length} workflow steps for "${cleanContext.slice(0, 72)}".`
            : failureMessage || 'Workflow cancelled by user.',
        categories: [workflow.category],
        agentsInvolved: Array.from(agentsInvolved),
        outcome: finalStatus,
        createdAt: completedAt,
      };

      setWorkspace((prev) => ({
        ...prev,
        workflowRuns: prev.workflowRuns.map((r) =>
          r.id === runId
            ? {
                ...r,
                status: finalStatus,
                completedAt,
                totalLatencyMs,
                errorMessage:
                  finalStatus !== 'completed'
                    ? failureMessage || 'Cancelled by user.'
                    : undefined,
                steps: r.steps.map((s) =>
                  s.status === 'pending' && aborted
                    ? {...s, status: 'cancelled'}
                    : s,
                ),
              }
            : r,
        ),
        projectHistory: [historyEntry, ...prev.projectHistory],
      }));

      workflowAbortControllerRef.current = null;
      setIsWorkflowRunning(false);
      setActiveWorkflowRunId(null);

      return (
        workspaceRef.current.workflowRuns.find((r) => r.id === runId) ?? null
      );
    },
    [
      isWorkflowRunning,
      buildContextNoteBlock,
      getAgentDef,
      createTask,
      markAgentActive,
      appendWorkflowLog,
    ],
  );

  const cancelWorkflowRun = useCallback((runId?: string) => {
    workflowAbortControllerRef.current?.abort();
    if (runId) {
      const now = new Date().toISOString();
      setWorkspace((prev) => ({
        ...prev,
        workflowRuns: prev.workflowRuns.map((r) =>
          r.id === runId && r.status === 'running'
            ? {
                ...r,
                status: 'cancelled',
                completedAt: now,
                errorMessage: 'Cancelled by user.',
              }
            : r,
        ),
      }));
    }
  }, []);

  const deleteWorkflowRun = useCallback(
    (runId: string) => {
      if (activeWorkflowRunId === runId) {
        workflowAbortControllerRef.current?.abort();
      }
      setWorkspace((prev) => ({
        ...prev,
        workflowRuns: prev.workflowRuns.filter((r) => r.id !== runId),
      }));
    },
    [activeWorkflowRunId],
  );

  const clearExecutionHistory = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      executions: [],
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserProfileSettings>) => {
    setWorkspace((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const exportWorkspaceJson = useCallback(() => {
    return workspaceRepository.exportSnapshot(workspaceRef.current);
  }, []);

  const resetWorkspace = useCallback(() => {
    brainAbortControllerRef.current?.abort();
    workflowAbortControllerRef.current?.abort();
    Object.values(missionAbortControllersRef.current).forEach((c) => c.abort());
    missionAbortControllersRef.current = {};
    Object.values(taskAbortControllersRef.current).forEach((c) => c.abort());
    taskAbortControllersRef.current = {};
    const fresh = workspaceRepository.clearWorkspace();
    setWorkspace(fresh);
    setTemporaryNotes([]);
    setLastRoutingDecision(null);
    setClearedErrorTimestamps({});
    setIsBrainRunning(false);
    setActiveBrainRunId(null);
    setIsWorkflowRunning(false);
    setActiveWorkflowRunId(null);
    setIsMissionRunning(false);
    setActiveMissionId(null);
  }, []);

  const value: NovaContextValue = {
    hydrated,
    activeNav,
    setActiveNav,
    workspace,
    serverHealth,
    healthLoading,
    refreshHealth,
    allAgents,
    getAgentDef,
    createCustomAgent,
    updateAgentProfile,
    deleteCustomAgent,
    agentStatuses,
    activeAgentIds,
    isRouting,
    lastRoutingDecision,
    clearAgentError,
    classifyTaskViaManager,
    isBrainPlanning,
    isBrainRunning,
    activeBrainRunId,
    planWithCentralBrain,
    executeBrainRun,
    reassignBrainStepAgent,
    cancelBrainRun,
    deleteBrainRun,
    missions: workspace.missions ?? [],
    activeMissionId,
    isMissionRunning,
    launchAutonomousMission,
    resumeApprovedMission,
    approveMissionSubtask,
    rejectMissionSubtask,
    cancelMission,
    deleteMission,
    temporaryNotes,
    addTemporaryNote,
    deleteTemporaryNote,
    clearTemporaryNotes,
    promoteTemporaryNoteToMemory,
    addMemory,
    updateMemory,
    deleteMemory,
    deleteProjectHistoryEntry,
    clearProjectHistory,
    isWorkflowRunning,
    activeWorkflowRunId,
    createTaskTemplate,
    updateTaskTemplate,
    deleteTaskTemplate,
    runTaskTemplate,
    createWorkflow,
    updateWorkflow,
    deleteWorkflow,
    executeWorkflow,
    cancelWorkflowRun,
    deleteWorkflowRun,
    createKnowledgeNote,
    updateKnowledgeNote,
    deleteKnowledgeNote,
    addKnowledgeFile,
    deleteKnowledgeFile,
    activeThread,
    isStreaming,
    selectThread,
    startNewThread,
    setThreadAgent,
    deleteThread,
    togglePinThread,
    renameThread,
    sendChatMessage,
    stopStreaming,
    updateAgentConfig,
    resetAgentConfigs,
    openChatWithAgent,
    openBrainWithObjective,
    createTask,
    submitTaskViaManager,
    deleteTask,
    cancelTask,
    toggleTaskManualComplete,
    executeTask,
    runningTaskIds,
    clearExecutionHistory,
    updateSettings,
    exportWorkspaceJson,
    resetWorkspace,
  };

  return (
    <NovaWorkspaceContext.Provider value={value}>
      {children}
    </NovaWorkspaceContext.Provider>
  );
}

export function useNovaWorkspace(): NovaContextValue {
  const ctx = useContext(NovaWorkspaceContext);
  if (!ctx) {
    throw new Error('useNovaWorkspace must be used inside NovaWorkspaceProvider');
  }
  return ctx;
}
