import {NextRequest, NextResponse} from 'next/server';
import {BrainApiRequestSchema} from '@/lib/nova/engine/schemas';
import {
  AGENT_MODULES,
  AGENT_MODULE_MAP,
  decomposeObjectiveDeterministically,
} from '@/lib/nova/modules/registry';
import type {
  AgentDefinition,
  AgentId,
  BrainPlanResponse,
  BuiltinAgentId,
  MemoryCategory,
  MemoryEntry,
  ProjectHistoryEntry,
} from '@/lib/nova/types';
import {
  NovaModelExhaustedError,
  executeWithFreeModelFallback,
  getServerGeminiClient,
  isAuthOrKeyError,
  isGeminiKeyConfigured,
  isModelNotFoundError,
  isRateLimitError,
  isUnavailableOrOverloadedError,
  sanitizeServerError,
} from '@/lib/server/gemini';

interface BrainPlanRequestBody {
  objective?: string;
  approvedMemories?: MemoryEntry[];
  projectHistory?: ProjectHistoryEntry[];
  completedTaskTitles?: string[];
  pendingTaskTitles?: string[];
  customAgents?: AgentDefinition[];
  disabledAgentIds?: string[];
}

const VALID_MEMORY_CATEGORIES: MemoryCategory[] = [
  'preference',
  'project_context',
  'decision',
  'constraint',
];
const MAX_OBJECTIVE_CHARS = 8000;

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({error: 'Malformed JSON request body.'}, {status: 400});
  }

  const zodCheck = BrainApiRequestSchema.safeParse(raw);
  if (!zodCheck.success) {
    return NextResponse.json(
      {
        error:
          zodCheck.error.issues[0]?.message ??
          'Invalid Central Brain request payload.',
      },
      {status: 400},
    );
  }
  const body = raw as BrainPlanRequestBody;

  let objective = '';
  let customAgents: AgentDefinition[] = [];
  let disabledIds: string[] = [];

  try {
    objective = zodCheck.data.objective;

    disabledIds = Array.isArray(body.disabledAgentIds)
      ? body.disabledAgentIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 40)
      : [];

    customAgents = Array.isArray(body.customAgents)
      ? body.customAgents
          .filter(
            (a): a is AgentDefinition =>
              Boolean(
                a &&
                  typeof a.id === 'string' &&
                  typeof a.name === 'string' &&
                  typeof a.responsibility === 'string',
              ),
          )
          .slice(0, 20)
      : [];

    if (!isGeminiKeyConfigured()) {
      const localPlan = decomposeObjectiveDeterministically(
        objective,
        false,
        customAgents,
        disabledIds,
      );
      return NextResponse.json(localPlan);
    }

    const activeBuiltins = AGENT_MODULES.filter(
      (a) => a.id === 'manager' || !disabledIds.includes(a.id),
    );
    const activeCustoms = customAgents.filter((a) => !disabledIds.includes(a.id));
    const availableAgents: AgentDefinition[] = [...activeBuiltins, ...activeCustoms];
    const validAgentIds = availableAgents.map((a) => a.id);

    const approvedMemories = Array.isArray(body.approvedMemories)
      ? body.approvedMemories
          .filter(
            (m) =>
              m &&
              m.approved &&
              typeof m.title === 'string' &&
              typeof m.content === 'string',
          )
          .slice(0, 12)
      : [];
    const projectHistory = Array.isArray(body.projectHistory)
      ? body.projectHistory
          .filter((h) => h && typeof h.title === 'string' && typeof h.summary === 'string')
          .slice(0, 6)
      : [];
    const completedTaskTitles = Array.isArray(body.completedTaskTitles)
      ? body.completedTaskTitles
          .filter((t): t is string => typeof t === 'string')
          .slice(0, 8)
      : [];
    const pendingTaskTitles = Array.isArray(body.pendingTaskTitles)
      ? body.pendingTaskTitles
          .filter((t): t is string => typeof t === 'string')
          .slice(0, 8)
      : [];

    const agentRoster = availableAgents
      .map(
        (a) =>
          `- "${a.id}" (${a.name}): ${a.responsibility.slice(0, 220)} Output: ${a.outputContract.slice(0, 180)}`,
      )
      .join('\n');

    const memoryContextLines: string[] = [];
    if (approvedMemories.length > 0) {
      memoryContextLines.push(
        'Approved User & Project Memories:\n' +
          approvedMemories
            .map(
              (m) =>
                `- [${m.category}] ${m.title.slice(0, 120)}: ${m.content.slice(0, 400)}`,
            )
            .join('\n'),
      );
    }
    if (projectHistory.length > 0) {
      memoryContextLines.push(
        'Recent Project History:\n' +
          projectHistory
            .map(
              (h) =>
                `- ${h.title.slice(0, 120)} (${h.outcome}): ${h.summary.slice(0, 280)}`,
            )
            .join('\n'),
      );
    }
    if (completedTaskTitles.length > 0 || pendingTaskTitles.length > 0) {
      memoryContextLines.push(
        `Task Memory Snapshot:\n- Completed: ${completedTaskTitles.join('; ') || 'None'}\n- Pending: ${pendingTaskTitles.join('; ') || 'None'}`,
      );
    }

    const ai = getServerGeminiClient();

    const fallbackResult = await executeWithFreeModelFallback(
      'brain',
      async (model) => {
        const interaction = await ai.interactions.create({
          model,
          input: `Objective:\n"""\n${objective}\n"""\n\n${memoryContextLines.join('\n\n')}`,
          system_instruction: `You are NOVA Central Brain, the orchestration planner for Aryan's Personal AI OS.
Analyze the user's objective, honor any approved preferences/memories, identify the task categories, break the objective into 2 to 5 concrete sequential steps (or 1 focused step if very simple), and assign the optimal enabled specialized agent from this roster:
${agentRoster}

Rules:
- Select the exact enabled specialist best suited for each step.
- Coordinate multiple distinct agents whenever the task spans multiple domains (e.g., Research -> Developer -> Security -> Knowledge).
- Set "dependsOn" to an array of stepNumber integers when a step depends on earlier steps, or [] if it can run in parallel immediately.
- Optionally propose up to 2 "suggestedMemories" ONLY if the objective states a durable user preference, architectural decision, or project constraint worth saving for approval.`,
          generation_config: {thinking_level: 'low'},
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                understanding: {
                  type: 'string',
                  description: 'Concise 1-2 sentence synthesis of what the user wants achieved.',
                },
                categories: {
                  type: 'array',
                  items: {type: 'string'},
                  description: 'Identified task domain categories.',
                },
                coordinationStrategy: {
                  type: 'string',
                  description: 'How the Manager Agent coordinates handoffs between the selected agents.',
                },
                steps: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      stepNumber: {type: 'integer'},
                      title: {type: 'string'},
                      instructions: {type: 'string'},
                      agentId: {type: 'string', enum: validAgentIds},
                      category: {type: 'string'},
                      dependsOnStep: {type: 'integer'},
                      dependsOn: {
                        type: 'array',
                        items: {type: 'integer'},
                      },
                    },
                    required: [
                      'stepNumber',
                      'title',
                      'instructions',
                      'agentId',
                      'category',
                    ],
                  },
                },
                suggestedMemories: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: {type: 'string'},
                      content: {type: 'string'},
                      category: {type: 'string', enum: VALID_MEMORY_CATEGORIES},
                    },
                    required: ['title', 'content', 'category'],
                  },
                },
              },
              required: [
                'understanding',
                'categories',
                'coordinationStrategy',
                'steps',
              ],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          throw new Error(`NOVA Central Brain (${model}) returned an empty planning response.`);
        }
        return rawJson;
      },
      {timeoutMs: 16000, maxRetriesPerModel: 2},
    );

    const parsed = JSON.parse(fallbackResult.value) as Partial<BrainPlanResponse>;
    const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];

    const normalizedSteps: BrainPlanResponse['steps'] =
      rawSteps.length > 0
        ? rawSteps.slice(0, 6).map((s, idx) => {
            const safeAgent: AgentId =
              s.agentId && validAgentIds.includes(s.agentId)
                ? s.agentId
                : 'manager';
            const builtinMod =
              safeAgent in AGENT_MODULE_MAP
                ? AGENT_MODULE_MAP[safeAgent as BuiltinAgentId]
                : undefined;
            const customMod = availableAgents.find((a) => a.id === safeAgent);
            const stepShortName =
              builtinMod?.shortName ??
              customMod?.shortName ??
              AGENT_MODULE_MAP.manager.shortName;
            const categoryFallback =
              builtinMod?.classificationCategory ??
              customMod?.specialty ??
              AGENT_MODULE_MAP.manager.classificationCategory;

            const stepNum = idx + 1;
            const maybeDependsOn = (s as {dependsOn?: unknown}).dependsOn;
            const rawDeps = Array.isArray(maybeDependsOn)
              ? maybeDependsOn.filter(
                  (d): d is number =>
                    typeof d === 'number' &&
                    Number.isInteger(d) &&
                    d >= 1 &&
                    d < stepNum,
                )
              : typeof s.dependsOnStep === 'number' &&
                  s.dependsOnStep >= 1 &&
                  s.dependsOnStep < stepNum
                ? [s.dependsOnStep]
                : undefined;

            return {
              stepNumber: stepNum,
              title: (s.title || `${stepShortName} Step ${stepNum}`).trim(),
              instructions: (s.instructions || objective).trim(),
              agentId: safeAgent,
              category: (s.category || categoryFallback).trim(),
              dependsOnStep:
                rawDeps && rawDeps.length > 0 ? rawDeps[0] : undefined,
              ...(rawDeps !== undefined ? {dependsOn: rawDeps} : {}),
            };
          })
        : [
            {
              stepNumber: 1,
              title: 'Manager Assessment & Action Plan',
              instructions: objective,
              agentId: 'manager',
              category: 'Multi-Agent Orchestration',
            },
          ];

    const normalizedMemories: BrainPlanResponse['suggestedMemories'] = Array.isArray(
      parsed.suggestedMemories,
    )
      ? parsed.suggestedMemories
          .filter(
            (m) =>
              m &&
              typeof m.title === 'string' &&
              typeof m.content === 'string' &&
              m.title.trim().length > 0 &&
              m.content.trim().length > 0,
          )
          .slice(0, 2)
          .map((m) => ({
            title: m.title.trim(),
            content: m.content.trim(),
            category: VALID_MEMORY_CATEGORIES.includes(m.category)
              ? m.category
              : 'project_context',
          }))
      : [];

    const plan: BrainPlanResponse = {
      objective,
      understanding:
        parsed.understanding?.trim() ||
        'Analyzed objective and prepared coordinated multi-agent plan.',
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : Array.from(new Set(normalizedSteps.map((s) => s.category))),
      coordinationStrategy:
        parsed.coordinationStrategy?.trim() ||
        'Manager Agent delegates each step sequentially and consolidates specialist outputs.',
      planMode: 'gemini-brain',
      apiConfigured: true,
      steps: normalizedSteps,
      suggestedMemories: normalizedMemories,
      modelUsed: fallbackResult.modelUsed,
      usedFallback: fallbackResult.usedFallback,
    };

    return NextResponse.json(plan);
  } catch (err) {
    if (
      objective &&
      (err instanceof NovaModelExhaustedError ||
        isRateLimitError(err) ||
        isUnavailableOrOverloadedError(err) ||
        isModelNotFoundError(err) ||
        err instanceof SyntaxError)
    ) {
      const reason = isRateLimitError(err)
        ? 'Gemini free-tier quota reached (429)'
        : err instanceof SyntaxError
          ? 'Invalid planner JSON output'
          : 'Free Gemini models temporarily unavailable (503)';

      const localPlan = decomposeObjectiveDeterministically(
        objective,
        isGeminiKeyConfigured(),
        customAgents,
        disabledIds,
      );
      return NextResponse.json({
        ...localPlan,
        usedFallback: true,
        fallbackReason: reason,
        coordinationStrategy: `${localPlan.coordinationStrategy} (Free Deterministic Fallback — ${reason}.)`,
      });
    }

    const message = sanitizeServerError(
      err,
      'NOVA Brain planning failed on server.',
    );
    const status = isAuthOrKeyError(err) ? 503 : 500;
    return NextResponse.json({error: message}, {status});
  }
}
