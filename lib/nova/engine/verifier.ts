import {
  VerificationReportSchema,
  type ConflictFinding,
  type MissionSubtask,
  type VerificationReport,
} from './schemas';

/* ---------- MODULE 15: OUTPUT VERIFICATION ---------- */

function extractKeyObjectiveTerms(objective: string): string[] {
  const stopWords = new Set([
    'about',
    'after',
    'also',
    'build',
    'create',
    'design',
    'from',
    'have',
    'into',
    'make',
    'more',
    'must',
    'need',
    'please',
    'should',
    'that',
    'their',
    'then',
    'there',
    'these',
    'this',
    'with',
    'your',
  ]);
  return Array.from(
    new Set(
      objective
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !stopWords.has(w)),
    ),
  ).slice(0, 10);
}

/**
 * Deterministic verification against mission acceptance criteria:
 * 1. Required subtasks completed without unresolved failures.
 * 2. Consolidated deliverable covers key objective terms and substance.
 * 3. No unresolved high-severity cross-agent contradictions.
 * 4. No leaked secret patterns or empty placeholder responses.
 */
export function verifyMissionDeterministically(params: {
  objective: string;
  subtasks: MissionSubtask[];
  consolidatedOutput: string;
  conflicts: ConflictFinding[];
}): VerificationReport {
  const completedCount = params.subtasks.filter(
    (s) => s.status === 'completed',
  ).length;
  const failedCount = params.subtasks.filter(
    (s) => s.status === 'failed' || s.status === 'blocked',
  ).length;
  const totalCount = params.subtasks.length;

  const trimmedOutput = params.consolidatedOutput.trim();
  const outputLower = trimmedOutput.toLowerCase();
  const keyTerms = extractKeyObjectiveTerms(params.objective);
  const matchedTerms = keyTerms.filter((t) => outputLower.includes(t));
  const termCoverage =
    keyTerms.length > 0 ? matchedTerms.length / keyTerms.length : 1;

  const hasHighConflicts = params.conflicts.some((c) => c.severity === 'high');
  const hasAllCompleted = failedCount === 0 && completedCount === totalCount && totalCount > 0;
  const hasSubstantiveOutput = trimmedOutput.length >= 40;
  const hasNoLeakMarkers = !/(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z\-_]{20,})/.test(
    trimmedOutput,
  );

  const criteriaChecks = [
    {
      criterion: 'Subtask Completion Coverage',
      passed: hasAllCompleted,
      evidence: `${completedCount}/${totalCount} subtasks completed (${failedCount} failed/blocked).`,
    },
    {
      criterion: 'Objective Keyword & Requirement Alignment',
      passed: termCoverage >= 0.45 && hasSubstantiveOutput,
      evidence: `Matched ${matchedTerms.length}/${Math.max(1, keyTerms.length)} objective terms; deliverable length ${trimmedOutput.length} chars.`,
    },
    {
      criterion: 'Cross-Agent Consistency (Conflict Check)',
      passed: !hasHighConflicts,
      evidence:
        params.conflicts.length === 0
          ? 'No contradictions detected across agent outputs.'
          : `${params.conflicts.length} conflict(s) flagged (${hasHighConflicts ? 'high-severity requires reconciliation' : 'non-blocking'}).`,
    },
    {
      criterion: 'Secret & Safety Hygiene',
      passed: hasNoLeakMarkers,
      evidence: hasNoLeakMarkers
        ? 'No raw credential signatures detected in consolidated output.'
        : 'Potential credential pattern detected; redaction required.',
    },
  ];

  const gaps: string[] = [];
  if (!hasAllCompleted) {
    gaps.push(`${failedCount} subtask(s) did not complete.`);
  }
  if (termCoverage < 0.45 || !hasSubstantiveOutput) {
    gaps.push('Consolidated deliverable lacks sufficient objective term coverage or depth.');
  }
  if (hasHighConflicts) {
    gaps.push('High-severity contradiction between specialist outputs needs reconciliation.');
  }
  if (!hasNoLeakMarkers) {
    gaps.push('Credential hygiene check flagged sensitive token pattern.');
  }

  const passedCount = criteriaChecks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / criteriaChecks.length) * 100);

  let status: VerificationReport['status'] = 'passed';
  if (completedCount === 0 || !hasNoLeakMarkers) {
    status = 'failed';
  } else if (gaps.length > 0) {
    status = 'needs_replan';
  }

  return VerificationReportSchema.parse({
    status,
    score,
    summary:
      status === 'passed'
        ? `Verification passed (${score}/100): all ${completedCount} subtask outputs align with mission objective without high-severity conflicts.`
        : `Verification ${status === 'needs_replan' ? 'requested replanning' : 'failed'} (${score}/100): ${gaps.join(' ')}`,
    criteriaChecks,
    gaps,
    conflictsDetected: params.conflicts,
    verifiedAt: new Date().toISOString(),
    verifierMode: 'deterministic-verifier',
  });
}
