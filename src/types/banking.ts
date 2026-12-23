export type NavRoute =
  | 'executive'
  | 'operations'
  | 'financial'
  | 'risk'
  | 'fraud'
  | 'scam'
  | 'customer'
  | 'credit'
  | 'treasury'
  | 'regulatory'
  | 'knowledge'
  | 'strategic'
  | 'copilot'
  | 'agents'
  | 'traces'
  | 'ontology'
  | 'reports'
  | 'infra'
  | 'appdb'
  | 'admin';

export type UserRole =
  | 'Executive (CEO Office)'
  | 'Operations Officer'
  | 'Risk & Compliance Officer'
  | 'Platform Administrator';

export interface AuthUser {
  id: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  department: string;
  title: string;
  avatarUrl: string;
  permissions: string[];
}

export interface AgentRecord {
  id: string;
  name: string;
  domain: string;
  tier: 'orchestrator' | 'lead' | 'specialist';
  parentId: string | null;
  status: 'Running' | 'Waiting' | 'Blocked' | 'Completed' | 'Paused';
  progress: number;
  model: string;
  workspace: string;
  color: 'blue' | 'emerald' | 'violet' | 'rose' | 'amber' | 'cyan';
  description: string;
  purpose: string;
  systemInstructions: string;
  tools: string[];
  approvalRequired: boolean;
  version: string;
  owner: string;
  accuracy: number;
  tasksCompleted: number;
  lastExecutionAt: string;
  dependencies: string[];
}

export interface ReconciliationException {
  id: string;
  ref: string;
  date: string;
  channel: 'T24 ↔ EthSwitch' | 'T24 ↔ CBE Birr' | 'T24 ↔ NBE RTGS' | 'T24 ↔ Nostro' | 'ATM/POS Settlement' | 'GL ↔ Sub-ledger';
  description: string;
  amount: number;
  currency: string;
  type: 'debit' | 'credit';
  account: string;
  suggestedMatchTitle: string;
  suggestedMatchMeta: string;
  matchConfidence: number;
  reason: string;
  reasonDetail: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Review' | 'Approved' | 'Escalated' | 'Resolved';
  assignedTo: string;
  aiAnalysis?: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  timestamp: string;
  channel: 'EthSwitch' | 'Mobile Banking' | 'RTGS' | 'CBE Birr' | 'ATM/POS' | 'Branch' | 'Internet Banking';
  branch: string;
  reference: string;
  amount: number;
  currency: string;
  direction: 'Inbound' | 'Outbound' | 'Internal';
  status: 'Completed' | 'Failed' | 'Flagged' | 'Pending';
  counterparty: string;
  latencyMs: number;
}

export interface FraudAlert {
  id: string;
  caseId: string;
  title: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  amount: number;
  entityName: string;
  accountRef: string;
  pattern: string;
  riskScore: number;
  detectedAt: string;
  status: 'Open' | 'Investigating' | 'Escalated' | 'False Positive' | 'Closed';
  explanation: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  category: 'Credit Policy' | 'NBE Directive' | 'SOP' | 'Risk Framework' | 'Compliance' | 'Operations';
  department: string;
  accessLevel: 'Public' | 'Internal' | 'Confidential';
  version: string;
  freshness: 'Current' | 'Review Due' | 'Superseded';
  updatedAt: string;
  author: string;
  fileType: 'PDF' | 'DOCX' | 'TXT' | 'XLSX' | 'CSV';
  chunkCount: number;
  vectorDim?: number;
  embeddingModel?: string;
  indexedAt?: string;
  sourceFileName?: string;
  fileSizeBytes?: number;
  content: string;
}

export interface ConnectorRecord {
  id: string;
  name: string;
  type: 'Core Banking' | 'Payment Switch' | 'Mobile Wallet' | 'RTGS' | 'Channel' | 'Enterprise';
  mode: 'REST API' | 'ISO 20022' | 'SFTP Batch' | 'Event Stream' | 'Read-Only JDBC';
  status: 'Connected' | 'Simulated' | 'Degraded' | 'Paused';
  recordsSynced: number;
  lastSyncAt: string;
  schedule: string;
  endpointLabel: string;
}

