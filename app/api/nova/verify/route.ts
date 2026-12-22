import {NextRequest, NextResponse} from 'next/server';
import {
  VerificationReportSchema,
  VerifyApiRequestSchema,
} from '@/lib/nova/engine/schemas';
import {verifyMissionDeterministically} from '@/lib/nova/engine/verifier';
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

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({error: 'Malformed JSON request body.'}, {status: 400});
  }

  const parsedInput = VerifyApiRequestSchema.safeParse(rawBody);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error:
          parsedInput.error.issues[0]?.message ??
          'Invalid verification payload.',
      },
      {status: 400},
    );
  }

  const {objective, consolidatedOutput, subtaskSummaries, conflicts = []} =
    parsedInput.data;

  const syntheticSubtasks = subtaskSummaries.map((s) => ({
    id: `verify_st_${s.stepNumber}`,
    correlationId: `verify_corr_${s.stepNumber}`,
    stepNumber: s.stepNumber,
    title: s.title,
    objective: s.title,
    instructions: s.title,
    expectedOutput: 'Structured output',
    agentId: s.agentId,
    category: 'Verification',
    dependsOn: [],
    priority: 'normal' as const,
    sensitiveAction: false,
    approvalStatus: 'not_required' as const,
    status: (s.status === 'completed' ? 'completed' : 'failed') as
      | 'completed'
      | 'failed',
    retryCount: 0,
    maxRetries: 1,
    timeoutMs: 10000,
    output: s.outputExcerpt,
  }));

  if (!isGeminiKeyConfigured()) {
    return NextResponse.json(
      verifyMissionDeterministically({
        objective,
        subtasks: syntheticSubtasks,
        consolidatedOutput,
        conflicts,
      }),
    );
  }

  try {
    const ai = getServerGeminiClient();

    const fallbackResult = await executeWithFreeModelFallback(
      'brain',
      async (model) => {
        const interaction = await ai.interactions.create({
          model,
          input: `Mission Objective:\n${objective}\n\nSubtasks:\n${subtaskSummaries
            .map(
              (s) =>
                `- Step ${s.stepNumber} (${s.agentId}, ${s.status}): ${s.title}\nExcerpt: ${s.outputExcerpt.slice(0, 800)}`,
            )
            .join('\n')}\n\nConflicts Detected:\n${
            conflicts.length > 0
              ? conflicts.map((c) => `- [${c.severity}] ${c.description}`).join('\n')
              : 'None'
          }\n\nConsolidated Deliverable:\n"""\n${consolidatedOutput.slice(0, 12000)}\n"""`,
          system_instruction:
            'You are Aryans.AgenTs Verification Auditor. Evaluate whether the consolidated deliverable completely, accurately, and safely satisfies the original mission objective without unresolved contradictions. Return strict JSON matching the schema.',
          generation_config: {thinking_level: 'low'},
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                status: {
                  type: 'string',
                  enum: ['passed', 'needs_replan', 'failed'],
                },
                score: {type: 'integer'},
                summary: {type: 'string'},
                criteriaChecks: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      criterion: {type: 'string'},
                      passed: {type: 'boolean'},
                      evidence: {type: 'string'},
                    },
                    required: ['criterion', 'passed', 'evidence'],
                  },
                },
                gaps: {type: 'array', items: {type: 'string'}},
              },
              required: ['status', 'score', 'summary', 'criteriaChecks', 'gaps'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          throw new Error(`Verifier (${model}) returned empty output.`);
        }
        return rawJson;
      },
      {timeoutMs: 14000, maxRetriesPerModel: 2},
    );

    const parsedJson = JSON.parse(fallbackResult.value) as Record<string, unknown>;
    const report = VerificationReportSchema.parse({
      status: parsedJson.status,
      score: Math.max(0, Math.min(100, Number(parsedJson.score ?? 80))),
      summary: String(parsedJson.summary ?? 'Verification completed.'),
      criteriaChecks: Array.isArray(parsedJson.criteriaChecks)
        ? parsedJson.criteriaChecks
        : [],
      gaps: Array.isArray(parsedJson.gaps) ? parsedJson.gaps : [],
      conflictsDetected: conflicts,
      verifiedAt: new Date().toISOString(),
      verifierMode: 'gemini-verifier',
      modelUsed: fallbackResult.modelUsed,
    });

    return NextResponse.json(report);
  } catch (err) {
    if (
      err instanceof NovaModelExhaustedError ||
      isRateLimitError(err) ||
      isUnavailableOrOverloadedError(err) ||
      isModelNotFoundError(err) ||
      err instanceof SyntaxError
    ) {
      return NextResponse.json(
        verifyMissionDeterministically({
          objective,
          subtasks: syntheticSubtasks,
          consolidatedOutput,
          conflicts,
        }),
      );
    }

    const message = sanitizeServerError(
      err,
      'Mission verification failed on server.',
    );
    const status = isAuthOrKeyError(err) ? 503 : 500;
    return NextResponse.json({error: message}, {status});
  }
}
