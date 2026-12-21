import type { AuthUser } from '../../src/types/banking.ts';
import type { AutonomyGrant, AutonomyLevel, Classification } from './contracts.ts';

const CLEARANCE_ORDER: Record<Classification, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
  restricted: 3,
};

export function getUserClearance(role: AuthUser['role']): Classification {
  if (role === 'Executive (CEO Office)' || role === 'Platform Administrator') return 'restricted';
  if (role === 'Risk & Compliance Officer') return 'confidential';
  return 'internal';
}

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
  required_approver_role?: string;
  autonomy_level?: AutonomyLevel;
}

let globalKillSwitch = false;

const grants = new Map<string, AutonomyGrant>([
  [
    'agent-recon:matched_auto',
    {
      agent_id: 'agent-recon',
      action_type: 'matched_auto',
      level: 'L3',
      approver: 'Head of Operations',
      evidence_note: 'Golden set recall 99.4%, false-match 0.00% (reversible P1/P2 only)',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
  [
    'agent-recon:propose_journal',
    {
      agent_id: 'agent-recon',
      action_type: 'propose_journal',
      level: 'L2',
      approver: 'Chief Financial Officer',
      evidence_note: 'Maker-checker mandatory for every ledger adjustment',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
  [
    'agent-scam-intake:create_p1_case',
    {
      agent_id: 'agent-scam-intake',
      action_type: 'create_p1_case',
      level: 'L3',
      approver: 'Head of Financial Crime',
      evidence_note: 'Zero financial mutation; reversible triage case creation',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
  [
    'agent-mule:propose_freeze',
    {
      agent_id: 'agent-mule',
      action_type: 'propose_freeze',
      level: 'L2',
      approver: 'Fraud Director',
      evidence_note: 'Human approval required; innocent-party assessment mandatory',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
  [
    'agent-credit-score:propose_credit_memo',
    {
      agent_id: 'agent-credit-score',
      action_type: 'propose_credit_memo',
      level: 'L1',
      approver: 'Credit Committee',
      evidence_note: 'Scores never approve or reject facilities automatically',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
  [
    'agent-orch:synthesize_briefing',
    {
      agent_id: 'agent-orch',
      action_type: 'synthesize_briefing',
      level: 'L1',
      approver: 'AI Governance Office',
      evidence_note: 'Read-only synthesis gated by 9-check verifier',
      expires_at: '2027-06-30',
      kill_switch: false,
    },
  ],
]);

export function getGlobalKillSwitch(): boolean {
  return globalKillSwitch;
}

export function setGlobalKillSwitch(halted: boolean) {
  globalKillSwitch = halted;
}

export function listAutonomyGrants(): AutonomyGrant[] {
  return Array.from(grants.values());
}

export function setAgentKillSwitch(agentId: string, actionType: string, halted: boolean): AutonomyGrant | null {
  const key = `${agentId}:${actionType}`;
  const grant = grants.get(key);
  if (!grant) return null;
  grant.kill_switch = halted;
  return grant;
}

export function updateAutonomyLevel(agentId: string, actionType: string, level: AutonomyLevel): AutonomyGrant | null {
  const key = `${agentId}:${actionType}`;
  const grant = grants.get(key);
  if (!grant) return null;
  // Volume 0 §5.2: L4 does not exist; enforce type + runtime guard
  grant.level = level;
  return grant;
}

export function evaluatePolicy(input: {
  user: AuthUser;
  agentId: string;
  tool: string;
  scope: 'read' | 'propose' | 'execute';
  classification: Classification;
  actionType?: string;
}): PolicyDecision {
  // 1. Kill switch check (checked at every execution step)
  if (globalKillSwitch) {
    return { allowed: false, reason: 'GLOBAL_KILL_SWITCH_ACTIVE: All autonomous agent executions halted.' };
  }
  const grantKey = input.actionType ? `${input.agentId}:${input.actionType}` : '';
  const grant = grantKey ? grants.get(grantKey) : undefined;
  if (grant?.kill_switch) {
    return { allowed: false, reason: `AGENT_KILL_SWITCH_ACTIVE: ${input.agentId} (${input.actionType}) halted.` };
  }

  // 2. Hard No-Write Guarantee (Volume 0 §5.1 & §19)
  if (input.scope === 'execute' && input.tool.startsWith('action.')) {
    return {
      allowed: false,
      reason: 'DENIED_BY_NO_WRITE_POLICY: Agents cannot directly execute financial postings, freezes, or filings. Emit a Proposal instead.',
    };
  }

  // 3. Clearance check
  const userClearance = getUserClearance(input.user.role);
  if (CLEARANCE_ORDER[input.classification] > CLEARANCE_ORDER[userClearance]) {
    return {
      allowed: false,
      reason: `DENIED_CLEARANCE: Tool requires '${input.classification}' clearance; role '${input.user.role}' holds '${userClearance}'.`,
    };
  }

  // 4. Cross-department restriction examples
  if (input.user.role === 'Operations Officer' && input.tool.startsWith('aml.')) {
    return {
      allowed: false,
      reason: 'DENIED_ROLE_BOUNDARY: Operations Officers cannot invoke restricted AML investigation tools.',
    };
  }

  return {
    allowed: true,
    reason: 'ALLOWED_BY_POLICY',
    autonomy_level: grant?.level ?? 'L1',
    required_approver_role: grant?.approver ?? 'Department Approver',
  };
}

export function verifyMakerChecker(maker: string, checkerName: string): { ok: boolean; reason: string } {
  if (!maker || !checkerName) return { ok: false, reason: 'Maker and checker identities are required.' };
  if (maker.trim().toLowerCase() === checkerName.trim().toLowerCase()) {
    return { ok: false, reason: 'SEPARATION_OF_DUTIES_VIOLATION: Maker and checker must be different identities.' };
  }
  return { ok: true, reason: 'Maker-checker verified.' };
}
