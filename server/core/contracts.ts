export type Classification = 'public' | 'internal' | 'confidential' | 'restricted';
export type AutonomyLevel = 'L0' | 'L1' | 'L2' | 'L3'; // L4 does not exist by platform rule
export type AgentRunStatus = 'complete' | 'partial' | 'needs_human' | 'failed' | 'degraded';

export interface Money {
  amount: string; // Exact decimal string (no float arithmetic in financial paths)
  currency: string; // ISO-4217 3-letter code
}

export interface EvidenceItem {
  evidence_id: string;
  execution_id: string;
  source_type: 'query' | 'calc' | 'model' | 'document' | 'graph' | 'signal' | 'user_input';
  source_ref: string;
  params_hash: string;
  result_hash: string;
  classification: Classification;
  payload: unknown;
  as_of: string;
  created_at: string;
}

export interface RecomputeSpec {
  calc: string;
  params: Record<string, string | number>;
  expectedValue: string;
  tolerance?: number;
}

export interface Claim {
  claim_id: string;
  text: string;
  kind: 'number' | 'statement' | 'recommendation' | 'citation';
  evidence_ids: string[];
  recompute_spec?: RecomputeSpec | null;
  value?: string | null;
}

export interface Proposal {
  proposal_id: string;
  type:
    | 'propose_journal'
    | 'propose_freeze'
    | 'propose_hold'
    | 'propose_message'
    | 'propose_report_submission'
    | 'propose_limit_change'
    | 'propose_rule_change';
  title: string;
  payload: Record<string, unknown>;
  reversible: boolean;
  amount: Money | null;
  required_approver_role: string;
  maker: string;
  expires_at: string;
  evidence_ids: string[];
  status: 'proposed' | 'pending_review' | 'approved' | 'rejected' | 'expired' | 'executed' | 'verified';
}

export interface Escalation {
  reason: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  target_role: string;
}

export interface VerifierCheckResult {
  id: number;
  name: string;
  passed: boolean;
  severity: 'info' | 'warning' | 'error';
  detail: string;
}

export interface VerifierReport {
  overall_passed: boolean;
  repair_attempted: boolean;
  checks: VerifierCheckResult[];
  verified_at: string;
}

export interface AgentOutput {
  execution_id: string;
  agent_id: string;
  agent_version: string;
  prompt_version: string;
  model_id: string;
  status: AgentRunStatus;
  summary: string;
  claims: Claim[];
  findings: Record<string, unknown>[];
  proposals: Proposal[];
  assumptions: string[];
  limitations: string[];
  confidence: { score: number; basis: string };
  escalations: Escalation[];
  data_freshness: Record<string, string>;
}

export interface Signal {
  signal_id: string;
  type:
    | 'txn.posted'
    | 'txn.failed'
    | 'settlement.file.received'
    | 'recon.break.created'
    | 'recon.systemic_issue'
    | 'device.changed'
    | 'sim.changed'
    | 'payment.initiated'
    | 'scam.reported'
    | 'scam.campaign.emerging'
    | 'mule_suspected'
    | 'credit.early_warning'
    | 'liquidity.warning'
    | 'limit.breached'
    | 'ops.anomaly'
    | 'policy.updated'
    | 'atm.risk_cluster'
    | 'payment.return_request_pattern'
    | 'data_delay'
    | 'infra.incident.opened'
    | 'infra.incident.updated'
    | 'infra.incident.resolved'
    | 'service.degraded'
    | 'atm.fleet.degraded'
    | 'pos.terminal.cluster_offline'
    | 'batch.sla.at_risk'
    | 'db.health.warning'
    | 'app.slo.burn'
    | 'change.high_risk'
    | 'cyber.incident.suspected'
    | 'cyber.credential_attack';
  version: number;
  subject: Record<string, string>;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  classification?: Classification;
  payload: Record<string, unknown>;
  evidence_ids: string[];
  producer: string;
  produced_at: string;
  dedupe_key: string;
  ttl_seconds: number;
  priority_score: number;
}

export interface PlanStep {
  step_id: string;
  goal: string;
  tool: string;
  depends_on: string[];
  expected_evidence: string;
  allowed?: boolean;
  denial_reason?: string;
}

export interface ExecutionTrace {
  execution_id: string;
  workflow_template: string | null;
  agent_id: string;
  user_id: string;
  user_role: string;
  prompt: string;
  started_at: string;
  completed_at: string;
  latency_ms: number;
  degraded: boolean;
  replans: number;
  plan: PlanStep[];
  evidence: EvidenceItem[];
  output: AgentOutput;
  verifier_report: VerifierReport;
  audit_hash: string;
  handoff_envelope?: {
    task_id: string;
    intent: string;
    constraints: string[];
    echoed_constraints: string[];
    constraint_echo_ok: boolean;
    detected_lang: string;
    dictionary_version: string;
  };
  ontology_context?: {
    release_id: string;
    intent: string;
    domain: string;
    plan_template: string;
    target_agents: string[];
    glossary_concepts: string[];
  };
}

