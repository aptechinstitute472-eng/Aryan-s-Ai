import {NextRequest, NextResponse} from 'next/server';
import {RouteApiRequestSchema} from '@/lib/nova/engine/schemas';
import {
  AGENT_MODULES,
  AGENT_MODULE_MAP,
  classifyPromptDeterministically,
} from '@/lib/nova/modules/registry';
import type {
  AgentDefinition,
  AgentId,
  BuiltinAgentId,
  RoutingClassification,
  TaskPriority,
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

interface RouteRequestBody {
  prompt?: string;
  customAgents?: AgentDefinition[];
  disabledAgentIds?: string[];
}

const VALID_PRIORITIES: TaskPriority[] = ['normal', 'high', 'urgent'];
const MAX_PROMPT_CHARS = 8000;

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({error: 'Malformed JSON request body.'}, {status: 400});
  }

  const zodCheck = RouteApiRequestSchema.safeParse(raw);
  if (!zodCheck.success) {
    return NextResponse.json(
      {
        error:
          zodCheck.error.issues[0]?.message ??
          'Invalid classification request payload.',
      },
      {status: 400},
    );
  }
  const body = raw as RouteRequestBody;

  let prompt = '';
  let disabledIds: string[] = [];
  let customAgents: AgentDefinition[] = [];

  try {
    prompt = zodCheck.data.prompt;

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
      const localResult = classifyPromptDeterministically(
        prompt,
        false,
        customAgents,
        disabledIds,
      );
      return NextResponse.json(localResult);
    }

    const activeBuiltins = AGENT_MODULES.filter(
      (a) => a.id === 'manager' || !disabledIds.includes(a.id),
    );
    const activeCustoms = customAgents.filter((a) => !disabledIds.includes(a.id));
    const candidateAgents: AgentDefinition[] = [...activeBuiltins, ...activeCustoms];
    const validIds = candidateAgents.map((a) => a.id);

    const agentRoster = candidateAgents
      .map(
        (a) =>
          `- "${a.id}" (${a.name}): ${a.responsibility.slice(0, 200)} Signals: ${a.routingSignals.slice(0, 8).join(', ')}`,
      )
      .join('\n');

    const ai = getServerGeminiClient();

    const fallbackResult = await executeWithFreeModelFallback(
      'routing',
      async (model) => {
        const interaction = await ai.interactions.create({
          model,
          input: `Classify this user request for NOVA CORE and select the single best specialized agent:\n\n"""\n${prompt}\n"""`,
          system_instruction: `You are the NOVA Manager Agent classifier. Analyze the user's request and route it to the single most suitable enabled agent from this roster:\n${agentRoster}\n\nReturn strict JSON matching the schema. Pick "manager" only when the request explicitly asks for multi-agent coordination or spans 3+ distinct domains equally.`,
          generation_config: {thinking_level: 'low'},
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                targetAgentId: {
                  type: 'string',
                  enum: validIds,
                  description: 'Best matching enabled agent ID from the NOVA roster.',
                },
                category: {
                  type: 'string',
                  description: 'Concise 2-4 word domain category.',
                },
                confidence: {
                  type: 'string',
                  enum: ['high', 'medium', 'low'],
                },
                rationale: {
                  type: 'string',
                  description: 'One clear sentence explaining why this agent was chosen.',
                },
                recommendedPriority: {
                  type: 'string',
                  enum: ['normal', 'high', 'urgent'],
                },
                suggestedTitle: {
                  type: 'string',
                  description: 'Concise task title (max 60 characters).',
                },
              },
              required: [
                'targetAgentId',
                'category',
                'confidence',
                'rationale',
                'recommendedPriority',
                'suggestedTitle',
              ],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          throw new Error(`Manager classifier (${model}) returned empty JSON.`);
        }
        return rawJson;
      },
      {timeoutMs: 12000, maxRetriesPerModel: 2},
    );

    const parsed = JSON.parse(fallbackResult.value) as {
      targetAgentId?: string;
      category?: string;
      confidence?: string;
      rationale?: string;
      recommendedPriority?: string;
      suggestedTitle?: string;
    };

    const targetAgentId: AgentId =
      parsed.targetAgentId && validIds.includes(parsed.targetAgentId)
        ? parsed.targetAgentId
        : 'manager';

    const recommendedPriority: TaskPriority =
      parsed.recommendedPriority &&
      VALID_PRIORITIES.includes(parsed.recommendedPriority as TaskPriority)
        ? (parsed.recommendedPriority as TaskPriority)
        : 'normal';

    const confidence: RoutingClassification['confidence'] =
      parsed.confidence === 'high' ||
      parsed.confidence === 'medium' ||
      parsed.confidence === 'low'
        ? parsed.confidence
        : 'medium';

    const builtinMod =
      targetAgentId in AGENT_MODULE_MAP
        ? AGENT_MODULE_MAP[targetAgentId as BuiltinAgentId]
        : undefined;
    const customMod = candidateAgents.find((a) => a.id === targetAgentId);
    const matchedName =
      builtinMod?.name ?? customMod?.name ?? AGENT_MODULE_MAP.manager.name;
    const categoryFallback =
      builtinMod?.classificationCategory ??
      customMod?.specialty ??
      AGENT_MODULE_MAP.manager.classificationCategory;
    const cleanLine = prompt.split('\n')[0].trim();

    const result: RoutingClassification = {
      targetAgentId,
      category: parsed.category?.trim() || categoryFallback,
      confidence,
      rationale:
        parsed.rationale?.trim() ||
        `Classified into ${categoryFallback} and routed to ${matchedName}.`,
      recommendedPriority,
      suggestedTitle:
        parsed.suggestedTitle?.trim().slice(0, 64) ||
        (cleanLine.length > 60 ? `${cleanLine.slice(0, 60)}…` : cleanLine),
      routingMode: 'gemini-classifier',
      apiConfigured: true,
      classifiedAt: new Date().toISOString(),
      modelUsed: fallbackResult.modelUsed,
      usedFallback: fallbackResult.usedFallback,
    };

    return NextResponse.json(result);
  } catch (err) {
    if (
      prompt &&
      (err instanceof NovaModelExhaustedError ||
        isRateLimitError(err) ||
        isUnavailableOrOverloadedError(err) ||
        isModelNotFoundError(err) ||
        err instanceof SyntaxError)
    ) {
      const reason = isRateLimitError(err)
        ? 'Gemini free-tier quota reached (429)'
        : err instanceof SyntaxError
          ? 'Invalid classifier JSON output'
          : 'Free Gemini models temporarily unavailable (503)';

      const localResult = classifyPromptDeterministically(
        prompt,
        isGeminiKeyConfigured(),
        customAgents,
        disabledIds,
      );
      return NextResponse.json({
        ...localResult,
        usedFallback: true,
        fallbackReason: reason,
        rationale: `${localResult.rationale} (Free Local Rule Fallback — ${reason}.)`,
      });
    }

    const message = sanitizeServerError(
      err,
      'Manager classification failed on server.',
    );
    const status = isAuthOrKeyError(err) ? 503 : 500;
    return NextResponse.json({error: message}, {status});
  }
}
