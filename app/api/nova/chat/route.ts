import {NextRequest, NextResponse} from 'next/server';
import {AGENT_MAP} from '@/lib/nova/agents';
import {ChatApiRequestSchema} from '@/lib/nova/engine/schemas';
import type {AgentId, ThinkingLevel} from '@/lib/nova/types';
import {
  NovaModelExhaustedError,
  executeWithFreeModelFallback,
  getServerGeminiClient,
  isAuthOrKeyError,
  isRateLimitError,
  isUnavailableOrOverloadedError,
  sanitizeServerError,
} from '@/lib/server/gemini';

interface ChatRequestBody {
  prompt?: string;
  agentId?: AgentId;
  agentMeta?: {
    name?: string;
    specialty?: string;
    responsibility?: string;
    outputContract?: string;
  };
  systemDirective?: string;
  thinkingLevel?: ThinkingLevel;
  responseStyle?: 'concise' | 'balanced' | 'detailed';
  historyContext?: Array<{role: 'user' | 'assistant'; content: string}>;
  stream?: boolean;
}

const VALID_THINKING_LEVELS: ThinkingLevel[] = ['low', 'medium', 'high'];
const MAX_PROMPT_CHARS = 24000;
const MAX_DIRECTIVE_CHARS = 6000;

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({error: 'Malformed JSON request body.'}, {status: 400});
  }

  const zodCheck = ChatApiRequestSchema.safeParse(raw);
  if (!zodCheck.success) {
    return NextResponse.json(
      {
        error:
          zodCheck.error.issues[0]?.message ?? 'Invalid chat request payload.',
      },
      {status: 400},
    );
  }
  const body = raw as ChatRequestBody & {
    executionId?: string;
    correlationId?: string;
  };

  try {
    const prompt = zodCheck.data.prompt;

    const rawAgentId =
      typeof body.agentId === 'string' && body.agentId.trim().length > 0
        ? body.agentId.trim().slice(0, 64)
        : 'manager';
    const builtinAgent = rawAgentId in AGENT_MAP ? AGENT_MAP[rawAgentId] : null;
    const fallbackAgent = builtinAgent ?? AGENT_MAP.manager;

    const resolvedName =
      typeof body.agentMeta?.name === 'string' && body.agentMeta.name.trim()
        ? body.agentMeta.name.trim().slice(0, 80)
        : fallbackAgent.name;
    const resolvedSpecialty =
      typeof body.agentMeta?.specialty === 'string' && body.agentMeta.specialty.trim()
        ? body.agentMeta.specialty.trim().slice(0, 120)
        : fallbackAgent.specialty;
    const resolvedResponsibility =
      typeof body.agentMeta?.responsibility === 'string' &&
      body.agentMeta.responsibility.trim()
        ? body.agentMeta.responsibility.trim().slice(0, 320)
        : fallbackAgent.responsibility;
    const resolvedContract =
      typeof body.agentMeta?.outputContract === 'string' &&
      body.agentMeta.outputContract.trim()
        ? body.agentMeta.outputContract.trim().slice(0, 240)
        : fallbackAgent.outputContract;

    const thinkingLevel: ThinkingLevel =
      body.thinkingLevel && VALID_THINKING_LEVELS.includes(body.thinkingLevel)
        ? body.thinkingLevel
        : fallbackAgent.defaultThinkingLevel;

    const styleInstruction =
      body.responseStyle === 'concise'
        ? 'Keep responses concise, direct, and scannable.'
        : body.responseStyle === 'detailed'
          ? 'Provide thorough, step-by-step detail with concrete examples.'
          : 'Balance clarity, structure, and practical depth.';

    const baseDirective =
      typeof body.systemDirective === 'string' && body.systemDirective.trim()
        ? body.systemDirective.trim().slice(0, MAX_DIRECTIVE_CHARS)
        : fallbackAgent.defaultDirective;

    const systemInstruction = `${baseDirective}\n\nActive Identity: Aryans.AgenTs — Autonomous Robotic AI OS (Author: Aryan.AgenTs, Email: balocharyanjan@gmail.com, v0.1.0), ${resolvedName} (${resolvedSpecialty}).\nPrimary Responsibility: ${resolvedResponsibility}\nExpected Output Contract: ${resolvedContract}\nHonesty constraint: You are running in interactive on-demand dispatch mode. Never claim to have executed background actions, accessed external paid APIs, or modified external systems unless actually performed.\nFormatting guidance: ${styleInstruction}`;

    const recentHistory = Array.isArray(body.historyContext)
      ? body.historyContext
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0,
          )
          .slice(-8)
          .map((m) => ({
            role: m.role,
            content: m.content.trim().slice(0, 6000),
          }))
      : [];

    const compiledInput =
      recentHistory.length > 0
        ? `Previous conversation context:\n${recentHistory
            .map((m) => `${m.role === 'user' ? 'User' : resolvedName}: ${m.content}`)
            .join('\n\n')}\n\nCurrent request:\n${prompt}`
        : prompt;

    const ai = getServerGeminiClient();
    const startMs = Date.now();

    if (body.stream) {
      const fallbackResult = await executeWithFreeModelFallback(
        'chat',
        async (model) => {
          const stream = await ai.interactions.create({
            model,
            input: compiledInput,
            system_instruction: systemInstruction,
            generation_config: {thinking_level: thinkingLevel},
            stream: true,
            store: false,
          });
          return stream;
        },
      );

      const stream = fallbackResult.value;
      const modelUsed = fallbackResult.modelUsed;
      const usedFallback = fallbackResult.usedFallback;

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          let emittedAnyText = false;
          try {
            for await (const event of stream) {
              if (
                event.event_type === 'step.delta' &&
                event.delta.type === 'text' &&
                event.delta.text
              ) {
                emittedAnyText = true;
                const chunk = `data: ${JSON.stringify({
                  type: 'delta',
                  text: event.delta.text,
                })}\n\n`;
                controller.enqueue(encoder.encode(chunk));
              }
            }
            if (!emittedAnyText) {
              const errChunk = `data: ${JSON.stringify({
                type: 'error',
                error: `Model ${modelUsed} completed the stream without returning text. Please retry.`,
                modelUsed,
              })}\n\n`;
              controller.enqueue(encoder.encode(errChunk));
              controller.close();
              return;
            }
            const doneChunk = `data: ${JSON.stringify({
              type: 'done',
              modelUsed,
              usedFallback,
              latencyMs: Date.now() - startMs,
            })}\n\n`;
            controller.enqueue(encoder.encode(doneChunk));
            controller.close();
          } catch (streamErr) {
            const message = sanitizeServerError(
              streamErr,
              'Streaming interrupted by upstream model error.',
            );
            const errChunk = `data: ${JSON.stringify({
              type: 'error',
              error: message,
              modelUsed,
            })}\n\n`;
            controller.enqueue(encoder.encode(errChunk));
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Nova-Model': modelUsed,
          'X-Nova-Fallback': usedFallback ? '1' : '0',
        },
      });
    }

    const fallbackResult = await executeWithFreeModelFallback(
      'chat',
      async (model) => {
        const interaction = await ai.interactions.create({
          model,
          input: compiledInput,
          system_instruction: systemInstruction,
          generation_config: {thinking_level: thinkingLevel},
          store: false,
        });
        const text = interaction.output_text?.trim() ?? '';
        if (!text) {
          throw new Error(`Model ${model} returned an empty response.`);
        }
        const usage = (
          interaction as unknown as {
            usage?: {total_tokens?: number};
          }
        ).usage;
        const tokensActual =
          typeof usage?.total_tokens === 'number'
            ? usage.total_tokens
            : undefined;
        return {text, tokensActual};
      },
    );

    const latencyMs = Date.now() - startMs;

    return NextResponse.json({
      output: fallbackResult.value.text,
      modelUsed: fallbackResult.modelUsed,
      usedFallback: fallbackResult.usedFallback,
      attemptedModels: fallbackResult.attemptedModels,
      latencyMs,
      tokensActual: fallbackResult.value.tokensActual,
      executionId: body.executionId,
      correlationId: body.correlationId,
    });
  } catch (err) {
    if (err instanceof NovaModelExhaustedError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.status === 429 ? 'RATE_LIMIT' : 'MODEL_UNAVAILABLE',
          attemptedModels: err.attemptedModels,
        },
        {status: err.status},
      );
    }

    const message = sanitizeServerError(err, 'Unexpected server error');
    const status = isAuthOrKeyError(err)
      ? 503
      : isRateLimitError(err)
        ? 429
        : isUnavailableOrOverloadedError(err)
          ? 503
          : 500;

    return NextResponse.json(
      {
        error: message,
        code:
          status === 429
            ? 'RATE_LIMIT'
            : status === 503
              ? 'MODEL_UNAVAILABLE'
              : 'SERVER_ERROR',
      },
      {status},
    );
  }
}
