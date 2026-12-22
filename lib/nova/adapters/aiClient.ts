import type {VerificationReport} from '../engine/schemas';
import type {
  AgentDefinition,
  BrainPlanResponse,
  RoutingClassification,
  ServerHealthStatus,
} from '../types';
import type {
  BrainPlanRequest,
  ChatDispatchRequest,
  ChatDispatchResponse,
  IAIProviderAdapter,
  VerifyMissionRequest,
} from './interfaces';

class ServerNovaAIAdapter implements IAIProviderAdapter {
  async checkHealth(): Promise<ServerHealthStatus> {
    const res = await fetch('/api/nova/health', {
      method: 'GET',
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`Health check failed (${res.status})`);
    }

    return (await res.json()) as ServerHealthStatus;
  }

  async classifyTask(
    prompt: string,
    options?: {
      customAgents?: AgentDefinition[];
      disabledAgentIds?: string[];
    },
  ): Promise<RoutingClassification> {
    const res = await fetch('/api/nova/route', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        prompt,
        customAgents: options?.customAgents,
        disabledAgentIds: options?.disabledAgentIds,
      }),
    });

    if (!res.ok) {
      let message = `Task classification failed (${res.status})`;
      try {
        const errBody = (await res.json()) as {error?: string};
        if (errBody.error) {
          message = errBody.error;
        }
      } catch {
        // Use fallback status message
      }
      throw new Error(message);
    }

    return (await res.json()) as RoutingClassification;
  }

  async planCentralBrain(
    request: BrainPlanRequest,
    signal?: AbortSignal,
  ): Promise<BrainPlanResponse> {
    const res = await fetch('/api/nova/brain', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(request),
      signal,
    });

    if (!res.ok) {
      let message = `Central Brain planning failed (${res.status})`;
      try {
        const errBody = (await res.json()) as {error?: string};
        if (errBody.error) {
          message = errBody.error;
        }
      } catch {
        // Use fallback status message
      }
      throw new Error(message);
    }

    return (await res.json()) as BrainPlanResponse;
  }

  async verifyMission(
    request: VerifyMissionRequest,
    signal?: AbortSignal,
  ): Promise<VerificationReport> {
    const res = await fetch('/api/nova/verify', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(request),
      signal,
    });

    if (!res.ok) {
      let message = `Mission verification failed (${res.status})`;
      try {
        const errBody = (await res.json()) as {error?: string};
        if (errBody.error) message = errBody.error;
      } catch {
        // Fallback status message
      }
      throw new Error(message);
    }

    return (await res.json()) as VerificationReport;
  }

  async dispatchPrompt(
    request: ChatDispatchRequest,
    onToken?: (accumulatedText: string) => void,
    signal?: AbortSignal,
  ): Promise<ChatDispatchResponse> {
    const useStream = Boolean(onToken);

    const res = await fetch('/api/nova/chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...request, stream: useStream}),
      signal,
    });

    if (!res.ok) {
      let message = `Request failed with status ${res.status}`;
      try {
        const errBody = (await res.json()) as {error?: string};
        if (errBody.error) {
          message = errBody.error;
        }
      } catch {
        // Use fallback status message
      }
      throw new Error(message);
    }

    if (!useStream || !res.body) {
      return (await res.json()) as ChatDispatchResponse;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let modelUsed = 'gemini-helium';
    let usedFallback = false;
    let latencyMs = 0;

    while (true) {
      const {done, value} = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, {stream: true});
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const rawEvent of events) {
        const lines = rawEvent.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payloadStr = line.slice(6).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              type: 'delta' | 'done' | 'error';
              text?: string;
              modelUsed?: string;
              usedFallback?: boolean;
              latencyMs?: number;
              error?: string;
            };

            if (payload.type === 'delta' && payload.text) {
              accumulated += payload.text;
              onToken?.(accumulated);
            } else if (payload.type === 'done') {
              if (payload.modelUsed) modelUsed = payload.modelUsed;
              if (typeof payload.usedFallback === 'boolean') {
                usedFallback = payload.usedFallback;
              }
              if (typeof payload.latencyMs === 'number') latencyMs = payload.latencyMs;
            } else if (payload.type === 'error') {
              throw new Error(payload.error || 'Streaming AI response failed');
            }
          } catch (err) {
            if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
              throw err;
            }
          }
        }
      }
    }

    return {
      output: accumulated,
      modelUsed,
      usedFallback,
      latencyMs,
    };
  }
}

export const novaAIAdapter: IAIProviderAdapter = new ServerNovaAIAdapter();
