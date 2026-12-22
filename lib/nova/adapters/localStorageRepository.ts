import {
  DEFAULT_USER_SETTINGS,
  NOVA_VERSION,
  createDefaultAgentConfigs,
  createInitialKnowledgeNotes,
  createInitialTaskTemplates,
  createInitialTasks,
  createInitialWorkflows,
} from '../agents';
import {DEFAULT_NOVA_THEME, isValidNovaTheme} from '../themes';
import type {MemoryEntry, NovaWorkspaceState} from '../types';
import type {IStorageRepository} from './interfaces';

const STORAGE_KEY = 'nova_ai_workspace_v0_1_0';

export function createInitialMemories(): MemoryEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'mem_free_tier_policy',
      title: 'Free-tier only model preference',
      content:
        'Use free-tier Gemini resources and local persistence without paid external APIs unless explicitly requested.',
      category: 'preference',
      source: 'user',
      approved: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'mem_android_ergonomics',
      title: 'Android mobile-first ergonomics',
      content:
        'Prioritize responsive mobile layouts with thumb-reachable controls and high-contrast dark mode legibility.',
      category: 'constraint',
      source: 'user',
      approved: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'mem_nova_architecture',
      title: 'NOVA modular repository architecture',
      content:
        'Keep UI state behind IStorageRepository and server AI calls behind Next.js API routes so secrets never reach browser bundles.',
      category: 'project_context',
      source: 'user',
      approved: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createInitialWorkspaceState(): NovaWorkspaceState {
  return {
    version: NOVA_VERSION,
    conversations: [],
    activeConversationId: null,
    tasks: createInitialTasks(),
    executions: [],
    brainRuns: [],
    missions: [],
    memories: createInitialMemories(),
    projectHistory: [],
    customAgents: [],
    taskTemplates: createInitialTaskTemplates(),
    workflows: createInitialWorkflows(),
    workflowRuns: [],
    knowledgeNotes: createInitialKnowledgeNotes(),
    knowledgeFiles: [],
    agentConfigs: createDefaultAgentConfigs(),
    settings: DEFAULT_USER_SETTINGS,
  };
}

export class LocalStorageRepository implements IStorageRepository {
  loadWorkspace(): NovaWorkspaceState {
    const fallback = createInitialWorkspaceState();
    if (typeof window === 'undefined') {
      return fallback;
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return fallback;
      }

      const parsed = JSON.parse(raw) as Partial<NovaWorkspaceState>;
      const customAgents = Array.isArray(parsed.customAgents)
        ? parsed.customAgents
        : fallback.customAgents;

      const hydratedConfigs = {
        ...fallback.agentConfigs,
        ...(parsed.agentConfigs ?? {}),
      };

      // Ensure every custom agent also has a config entry
      for (const ca of customAgents) {
        if (!hydratedConfigs[ca.id]) {
          hydratedConfigs[ca.id] = {
            id: ca.id,
            enabled: true,
            thinkingLevel: ca.defaultThinkingLevel ?? 'medium',
            customDirective: ca.defaultDirective,
          };
        }
      }

      const rawSettings: Partial<NovaWorkspaceState['settings']> =
        parsed.settings ?? {};
      const migratedDisplayName =
        !rawSettings.displayName ||
        rawSettings.displayName === 'Aryan' ||
        rawSettings.displayName === 'Aryan Jan BaLoch' ||
        rawSettings.displayName === 'Aryan Jan Baloch'
          ? fallback.settings.displayName
          : rawSettings.displayName;
      const migratedContactEmail =
        rawSettings.contactEmail?.trim() || fallback.settings.contactEmail;
      const migratedRoleTitle =
        !rawSettings.roleTitle ||
        rawSettings.roleTitle === 'System Owner & Architect'
          ? fallback.settings.roleTitle
          : rawSettings.roleTitle;
      const migratedWorkspaceLabel =
        !rawSettings.workspaceLabel ||
        rawSettings.workspaceLabel === 'NOVA Personal OS'
          ? fallback.settings.workspaceLabel
          : rawSettings.workspaceLabel;

      const mergeById = <T extends {id: string}>(
        existing: T[] | undefined,
        builtins: T[],
      ): T[] => {
        if (!Array.isArray(existing)) return builtins;
        const existingIds = new Set(existing.map((item) => item.id));
        const missingBuiltins = builtins.filter(
          (item) => !existingIds.has(item.id),
        );
        return missingBuiltins.length > 0
          ? [...existing, ...missingBuiltins]
          : existing;
      };

      return {
        version: NOVA_VERSION,
        conversations: Array.isArray(parsed.conversations)
          ? parsed.conversations
          : fallback.conversations,
        activeConversationId:
          typeof parsed.activeConversationId === 'string'
            ? parsed.activeConversationId
            : null,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
        executions: Array.isArray(parsed.executions)
          ? parsed.executions
          : fallback.executions,
        brainRuns: Array.isArray(parsed.brainRuns)
          ? parsed.brainRuns
          : fallback.brainRuns,
        missions: Array.isArray(parsed.missions)
          ? parsed.missions
          : fallback.missions,
        memories: Array.isArray(parsed.memories)
          ? parsed.memories
          : fallback.memories,
        projectHistory: Array.isArray(parsed.projectHistory)
          ? parsed.projectHistory
          : fallback.projectHistory,
        customAgents,
        taskTemplates: mergeById(
          parsed.taskTemplates,
          fallback.taskTemplates,
        ),
        workflows: mergeById(parsed.workflows, fallback.workflows),
        workflowRuns: Array.isArray(parsed.workflowRuns)
          ? parsed.workflowRuns
          : fallback.workflowRuns,
        knowledgeNotes: Array.isArray(parsed.knowledgeNotes)
          ? parsed.knowledgeNotes
          : fallback.knowledgeNotes,
        knowledgeFiles: Array.isArray(parsed.knowledgeFiles)
          ? parsed.knowledgeFiles
          : fallback.knowledgeFiles,
        agentConfigs: hydratedConfigs,
        settings: {
          ...fallback.settings,
          ...rawSettings,
          displayName: migratedDisplayName,
          contactEmail: migratedContactEmail,
          roleTitle: migratedRoleTitle,
          workspaceLabel: migratedWorkspaceLabel,
          theme: isValidNovaTheme(rawSettings.theme)
            ? rawSettings.theme
            : DEFAULT_NOVA_THEME,
        },
      };
    } catch {
      return fallback;
    }
  }

  saveWorkspace(state: NovaWorkspaceState): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clearWorkspace(): NovaWorkspaceState {
    const fresh = createInitialWorkspaceState();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    return fresh;
  }

  exportSnapshot(state: NovaWorkspaceState): string {
    return JSON.stringify(state, null, 2);
  }
}

export const workspaceRepository: IStorageRepository = new LocalStorageRepository();