export interface ModuleLicense {
  id: NavRoute;
  name: string;
  category: string;
  enabled: boolean;
  tier: 'Core' | 'Enterprise' | 'Add-on';
  activeAgents: number;
  health: 'Healthy' | 'Warning' | 'Disabled';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  executionId?: string;
  actor: string;
  role: string;
  action: string;
  domain: string;
  target: string;
  outcome: 'Success' | 'Pending Approval' | 'Flagged' | 'Denied';
  detail: string;
  prevHash?: string;
  hash?: string;
}

export interface ReportRecord {
  id: string;
  title: string;
  domain: string;
  format: 'PDF' | 'Excel' | 'CSV';
  generatedBy: string;
  generatedAt: string;
  summary: string;
  content: string;
  status: 'Ready' | 'Pending Review' | 'Approved';
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  agentsInvolved?: string[];
  citations?: string[];
  executionId?: string;
  structuredBars?: { label: string; value: number }[];
  actionHints?: string[];
  requiresApproval?: boolean;
  verifierPassed?: boolean;
  verifierScore?: string;
  evidenceCount?: number;
  ragChunkCount?: number;
  workflowTemplate?: string | null;
  degraded?: boolean;
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'tax_haven' | 'account' | 'high_risk' | 'customer' | 'derived' | 'icu';
  x: number;
  y: number;
  riskScore: number;
  volume: number;
  jurisdiction: string;
  summary: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'incoming' | 'outgoing' | 'internal' | 'relationship';
  label: string;
  amount: number;
  month: number; // 0-11
}

export interface ApprovalItem {
  id: string;
  type: 'Reconciliation Adjustment' | 'Credit Assessment' | 'Fraud Hold' | 'Regulatory Filing' | 'Agent Policy';
  title: string;
  requestedBy: string;
  domain: string;
  amount?: number;
  createdAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  rationale: string;
}

