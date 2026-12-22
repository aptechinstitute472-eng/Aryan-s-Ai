import {
  ResourceUsageSnapshotSchema,
  type ResourceUsageSnapshot,
} from './schemas';

/* ---------- MODULE 18: RESOURCE AWARENESS ---------- */

export const FREE_MODEL_ALLOWLIST = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

export function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function createResourceTracker(options?: {
  maxCallsBudget?: number;
  maxTokensBudget?: number;
}) {
  let state: ResourceUsageSnapshot = ResourceUsageSnapshotSchema.parse({
    totalCalls: 0,
    successfulCalls: 0,
    failedCalls: 0,
    rateLimitHits: 0,
    totalLatencyMs: 0,
    estimatedTokens: 0,
    actualTokens: 0,
    freeModelsUsed: [],
    paidModelsBlocked: true,
    maxCallsBudget: options?.maxCallsBudget ?? 16,
    maxTokensBudget: options?.maxTokensBudget ?? 120000,
    budgetExceeded: false,
  });

  return {
    canDispatch(): {allowed: boolean; reason?: string} {
      if (state.totalCalls >= state.maxCallsBudget) {
        state = {...state, budgetExceeded: true};
        return {
          allowed: false,
          reason: `Execution call budget reached (${state.totalCalls}/${state.maxCallsBudget} calls).`,
        };
      }
      if (state.estimatedTokens >= state.maxTokensBudget) {
        state = {...state, budgetExceeded: true};
        return {
          allowed: false,
          reason: `Estimated token budget reached (${state.estimatedTokens}/${state.maxTokensBudget} tokens).`,
        };
      }
      return {allowed: true};
    },

    recordSuccess(params: {
      modelUsed: string;
      latencyMs: number;
      promptText: string;
      outputText: string;
      actualTokens?: number;
    }): void {
      const est =
        estimateTokensFromText(params.promptText) +
        estimateTokensFromText(params.outputText);
      const nextModels = state.freeModelsUsed.includes(params.modelUsed)
        ? state.freeModelsUsed
        : [...state.freeModelsUsed, params.modelUsed];

      const totalCalls = state.totalCalls + 1;
      const estimatedTokens = state.estimatedTokens + est;

      state = ResourceUsageSnapshotSchema.parse({
        ...state,
        totalCalls,
        successfulCalls: state.successfulCalls + 1,
        totalLatencyMs: state.totalLatencyMs + Math.max(0, params.latencyMs),
        estimatedTokens,
        actualTokens: state.actualTokens + (params.actualTokens ?? 0),
        freeModelsUsed: nextModels,
        budgetExceeded:
          totalCalls >= state.maxCallsBudget ||
          estimatedTokens >= state.maxTokensBudget,
      });
    },

    recordFailure(params: {
      latencyMs: number;
      isRateLimit?: boolean;
      promptText?: string;
    }): void {
      const est = params.promptText
        ? estimateTokensFromText(params.promptText)
        : 0;
      const totalCalls = state.totalCalls + 1;
      const estimatedTokens = state.estimatedTokens + est;

      state = ResourceUsageSnapshotSchema.parse({
        ...state,
        totalCalls,
        failedCalls: state.failedCalls + 1,
        rateLimitHits: state.rateLimitHits + (params.isRateLimit ? 1 : 0),
        totalLatencyMs: state.totalLatencyMs + Math.max(0, params.latencyMs),
        estimatedTokens,
        budgetExceeded:
          totalCalls >= state.maxCallsBudget ||
          estimatedTokens >= state.maxTokensBudget,
      });
    },

    snapshot(): ResourceUsageSnapshot {
      return {...state, freeModelsUsed: [...state.freeModelsUsed]};
    },
  };
}
