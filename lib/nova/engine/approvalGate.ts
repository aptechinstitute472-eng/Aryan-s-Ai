import type {MissionSubtask} from './schemas';

/* ---------- MODULE 19: APPROVAL GATES ---------- */

export interface SensitiveActionMatch {
  isSensitive: boolean;
  reason?: string;
}

const SENSITIVE_PATTERNS: Array<{pattern: RegExp; reason: string}> = [
  {
    pattern: /\b(drop table|truncate|delete all|rm -rf|wipe database|purge data|destroy)\b/i,
    reason: 'Destructive data or storage mutation detected.',
  },
  {
    pattern: /\b(deploy to production|push to prod|publish live|release to prod|production deployment)\b/i,
    reason: 'Production deployment or live release action detected.',
  },
  {
    pattern: /\b(send email|broadcast email|trigger webhook|post to slack|charge card|stripe payment|refund|transfer funds|billing)\b/i,
    reason: 'External outbound communication or financial mutation detected.',
  },
  {
    pattern: /\b(rotate keys|revoke token|modify auth|change permissions|disable firewall|grant admin)\b/i,
    reason: 'Security policy, credential, or permission modification detected.',
  },
];

export function detectSensitiveAction(text: string): SensitiveActionMatch {
  const clean = text.trim();
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.pattern.test(clean)) {
      return {isSensitive: true, reason: rule.reason};
    }
  }
  return {isSensitive: false};
}

export function requiresUserApproval(
  subtask: MissionSubtask,
  enforceApprovalGates: boolean,
): boolean {
  if (!enforceApprovalGates) return false;
  if (!subtask.sensitiveAction) return false;
  if (subtask.approvalStatus === 'not_required') return false;
  return subtask.approvalStatus !== 'approved';
}

export function approveSubtaskGate(
  subtasks: MissionSubtask[],
  subtaskId: string,
): MissionSubtask[] {
  return subtasks.map((s) =>
    s.id === subtaskId
      ? {
          ...s,
          approvalStatus: 'approved',
          status: s.status === 'awaiting_approval' ? 'pending' : s.status,
          errorMessage: undefined,
        }
      : s,
  );
}

export function rejectSubtaskGate(
  subtasks: MissionSubtask[],
  subtaskId: string,
  reason = 'Rejected at user approval gate.',
): MissionSubtask[] {
  return subtasks.map((s) =>
    s.id === subtaskId
      ? {
          ...s,
          approvalStatus: 'rejected',
          status: 'cancelled',
          errorMessage: reason,
        }
      : s,
  );
}