export interface PlatformSnapshot {
  overview: {
    totalTransactionsLabel: string;
    totalTransactionsDelta: string;
    reconciliationRate: number;
    outstandingExceptions: number;
    riskExposureETBB: number;
    roe: number;
    detectionAccuracy: number;
    fraudAlertsCount: number;
    activeInvestigations: number;
    performanceSeries: {
      month: string;
      revenue: number;
      profit: number;
      expenses: number;
      txVolume: number;
      riskIndex: number;
      customers: number;
      efficiency: number;
    }[];
    riskHeatmap: {
      row: string;
      cells: number[];
    }[];
    recentActivities: {
      id: string;
      time: string;
      title: string;
      detail: string;
      tone: 'success' | 'danger' | 'info' | 'warning';
    }[];
  };
  branches: {
    name: string;
    region: string;
    profitability: number;
    revenue: number;
    deposits: number;
    loans: number;
    defaultRate: number;
    customers: number;
    efficiency: number;
  }[];
  treasury: {
    globalCashUSD: number;
    availableCashUSD: number;
    intradayLiquidityUSD: number;
    forecast7dUSD: number;
    entitiesCount: number;
    currencyMix: { name: string; code: string; valueUSD: number; share: number; color: string }[];
    cashForecast: { day: string; projected: number; low: number; high: number }[];
    topEntities: { name: string; currency: string; balanceUSD: number; share: number }[];
    countries: { country: string; balanceUSD: number; share: number }[];
    fxExposure: { currency: string; exposureUSD: number; share: number; trend: number[]; breached?: boolean }[];
    recentTransfers: { date: string; entity: string; type: string; currency: string; amount: string; status: string }[];
    alerts: { title: string; detail: string; time: string; severity: 'warning' | 'danger' | 'info' }[];
  };
  credit: {
    totalLoans: number;
    aumETBB: number;
    avgLoanValue: number;
    avgInterestRate: number;
    avgDTI: number;
    avgLTI: number;
    nplRatio: number;
    byLoanType: { type: string; aumM: number; rate: number }[];
    regionalTable: { region: string; city: string; totalLoans: number; defaultRate: number; aumM: number }[];
    educationSplit: { name: string; value: number; color: string }[];
    byGrade: { grade: string; aumM: number; defaultRate: number }[];
    borrowers: { id: string; name: string; sector: string; region: string; grade: string; amountETB: number; dti: number; status: string; collateralRatio: number }[];
  };
  risk: {
    exposureByRating: { rating: string; amount: number; group: 'prime' | 'medium' | 'high' }[];
    opRiskLoss: { category: string; y2025: number; y2026: number }[];
    liquidityCollateral: { period: string; liquidity: number; collateral: number }[];
    tradingBook: { name: string; value: number; color: string }[];
    ratios: { lcr2025: number; lcr2026: number; nsfr2025: number; nsfr2026: number };
    sovereignExposure: { region: string; code: string; exposureM: number; rating: string }[];
  };
  customers: {
    total: number;
    totalFloatM: number;
    totalDepositsM: number;
    totalLoansM: number;
    totalFeesM: number;
    byIncomeBand: { name: string; value: number; color: string }[];
    byTenure: { name: string; value: number; color: string }[];
    byRiskLevel: { level: string; count: number }[];
    byCity: { city: string; count: number }[];
    bySegmentGender: { segment: string; female: number; male: number }[];
    records: {
      id: string;
      name: string;
      segment: string;
      city: string;
      totalLoans: number;
      totalDeposits: number;
      totalFees: number;
      totalFloat: number;
      riskLevel: number;
      churnRisk: number;
      products: number;
      recommendedAction: string;
    }[];
  };
  financial: {
    niiETBB: number;
    nonInterestIncomeETBB: number;
    operatingExpenseETBB: number;
    costToIncomeRatio: number;
    budgetVariancePct: number;
    forecastNextQtrETBB: number;
    budgetVsActual: { unit: string; budgetM: number; actualM: number; variancePct: number }[];
    productProfitability: { product: string; revenueM: number; costM: number; marginPct: number }[];
  };
  regulatory: {
    directives: {
      id: string;
      code: string;
      title: string;
      effectiveDate: string;
      category: string;
      status: 'Compliant' | 'Action Required' | 'In Review';
      owner: string;
      summary: string;
    }[];
    calendar: { id: string; filing: string; authority: string; dueDate: string; readiness: number; status: 'Submitted' | 'Preparing' | 'Due Soon' }[];
  };
  agents: AgentRecord[];
  exceptions: ReconciliationException[];
  transactions: TransactionRecord[];
  fraudAlerts: FraudAlert[];
  documents: KnowledgeDocument[];
  connectors: ConnectorRecord[];
  modules: ModuleLicense[];
  auditLogs: AuditLogEntry[];
  reports: ReportRecord[];
  approvals: ApprovalItem[];
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
    timelineActivity: { month: string; volume: number }[];
  };
  copilotMessages: CopilotMessage[];
}

export interface AuditChainStatus {
  valid: boolean;
  checkedCount: number;
  legacyCount: number;
  brokenAtId?: string;
  headHash: string;
}

export interface SignalRecord {
  signal_id: string;
  type: string;
  version: number;
  subject: Record<string, string>;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  payload: Record<string, unknown>;
  evidence_ids: string[];
  producer: string;
  produced_at: string;
  dedupe_key: string;
  ttl_seconds: number;
  priority_score: number;
}

export interface AutonomyGrantRecord {
  agent_id: string;
  action_type: string;
  level: 'L0' | 'L1' | 'L2' | 'L3';
  approver: string;
  evidence_note: string;
  expires_at: string;
  kill_switch: boolean;
}

export interface VerifierCheckRecord {
  id: number;
  name: string;
  passed: boolean;
  severity: 'info' | 'warning' | 'error';
  detail: string;
}

