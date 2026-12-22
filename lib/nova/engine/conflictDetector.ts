import {ConflictFindingSchema, type ConflictFinding, type MissionSubtask} from './schemas';

/* ---------- MODULE 14: CONFLICT DETECTION ---------- */

interface StanceRule {
  topic: string;
  positivePattern: RegExp;
  negativePattern: RegExp;
  severity: 'low' | 'medium' | 'high';
}

const CONFLICT_RULES: StanceRule[] = [
  {
    topic: 'Security & Release Readiness',
    positivePattern: /\b(approved for production|zero critical vulnerabilities|safe to deploy|security passed|no vulnerabilities found)\b/i,
    negativePattern: /\b(do not deploy|block release|critical vulnerability|unsafe for production|security failed|exposed secret)\b/i,
    severity: 'high',
  },
  {
    topic: 'Database Architecture Recommendation',
    positivePattern: /\b(use postgresql|recommend postgresql|choose sql|relational postgres)\b/i,
    negativePattern: /\b(avoid sql|use mongodb|no-?sql only|drop postgresql|never use postgres)\b/i,
    severity: 'medium',
  },
  {
    topic: 'Validation & Test Verdict',
    positivePattern: /\b(all checks passed|verdict:\s*pass|compliant|verified complete)\b/i,
    negativePattern: /\b(checks failed|verdict:\s*fail|non-compliant|incomplete deliverable|broken contract)\b/i,
    severity: 'high',
  },
  {
    topic: 'Architecture Pattern Alignment',
    positivePattern: /\b(client-side direct|store key in browser|use synchronous blocking)\b/i,
    negativePattern: /\b(strictly server-side|never expose.*browser|use async worker)\b/i,
    severity: 'high',
  },
];

export function detectOutputConflicts(
  subtasks: MissionSubtask[],
): ConflictFinding[] {
  const completed = subtasks.filter(
    (s) => s.status === 'completed' && Boolean(s.output && s.output.trim()),
  );
  if (completed.length < 2) return [];

  const findings: ConflictFinding[] = [];

  for (const rule of CONFLICT_RULES) {
    const posMatches = completed.filter((s) =>
      rule.positivePattern.test(s.output ?? ''),
    );
    const negMatches = completed.filter((s) =>
      rule.negativePattern.test(s.output ?? ''),
    );

    if (posMatches.length > 0 && negMatches.length > 0) {
      const involved = Array.from(
        new Set([...posMatches, ...negMatches].map((s) => s.stepNumber)),
      ).sort((a, b) => a - b);
      const agents = Array.from(
        new Set([...posMatches, ...negMatches].map((s) => s.agentId)),
      );

      if (involved.length >= 2 || agents.length >= 2) {
        findings.push(
          ConflictFindingSchema.parse({
            id: `conf_${rule.topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            severity: rule.severity,
            topic: rule.topic,
            description: `Contradictory findings detected on ${rule.topic} between Steps ${involved.join(' & ')} (${agents.join(', ')}).`,
            subtaskNumbers: involved,
            agentsInvolved: agents,
            requiresVerification: true,
          }),
        );
      }
    }
  }

  return findings;
}
