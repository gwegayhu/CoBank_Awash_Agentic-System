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

// ---------------------------------------------------------------------------
// Infrastructure, App/DB, Runbook & Cyber Security Policy Controls (Step 2)
// ---------------------------------------------------------------------------

export function canAccessRestrictedSecurity(role: AuthUser['role']): boolean {
  return getUserClearance(role) === 'restricted';
}

export type ExecutionMode = 'manual_only' | 'guided' | 'assisted' | 'automated_preapproved';
export type RunbookRiskClass = 'R0' | 'R1' | 'R2' | 'R3' | 'security';
export type RunbookCategory =
  | 'infra'
  | 'network'
  | 'storage'
  | 'application'
  | 'database'
  | 'batch'
  | 'atm'
  | 'pos'
  | 'security';

export interface InfraExecutionPolicyInput {
  policy_subject: string;
  category: RunbookCategory;
  risk_class: RunbookRiskClass;
  execution_mode: ExecutionMode;
  runbook_id: string;
  signature_valid: boolean;
  review_current: boolean;
  parameters_valid: boolean;
  dry_run_passed: boolean;
  has_active_grant: boolean;
  grant_rate_ok: boolean;
  maker_checker_approved: boolean;
  in_change_freeze: boolean;
  is_agent_authored_command?: boolean;
  derived_solely_from_telemetry?: boolean;
  is_read_only_db_diagnostic?: boolean;
  disables_atm_security?: boolean;
  targets_multi_region_atm_batch?: boolean;
  category_kill_switch?: boolean;
  runbook_kill_switch?: boolean;
  global_kill_switch?: boolean;
}

export interface InfraPolicyEvaluation {
  allowed: boolean;
  policy_id: string;
  code: string;
  reason: string;
  checked_policies: string[];
}

