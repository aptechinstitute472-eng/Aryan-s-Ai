import type {AgentId} from '../types';
import type {AgentCapabilityRecord} from './capabilityRegistry';

/* ---------- MODULE 03: DYNAMIC AGENT SELECTION ---------- */

export interface AgentSelectionCandidate {
  agentId: AgentId;
  agentName: string;
  score: number;
  matchedTerms: string[];
  availability: AgentCapabilityRecord['availability'];
}

export interface AgentSelectionResult {
  selectedAgentId: AgentId;
  fallbackAgentId?: AgentId;
  score: number;
  rationale: string;
  candidates: AgentSelectionCandidate[];
}

function normalizeTerms(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
}

function matchesTerm(haystack: string, term: string): boolean {
  const clean = term.trim().toLowerCase();
  if (!clean) return false;
  if (clean.includes(' ')) return haystack.includes(clean);
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

export function selectBestAgentForSubtask(
  taskText: string,
  registry: AgentCapabilityRecord[],
  options?: {
    preferredAgentId?: AgentId;
    excludeAgentIds?: AgentId[];
  },
): AgentSelectionResult {
  const excludeSet = new Set(options?.excludeAgentIds ?? []);
  const textNorm = normalizeTerms(taskText);

  const scored: AgentSelectionCandidate[] = [];

  for (const rec of registry) {
    if (!rec.enabled || excludeSet.has(rec.agentId)) continue;

    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of rec.supportedTasks) {
      if (matchesTerm(textNorm, term)) {
        score += 3;
        matchedTerms.push(term);
      } else {
        const words = term
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 4);
        for (const w of words) {
          if (matchesTerm(textNorm, w)) {
            score += 1;
            if (!matchedTerms.includes(w)) matchedTerms.push(w);
          }
        }
      }
    }

    if (options?.preferredAgentId === rec.agentId) {
      score += 2.5;
    }

    if (rec.availability === 'available') {
      score += 1;
    } else if (rec.availability === 'error') {
      score -= 4;
    }

    // Prefer specialists over manager unless explicitly coordinating
    if (rec.agentId === 'manager' && matchedTerms.length === 0) {
      score -= 0.5;
    }

    scored.push({
      agentId: rec.agentId,
      agentName: rec.name,
      score,
      matchedTerms: Array.from(new Set(matchedTerms)).slice(0, 6),
      availability: rec.availability,
    });
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const anyEnabled = registry.find((r) => r.enabled) ?? registry[0];
    return {
      selectedAgentId: anyEnabled?.agentId ?? 'manager',
      score: 0,
      rationale: 'No non-excluded enabled agents matched; defaulted cleanly.',
      candidates: [],
    };
  }

  const best = scored[0];
  const fallback = scored.find((c) => c.agentId !== best.agentId);

  const rationale =
    best.matchedTerms.length > 0
      ? `Capability match (${best.matchedTerms.slice(0, 3).join(', ')}) selected ${best.agentName} (score ${best.score.toFixed(1)}).`
      : `Selected ${best.agentName} as highest-availability module for this subtask.`;

  return {
    selectedAgentId: best.agentId,
    fallbackAgentId: fallback?.agentId,
    score: best.score,
    rationale,
    candidates: scored.slice(0, 5),
  };
}
