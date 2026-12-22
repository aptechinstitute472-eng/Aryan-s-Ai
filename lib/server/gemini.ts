import {GoogleGenAI} from '@google/genai';

/**
 * Strictly free-tier-eligible Gemini text models verified from the SDK catalog.
 * Paid-only models (gemini-4-carbon, gemini-4-neon, gemini-4-argon, etc.) are
 * intentionally excluded so NOVA AI never triggers billing requirements.
 */
export const ALLOWED_FREE_MODELS = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
] as const;

export type FreeGeminiModel = (typeof ALLOWED_FREE_MODELS)[number];

export const DEFAULT_FREE_MODEL_CHAIN: readonly FreeGeminiModel[] = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
];

export const ROUTING_FREE_MODEL_CHAIN: readonly FreeGeminiModel[] = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
];

export const NOVA_DEFAULT_MODEL: FreeGeminiModel = 'gemini-helium';

const ATTEMPT_TIMEOUT_MS = 18000;
const MAX_RETRIES_PER_MODEL = 2; // Up to 2 attempts per model (initial + 1 backoff retry)
const BACKOFF_BASE_MS = 650;
const OVERLOAD_COOLDOWN_MS = 60_000;
const QUOTA_COOLDOWN_MS = 120_000;

export type ModelHealthState =
  | 'unknown'
  | 'healthy'
  | 'overloaded'
  | 'rate_limited'
  | 'unavailable'
  | 'error';

export interface ModelHealthSnapshot {
  model: FreeGeminiModel;
  status: ModelHealthState;
  lastStatusCode?: number;
  lastError?: string;
  lastLatencyMs?: number;
  lastCheckedAt?: string;
  cooldownUntil?: string;
}

interface InternalModelHealth {
  status: ModelHealthState;
  lastStatusCode?: number;
  lastError?: string;
  lastLatencyMs?: number;
  lastCheckedAt?: string;
  cooldownUntilMs: number;
}

const modelHealthMap = new Map<FreeGeminiModel, InternalModelHealth>();

function getInternalHealth(model: FreeGeminiModel): InternalModelHealth {
  const existing = modelHealthMap.get(model);
  if (existing) return existing;
  const fresh: InternalModelHealth = {
    status: 'unknown',
    cooldownUntilMs: 0,
  };
  modelHealthMap.set(model, fresh);
  return fresh;
}

export function isFreeModel(id: string): id is FreeGeminiModel {
  return (ALLOWED_FREE_MODELS as readonly string[]).includes(id);
}

export function getFreeModelChain(
  purpose: 'chat' | 'routing' | 'brain' = 'chat',
): FreeGeminiModel[] {
  const envVal = process.env.NOVA_FREE_MODEL_CHAIN?.trim();
  const baseDefaults =
    purpose === 'routing' ? ROUTING_FREE_MODEL_CHAIN : DEFAULT_FREE_MODEL_CHAIN;

  if (!envVal) {
    return [...baseDefaults];
  }

  const parsed = envVal
    .split(',')
    .map((m) => m.trim())
    .filter(isFreeModel);

  const unique: FreeGeminiModel[] = [];
  for (const m of [...parsed, ...baseDefaults]) {
    if (!unique.includes(m)) unique.push(m);
  }
  return unique;
}

export function getActivePrimaryModel(): FreeGeminiModel {
  return getFreeModelChain('chat')[0] ?? NOVA_DEFAULT_MODEL;
}

export function getModelHealthSnapshots(): ModelHealthSnapshot[] {
  const now = Date.now();
  return getFreeModelChain('chat').map((model) => {
    const entry = getInternalHealth(model);
    const inCooldown = entry.cooldownUntilMs > now;
    return {
      model,
      status: entry.status,
      lastStatusCode: entry.lastStatusCode,
      lastError: entry.lastError,
      lastLatencyMs: entry.lastLatencyMs,
      lastCheckedAt: entry.lastCheckedAt,
      cooldownUntil: inCooldown
        ? new Date(entry.cooldownUntilMs).toISOString()
        : undefined,
    };
  });
}