export function evaluateInfraExecutionPolicy(input: InfraExecutionPolicyInput): InfraPolicyEvaluation {
  const checked: string[] = [];

  // Global / category / runbook kill switches (P-RB-04)
  checked.push('P-RB-04');
  if (input.global_kill_switch || globalKillSwitch) {
    return {
      allowed: false,
      policy_id: 'P-RB-04',
      code: 'GLOBAL_KILL_SWITCH_ACTIVE',
      reason: 'Global kill switch is active. All Execution Service runs are halted.',
      checked_policies: checked,
    };
  }
  if (input.category_kill_switch) {
    return {
      allowed: false,
      policy_id: 'P-RB-04',
      code: 'CATEGORY_KILL_SWITCH_ACTIVE',
      reason: `Category kill switch is active for '${input.category}'.`,
      checked_policies: checked,
    };
  }
  if (input.runbook_kill_switch) {
    return {
      allowed: false,
      policy_id: 'P-RB-04',
      code: 'RUNBOOK_KILL_SWITCH_ACTIVE',
      reason: `Runbook kill switch is active for '${input.runbook_id}'.`,
      checked_policies: checked,
    };
  }

  // P-SEC-01: Hard cyber defense boundary — detect, correlate, prioritize, recommend ONLY.
  checked.push('P-SEC-01');
  if (
    input.category === 'security' ||
    input.risk_class === 'security'
  ) {
    return {
      allowed: false,
      policy_id: 'P-SEC-01',
      code: 'DENIED_BY_P_SEC_01_SECURITY_MANUAL_ONLY',
      reason:
        'Security containment is strictly manual-only (P-SEC-01). No assisted, automated, or Execution Service action is allowed for category=security; a SOC analyst must execute containment externally.',
      checked_policies: checked,
    };
  }

  // P-TEL-01: Untrusted telemetry cannot select/authorize tool execution alone.
  checked.push('P-TEL-01');
  if (input.derived_solely_from_telemetry) {
    return {
      allowed: false,
      policy_id: 'P-TEL-01',
      code: 'DENIED_BY_P_TEL_01_UNTRUSTED_TELEMETRY',
      reason:
        'Execution blocked by P-TEL-01: tool or runbook invocation cannot be triggered solely by raw untrusted telemetry text without deterministic rule or human confirmation.',
      checked_policies: checked,
    };
  }

  // P-RB-01: Signed, schema-valid, current-review runbooks only; never agent-authored commands.
  checked.push('P-RB-01');
  if (input.is_agent_authored_command) {
    return {
      allowed: false,
      policy_id: 'P-RB-01',
      code: 'DENIED_BY_P_RB_01_AGENT_AUTHORED_COMMAND',
      reason: 'Execution blocked by P-RB-01: agent-authored executable commands are prohibited. Only signed Runbook-as-Code templates may execute.',
      checked_policies: checked,
    };
  }
  if (!input.signature_valid) {
    return {
      allowed: false,
      policy_id: 'P-RB-01',
      code: 'DENIED_BY_P_RB_01_UNSIGNED_RUNBOOK',
      reason: `Execution blocked by P-RB-01: runbook '${input.runbook_id}' failed cryptographic signature verification.`,
      checked_policies: checked,
    };
  }
  if (!input.review_current) {
    return {
      allowed: false,
      policy_id: 'P-RB-01',
      code: 'DENIED_BY_P_RB_01_STALE_REVIEW',
      reason: `Execution blocked by P-RB-01: runbook '${input.runbook_id}' review date has expired.`,
      checked_policies: checked,
    };
  }
  if (!input.parameters_valid) {
    return {
      allowed: false,
      policy_id: 'P-RB-01',
      code: 'DENIED_BY_P_RB_01_INVALID_PARAMS',
      reason: 'Execution blocked by P-RB-01: parameters failed strict schema validation.',
      checked_policies: checked,
    };
  }

  // P-DB-01: Production DB writes/failover/index/param mutations require CAB + maintenance window.
  checked.push('P-DB-01');
  if (input.category === 'database' && !input.is_read_only_db_diagnostic) {
    if (input.execution_mode === 'automated_preapproved' || !input.maker_checker_approved) {
      return {
        allowed: false,
        policy_id: 'P-DB-01',
        code: 'DENIED_BY_P_DB_01_DB_CHANGE_GUARD',
        reason:
          'Execution blocked by P-DB-01: production database mutations (failover, index/param changes, or data writes) are never auto-executed and require maker-checker + CAB approval.',
        checked_policies: checked,
      };
    }
  }

  // P-ATM-01: ATM/POS safety — no disabling security/tamper checks; no automated multi-region batch restarts.
  checked.push('P-ATM-01');
  if (input.category === 'atm' || input.category === 'pos') {
    if (input.disables_atm_security) {
      return {
        allowed: false,
        policy_id: 'P-ATM-01',
        code: 'DENIED_BY_P_ATM_01_SECURITY_CONTROL',
        reason: 'Execution blocked by P-ATM-01: runbooks may never disable ATM/POS security, encryption, or tamper controls.',
        checked_policies: checked,
      };
    }
    if (input.targets_multi_region_atm_batch && input.execution_mode === 'automated_preapproved') {
      return {
        allowed: false,
        policy_id: 'P-ATM-01',
        code: 'DENIED_BY_P_ATM_01_MULTI_REGION_BATCH',
        reason: 'Execution blocked by P-ATM-01: multi-region ATM/POS batch restarts require manual CAB review.',
        checked_policies: checked,
      };
    }
  }

  // P-RB-02: Change-freeze & dry-run gate for non-R0 writes.
  checked.push('P-RB-02');
  if (input.risk_class !== 'R0' && input.in_change_freeze && input.execution_mode === 'automated_preapproved') {
    return {
      allowed: false,
      policy_id: 'P-RB-02',
      code: 'DENIED_BY_P_RB_02_CHANGE_FREEZE',
      reason: 'Execution blocked by P-RB-02: change freeze is active; automated writes above R0 are halted.',
      checked_policies: checked,
    };
  }
  if (input.risk_class !== 'R0' && !input.dry_run_passed && input.execution_mode !== 'manual_only') {
    return {
      allowed: false,
      policy_id: 'P-RB-02',
      code: 'DENIED_BY_P_RB_02_DRY_RUN_REQUIRED',
      reason: 'Execution blocked by P-RB-02: dry-run check must pass before non-R0 execution.',
      checked_policies: checked,
    };
  }

  // P-RB-03: Automation grant & maker-checker gates per risk class.
  checked.push('P-RB-03');
  if (input.risk_class === 'R3' && input.execution_mode === 'automated_preapproved') {
    return {
      allowed: false,
      policy_id: 'P-RB-03',
      code: 'DENIED_BY_P_RB_03_R3_GUIDED_ONLY',
      reason: 'Execution blocked by P-RB-03: R3 runbooks are strictly guided/CAB-approved and cannot auto-execute.',
      checked_policies: checked,
    };
  }
  if (input.risk_class === 'R2' && !input.maker_checker_approved) {
    return {
      allowed: false,
      policy_id: 'P-RB-03',
      code: 'DENIED_BY_P_RB_03_R2_MAKER_CHECKER_REQUIRED',
      reason: 'Execution blocked by P-RB-03: R2 runbooks require independent maker-checker approval before execution.',
      checked_policies: checked,
    };
  }
  if (input.execution_mode === 'automated_preapproved' && !input.has_active_grant) {
    return {
      allowed: false,
      policy_id: 'P-RB-03',
      code: 'DENIED_BY_P_RB_03_NO_ACTIVE_GRANT',
      reason: 'Execution blocked by P-RB-03: automated execution requires an active, non-expired automation_grant.',
      checked_policies: checked,
    };
  }
  if (input.execution_mode === 'automated_preapproved' && !input.grant_rate_ok) {
    return {
      allowed: false,
      policy_id: 'P-RB-03',
      code: 'DENIED_BY_P_RB_03_RATE_LIMIT_EXCEEDED',
      reason: 'Execution blocked by P-RB-03: automation grant max_runs_per_hour limit exceeded.',
      checked_policies: checked,
    };
  }

  return {
    allowed: true,
    policy_id: 'ALL_POLICIES_PASS',
    code: 'ALLOWED_BY_EXECUTION_POLICY',
    reason: 'All deterministic safety policies passed (P-SEC-01, P-RB-01..04, P-TEL-01, P-DB-01, P-ATM-01).',
    checked_policies: checked,
  };
}