export interface ExecutionTraceRecord {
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
  plan: {
    step_id: string;
    goal: string;
    tool: string;
    depends_on: string[];
    expected_evidence: string;
    allowed?: boolean;
    denial_reason?: string;
  }[];
  evidence: {
    evidence_id: string;
    source_type: string;
    source_ref: string;
    classification: string;
    payload: unknown;
    as_of: string;
  }[];
  output: {
    model_id: string;
    status: string;
    summary: string;
    claims: {
      claim_id: string;
      text: string;
      kind: string;
      evidence_ids: string[];
      value?: string | null;
      recompute_spec?: { calc: string; expectedValue: string } | null;
    }[];
    proposals: {
      proposal_id: string;
      type: string;
      title: string;
      status: string;
      required_approver_role: string;
      amount: { amount: string; currency: string } | null;
    }[];
    limitations: string[];
    confidence: { score: number; basis: string };
  };
  verifier_report: {
    overall_passed: boolean;
    repair_attempted: boolean;
    checks: VerifierCheckRecord[];
    verified_at: string;
  };
  audit_hash: string;
  handoff_envelope?: {
    task_id: string;
    sender_agent: string;
    receiver_agent: string;
    intent: string;
    constraints: string[];
    echoed_constraints: string[];
    dictionary_version: string;
    detected_lang?: string;
    constraint_echo_ok?: boolean;
  };
}