export function isGeminiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function extractErrorStatusCode(err: unknown): number | undefined {
  if (!err) return undefined;
  if (typeof err === 'object' && 'status' in err) {
    const s = (err as {status?: unknown}).status;
    if (typeof s === 'number' && s >= 100 && s < 600) return s;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : undefined;
}

export function isRateLimitError(err: unknown): boolean {
  if (!err) return false;
  const status = extractErrorStatusCode(err);
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /429|rate limit|quota|resource_exhausted/i.test(msg);
}

export function isUnavailableOrOverloadedError(err: unknown): boolean {
  if (!err) return false;
  const status = extractErrorStatusCode(err);
  if (status === 503 || status === 502 || status === 504 || status === 408) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /503|unavailable|overloaded|high demand|timeout|timed out|deadline/i.test(
    msg,
  );
}

export function isModelNotFoundError(err: unknown): boolean {
  if (!err) return false;
  const status = extractErrorStatusCode(err);
  if (status === 404) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /404|not_found|model.*not found/i.test(msg);
}

export function isRetryableTransientError(err: unknown): boolean {
  if (!err) return false;
  const status = extractErrorStatusCode(err);
  if (status === 503 || status === 500 || status === 502 || status === 504 || status === 408) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /503|unavailable|high demand|overloaded|econnreset|etimedout|timeout|timed out|fetch failed|network/i.test(
    msg,
  );
}

export function isAuthOrKeyError(err: unknown): boolean {
  const status = extractErrorStatusCode(err);
  if (status === 401 || status === 403) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /GEMINI_API_KEY|API_KEY_INVALID|PERMISSION_DENIED|api key/i.test(msg);
}

function recordModelSuccess(model: FreeGeminiModel, latencyMs: number) {
  const entry = getInternalHealth(model);
  entry.status = 'healthy';
  entry.lastStatusCode = 200;
  entry.lastError = undefined;
  entry.lastLatencyMs = latencyMs;
  entry.lastCheckedAt = new Date().toISOString();
  entry.cooldownUntilMs = 0;
}

function recordModelFailure(model: FreeGeminiModel, err: unknown, latencyMs: number) {
  const entry = getInternalHealth(model);
  const status = extractErrorStatusCode(err);
  const cleanMsg = sanitizeServerError(err, 'Model request failed.');
  entry.lastStatusCode = status;
  entry.lastError = cleanMsg;
  entry.lastLatencyMs = latencyMs;
  entry.lastCheckedAt = new Date().toISOString();

  if (isRateLimitError(err)) {
    entry.status = 'rate_limited';
    entry.cooldownUntilMs = Date.now() + QUOTA_COOLDOWN_MS;
  } else if (isUnavailableOrOverloadedError(err)) {
    entry.status = 'overloaded';
    entry.cooldownUntilMs = Date.now() + OVERLOAD_COOLDOWN_MS;
  } else if (isModelNotFoundError(err)) {
    entry.status = 'unavailable';
    entry.cooldownUntilMs = Date.now() + QUOTA_COOLDOWN_MS;
  } else {
    entry.status = 'error';
    entry.cooldownUntilMs = 0;
  }
}

export function sanitizeServerError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  const redacted = raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .slice(0, 400);

  if (isRateLimitError(err)) {
    return 'Free-tier Gemini quota/rate limit reached across the attempted free models. Local routing, Brain fallback planning, Workflows, Memory, and Knowledge Center remain active; retry live AI generation once quota resets.';
  }
  if (isUnavailableOrOverloadedError(err)) {
    return 'The requested free Gemini model is temporarily unavailable or experiencing high demand (HTTP 503). Retry shortly or check Monitoring for live model availability.';
  }
  if (isModelNotFoundError(err)) {
    return 'The configured Gemini model could not be found (HTTP 404). Verify NOVA_FREE_MODEL_CHAIN uses supported free models.';
  }
  if (isAuthOrKeyError(err)) {
    return 'Server GEMINI_API_KEY is missing or rejected. Check your server environment configuration (Settings > Secrets).';
  }
  return redacted;
}

export class NovaModelExhaustedError extends Error {
  status: number;
  attemptedModels: Array<{model: string; status?: number; reason: string}>;

  constructor(
    message: string,
    status: number,
    attemptedModels: Array<{model: string; status?: number; reason: string}>,
  ) {
    super(message);
    this.name = 'NovaModelExhaustedError';
    this.status = status;
    this.attemptedModels = attemptedModels;
  }
}