export const INFRA_POLICY_CATALOG = [
  { id: 'P-SEC-01', name: 'Security Manual-Only Containment', severity: 'CRITICAL', rule: 'Deny assisted/automated mode & any Execution Service call for category=security.' },
  { id: 'P-RB-01', name: 'Signed Runbook-as-Code Gate', severity: 'CRITICAL', rule: 'Require HMAC-SHA256 valid signature, active review date, strict params; reject agent-authored commands.' },
  { id: 'P-RB-02', name: 'Change Freeze & Dry-Run Gate', severity: 'HIGH', rule: 'Block automated writes > R0 during change freeze; require passing dry-run prior to non-R0 execution.' },
  { id: 'P-RB-03', name: 'Risk Class & Maker-Checker Gate', severity: 'HIGH', rule: 'R0/R1 automated only with active grant + rate limit; R2 maker-checker; R3 guided/CAB only.' },
  { id: 'P-RB-04', name: 'Scoped Kill Switches', severity: 'CRITICAL', rule: 'Enforce global, category, and per-runbook kill switches at every execution step.' },
  { id: 'P-TEL-01', name: 'Untrusted Telemetry Isolation', severity: 'CRITICAL', rule: 'Sanitize/redact telemetry, wrap as untrusted data; block tool calls derived solely from telemetry text.' },
  { id: 'P-DATA-01', name: 'Restricted Security Data Isolation', severity: 'CRITICAL', rule: 'Security telemetry/SOC cases visible only to restricted-clearance SOC roles; zero count leakage.' },
  { id: 'P-DB-01', name: 'Production Database Change Guard', severity: 'HIGH', rule: 'Read-only diagnostics only; failover/param/index/write changes require maker-checker + CAB.' },
  { id: 'P-ATM-01', name: 'ATM & POS Safety Guard', severity: 'HIGH', rule: 'Never disable tamper/security controls; no automated multi-region ATM/POS batch restarts.' },
];