export interface ScamDecisionResult {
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

export interface FundFlowResult {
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
  proposal_created: {
    proposal_id: string;
    title: string;
    required_approver_role: string;
    amount: { amount: string; currency: string } | null;
  };
}

export interface ReconGoldenResult {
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
  passes: {
    pass_id: string;
    label: string;
    matched_groups: number;
    matched_records: number;
    auto_accepted: boolean;
    avg_score: number;
  }[];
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

export interface CreditSpreadResponse {
  borrower_name: string;
  footing_checks: { name: string; passed: boolean; detail: string }[];
  ratios: { key: string; label: string; value: string; formula: string; warning?: string }[];
  clauses: {
    clause_id: string;
    rule: string;
    threshold: string;
    observed: string;
    status: 'PASS' | 'FAIL' | 'EXCEPTION';
    source: string;
  }[];
  overall_recommendation: string;
  policy_version: string;
}

export interface LiquidityLadderResponse {
  stress_pct: number;
  baseline_lcr: number;
  stressed_lcr: number;
  regulatory_floor_lcr: number;
  survival_days: number;
  breach: boolean;
  buckets: { horizon: string; p10: number; p50: number; p90: number; netGapM: number }[];
  mitigation_options: { action: string; impact_lcr: string; cost_bps: string; approval: string }[];
}

export interface EvalSuiteResponse {
  run_id: string;
  ran_at: string;
  label: 'SYNTHETIC_EVAL_SUITE';
  passed_count: number;
  total_count: number;
  all_passed: boolean;
  tests: {
    id: string;
    name: string;
    category: string;
    passed: boolean;
    metric: string;
    threshold: string;
    detail: string;
    duration_ms: number;
  }[];
}

export interface IfrrResponse {
  dictionary: {
    term: string;
    canonical_definition: string;
    unit_or_enum: string;
    owner: string;
    version: string;
    multilingual_synonyms: { am?: string; om?: string; ti?: string; so?: string };
  }[];
  enums: Record<string, readonly string[]>;
  abstentionThresholds: Record<string, { min_confidence: number; below_threshold_action: string }>;
  handoffs: { handoff: string; loss_prevented: string; guardrail: string }[];
}

export interface VerifiedRegistryEntry {
  id: string;
  channel_type: 'short_code' | 'phone' | 'sms_sender_id' | 'domain' | 'telegram' | 'whatsapp' | 'email_domain' | 'rm_endpoint';
  value: string;
  owner: string;
  purpose: string;
  status: 'Active' | 'Pending Approval' | 'Expired';
  valid_from: string;
  valid_to: string;
  signed_hash: string;
}

export interface ScamCheckResult {
  check_id: string;
  verdict: 'official_confirmed' | 'known_scam' | 'high_risk_patterns' | 'cannot_verify';
  detected_language: string;
  extracted_indicators: { urls: string[]; phones: string[]; handles: string[]; pressure_cues: string[] };
  typology: string;
  explanation: string;
  safe_next_step: string;
  verified_contact: string;
  never_says_safe: true;
  rate_limit_remaining: number;
}

export interface ScamProgrammeResponse {
  attackChain: { stage: string; happening: string; control: string; agents: string }[];
  levers: { lever: string; example: string; response: string }[];
  registry: VerifiedRegistryEntry[];
  agentNetwork: {
    label: string;
    totalRegisteredOutlets: number;
    flaggedOutlets: {
      outletId: string;
      name: string;
      region: string;
      cashOutVelocityZ: number;
      marketDayAdjusted: boolean;
      linkedScamVictims: number;
      floatAnomaly: string;
      status: string;
    }[];
  };
  sampleTemplate: {
    text: string;
    word_count: number;
    verified_contact: string;
    checks_passed: boolean;
    issues: string[];
  };
}

export interface StaffGuardEvaluation {
  riskScore: number;
  action: 'HOLD_AND_ESCALATE' | 'STEP_UP_VERIFY' | 'PROCEED_STANDARD';
  flags: string[];
  safeRefusalScript: string;
  noPunitiveStaffRanking: boolean;
  requiredVerificationSteps: string[];
}

export interface CorporateBecResult {
  companyName: string;
  amountETB: number;
  isHighValue: boolean;
  riskScore: number;
  verdict: 'BLOCK_PENDING_CALLBACK' | 'COOLING_OFF_24H' | 'ELIGIBLE_DUAL_AUTH';
  dualAuthRequired: boolean;
  coolingOffHours: number;
  findings: string[];
}

export interface ExpandedBranchOpsResponse {
  label: string;
  peer_groups: { id: string; size: number; stability: number; median_tx_per_hr: number; median_exception_per_1k: number }[];
  outliers: { branch: string; peer_group: string; metric: string; value: string; peer_median: string; robust_z: number; drivers: string[]; action: string }[];
  control_health_aggregate: { indicator: string; value: string; threshold: string; status: string }[];
  assisted_prompt_policy: {
    note: string;
    no_individual_staff_ranking: boolean;
    questions: { en: string[]; am: string[] };
    stats: { prompts_shown: number; accepted_interventions: number; dismissed_with_reason: number; est_losses_prevented_etb: string };
  };
  atm_clusters: { atm_id: string; branch: string; card_retained_48h: number; victim_reports: number; recommendation: string }[];
}

export interface ExpandedPaymentIntelResponse {
  label: string;
  taxonomy_closed_enum: string[];
  unmapped_code_count: number;
  unmapped_rate_pct: number;
  funnel: { rail: string; initiated: number; authorised: number; posted: number; settled: number; timeout_unknown: number; p95_ms: number }[];
  validated_events: { rail: string; raw_code: string; mapped: string; amount: number; g3_valid: boolean }[];
  stuck_timeout_items: { ref: string; rail: string; age_min: number; amount: string; action: string }[];
  social_engineering_patterns: { type: string; count: number; note: string }[];
  payee_name_verification_coverage_pct: number;
}

export interface RmSafetyBriefResponse {
  customerId: string;
  customerName: string;
  segment: string;
  relationshipHealth: {
    score: number;
    formula: string;
    components: { factor: string; score: number; weight: string }[];
  };
  safety: {
    contactVerified: boolean;
    outboundAttempt: string;
    outboundPolicyStatus: string;
    verifiedCallbackNumber: string;
    vulnerabilityHandling: string;
    trustedContactStatus: string;
    proactiveSafetyTouch: string;
  };
  corporateBecHandoff: string;
  marketingExclusionRule: string;
}