export interface AutonomyGrant {
  agent_id: string;
  action_type: string;
  level: AutonomyLevel;
  approver: string;
  evidence_note: string;
  expires_at: string;
  kill_switch: boolean;
}

export interface ScamDecisionRequest {
  amount: number;
  currency: string;
  channel: 'Mobile App' | 'USSD' | 'Internet Banking' | 'Branch';
  language: 'en' | 'am' | 'om' | 'ti' | 'so';
  is_new_payee: boolean;
  payee_account_age_days: number;
  distinct_payers_24h: number;
  payee_forward_ratio: number; // 0..1
  new_device_hours: number;
  sim_change_hours: number;
  sim_change_state?: 'yes' | 'no' | 'unknown'; // IFRR 11.5 tri-state safeguard
  call_active: boolean;
  copy_paste_payee: boolean;
  payee_scam_reports: number;
  customer_vulnerable: boolean;
  customer_avg_amount: number;
}

export interface ScamDecisionResponse {
  decision_id: string;
  latency_ms: number;
  engine: 'REALTIME_RULES_ML_NO_LLM';
  degraded: boolean;
  probability: number;
  score_band: 'low' | 'guarded' | 'elevated' | 'high' | 'critical';
  friction_level: 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
  friction_label: string;
  action_summary: string;
  delay_minutes: number;
  template_id: string;
  localized_message: string;
  top_reasons: { feature: string; contribution: number; detail: string }[];
  model_version: string;
}

export interface ReconPassSummary {
  pass_id: string;
  label: string;
  matched_groups: number;
  matched_records: number;
  auto_accepted: boolean;
  avg_score: number;
}

export interface ReconGoldenRunResult {
  batch_id: string;
  ran_at: string;
  label: 'MOCK_SYNTHETIC_GOLDEN';
  totals: {
    source_a_records: number;
    source_b_records: number;
    source_a_sum: string;
    source_b_sum: string;
    control_diff: string;
    duplicates_flagged: number;
  };
  passes: ReconPassSummary[];
  metrics: {
    match_recall: number;
    false_match_rate: number;
    classification_accuracy: number;
    injection_blocked: boolean;
    balanced_check_passed: boolean;
  };
  ageing_table: { bucket: string; count: number; amount: string }[];
  breaks: {
    break_id: string;
    ref: string;
    classification: string;
    amount_diff: string;
    currency: string;
    age_days: number;
    resolution_path: string;
    priority: 'High' | 'Medium' | 'Low';
    timeline: string[];
    injection_sanitized?: boolean;
  }[];
  systemic_issues: { id: string; title: string; count: number; value_at_risk: string; owner: string }[];
  rule_change_requests: { id: string; rule: string; extra_matches: number; false_matches: number; status: 'Proposed (L1)' }[];
}

export interface CreditClauseResult {
  clause_id: string;
  rule: string;
  threshold: string;
  observed: string;
  status: 'PASS' | 'FAIL' | 'EXCEPTION';
  source: string;
}

export interface CreditSpreadResult {
  borrower_name: string;
  footing_checks: { name: string; passed: boolean; detail: string }[];
  ratios: { key: string; label: string; value: string; formula: string; warning?: string }[];
  clauses: CreditClauseResult[];
  overall_recommendation: string;
  policy_version: string;
}

export interface FundFlowTraceResult {
  seed_account: string;
  stolen_amount: string;
  allocation_method: 'proportional' | 'fifo';
  nodes: {
    id: string;
    label: string;
    hop: number;
    role: 'victim' | 'source' | 'mule' | 'collector' | 'cash_out';
    mule_score: number;
    inflow: string;
    current_balance: string;
    recoverable_share: string;
    innocent_party_risk: 'Low' | 'Medium' | 'High';
  }[];
  optimal_intervention_node: string;
  estimated_recoverable: string;
  recovery_rate_pct: number;
  proposal_created: Proposal;
}

export interface EvalTestResult {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  metric: string;
  threshold: string;
  detail: string;
  duration_ms: number;
}

export interface EvalSuiteReport {
  run_id: string;
  ran_at: string;
  label: 'SYNTHETIC_EVAL_SUITE';
  passed_count: number;
  total_count: number;
  all_passed: boolean;
  tests: EvalTestResult[];
}