export function getServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable live AI responses.',
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: ATTEMPT_TIMEOUT_MS,
      retryOptions: {attempts: 1},
      headers: {'User-Agent': 'aistudio-build'},
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${timeoutMs}ms waiting for ${label} (503).`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export interface FallbackExecutionResult<T> {
  value: T;
  modelUsed: FreeGeminiModel;
  attemptedModels: Array<{model: string; status?: number; reason: string}>;
  usedFallback: boolean;
}

export async function executeWithFreeModelFallback<T>(
  purpose: 'chat' | 'routing' | 'brain',
  operation: (model: FreeGeminiModel) => Promise<T>,
  options?: {
    timeoutMs?: number;
    maxRetriesPerModel?: number;
  },
): Promise<FallbackExecutionResult<T>> {
  const configuredChain = getFreeModelChain(purpose);
  const now = Date.now();

  const readyModels = configuredChain.filter(
    (m) => getInternalHealth(m).cooldownUntilMs <= now,
  );
  const coolingModels = configuredChain.filter(
    (m) => getInternalHealth(m).cooldownUntilMs > now,
  );
  const orderedChain = [...readyModels, ...coolingModels];

  const primaryModel = configuredChain[0];
  const timeoutMs = options?.timeoutMs ?? ATTEMPT_TIMEOUT_MS;
  const maxAttempts = options?.maxRetriesPerModel ?? MAX_RETRIES_PER_MODEL;

  const attemptedModels: Array<{model: string; status?: number; reason: string}> = [];
  let sawRateLimit = false;
  let sawUnavailable = false;
  let sawNotFound = false;

  for (const model of orderedChain) {
    const isCooling = getInternalHealth(model).cooldownUntilMs > Date.now();
    const attemptsForModel = isCooling ? 1 : maxAttempts;

    for (let attempt = 1; attempt <= attemptsForModel; attempt += 1) {
      const start = Date.now();
      try {
        const value = await withTimeout(operation(model), timeoutMs, model);
        recordModelSuccess(model, Date.now() - start);
        return {
          value,
          modelUsed: model,
          attemptedModels,
          usedFallback: model !== primaryModel,
        };
      } catch (err) {
        const elapsed = Date.now() - start;
        const status = extractErrorStatusCode(err);
        recordModelFailure(model, err, elapsed);

        if (isAuthOrKeyError(err)) {
          throw err;
        }

        const reason = isRateLimitError(err)
          ? 'Rate limit / free-tier quota exceeded (429)'
          : isUnavailableOrOverloadedError(err)
            ? `Model overloaded or timed out (${status ?? 503})`
            : isModelNotFoundError(err)
              ? 'Model not found (404)'
              : sanitizeServerError(err, 'Upstream model error');

        if (isRateLimitError(err)) sawRateLimit = true;
        if (isUnavailableOrOverloadedError(err)) sawUnavailable = true;
        if (isModelNotFoundError(err)) sawNotFound = true;

        attemptedModels.push({model, status, reason});

        const shouldRetrySameModel =
          attempt < attemptsForModel &&
          isRetryableTransientError(err) &&
          !isRateLimitError(err) &&
          !isModelNotFoundError(err);

        if (shouldRetrySameModel) {
          const jitter = Math.floor(Math.random() * 250);
          const delayMs = BACKOFF_BASE_MS * Math.pow(2, attempt - 1) + jitter;
          await sleep(delayMs);
          continue;
        }

        break;
      }
    }
  }

  const summary = attemptedModels
    .map((a) => `${a.model}: ${a.reason}`)
    .join(' | ');

  if (sawUnavailable && !sawRateLimit) {
    throw new NovaModelExhaustedError(
      `All free Gemini models are temporarily unavailable or overloaded (HTTP 503). Attempted: ${summary}. Please retry shortly.`,
      503,
      attemptedModels,
    );
  }
  if (sawRateLimit && !sawUnavailable) {
    throw new NovaModelExhaustedError(
      `Free-tier Gemini quota reached on all available free models (HTTP 429). Attempted: ${summary}. Retry once quota resets.`,
      429,
      attemptedModels,
    );
  }
  if (sawUnavailable && sawRateLimit) {
    throw new NovaModelExhaustedError(
      `Free Gemini models could not serve this request (HTTP 503/429). Attempted: ${summary}. Retry shortly or use local routing/planning.`,
      503,
      attemptedModels,
    );
  }
  if (sawNotFound) {
    throw new NovaModelExhaustedError(
      `Configured free Gemini models were unavailable (HTTP 404). Attempted: ${summary}.`,
      503,
      attemptedModels,
    );
  }

  throw new NovaModelExhaustedError(
    `Unable to reach any free Gemini model. Attempted: ${summary || 'none'}.`,
    503,
    attemptedModels,
  );
}
