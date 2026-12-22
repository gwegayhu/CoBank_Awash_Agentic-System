import crypto from 'crypto';
import EventEmitter from 'events';
import fs from 'fs';
import path from 'path';
import type { AuthUser, PlatformSnapshot } from '../../src/types/banking.ts';
import type { Classification } from './contracts.ts';
import { listSignals } from './signalBus.ts';
import { listTraces } from './engine.ts';
import { getGlobalKillSwitch } from './policyEngine.ts';
import { appendAudit, saveDb } from '../store.ts';
import { loadAllOntologies, loadOntologyState } from '../ontology/loader.ts';
import { ATM_FLEET_SUMMARY, getAppDbOverview, getCollectorStatuses } from '../domains/infraAppDb.ts';

export type IFRRLens = 'business' | 'agent_health';
export type IFRRCategory = 'insight' | 'flag' | 'risk' | 'recommendation';
export type IFRRSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';
export type IFRRStatus =
  | 'new'
  | 'active'
  | 'acknowledged'
  | 'snoozed'
  | 'resolved'
  | 'expired'
  | 'suppressed';
export type IFRRLanguage = 'en' | 'am' | 'om' | 'ti' | 'so';
export type IFRRDomain =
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
  | 'infrastructure'
  | 'appdb'
  | 'agents';

export interface IFRRTriggerRef {
  type: 'event' | 'threshold' | 'schedule' | 'context' | 'agent_completion' | 'on_demand';
  source: string;
  threshold_label: string;
  persistence: string;
  cooldown: string;
}

export interface IFRREvidenceRef {
  evidence_id: string;
  label: string;
  tool: string;
  value: string;
  source_ref: string;
  as_of: string;
}

export interface IFRRScoreBreakdown {
  total: number;
  severity: number;
  confidence: number;
  exposure: number;
  urgency: number;
  relevance: number;
  recurrence: number;
  fatigue_penalty: number;
}

export interface IFRREventRecord {
  id: string;
  item_id: string;
  type: 'created' | 'updated' | 'acknowledged' | 'snoozed' | 'assigned' | 'feedback' | 'promoted' | 'resolved';
  actor: string;
  timestamp: string;
  note: string;
}

export interface IFRRItem {
  item_id: string;
  tenant_id: string;
  domain: IFRRDomain;
  agent_id: string | null;
  page_scope: Record<string, string>;
  lens: IFRRLens;
  category: IFRRCategory;
  chain_id: string | null;
  parent_item_id: string | null;
  root_flag_label: string | null;
  rule_id: string;
  rule_version: number;
  trigger: IFRRTriggerRef;
  title: string;
  statement: string;
  key_metric: string;
  variables: Record<string, string | number>;
  severity: IFRRSeverity;
  confidence: number;
  likelihood_band: 'low' | 'medium' | 'high' | null;
  exposure: { amount: number; unit: string; assumptions: string } | null;
  horizon: string | null;
  evidence: IFRREvidenceRef[];
  evidence_ids: string[];
  data_as_of: string;
  created_at: string;
  updated_at: string;
  status: IFRRStatus;
  snoozed_until: string | null;
  owner_role: string;
  owner_user: string | null;
  proposal_template: string | null;
  proposal_id: string | null;
  classification: Classification;
  dedupe_key: string;
  recurrence_count: number;
  ttl_seconds: number;
  degraded: boolean;
  language: IFRRLanguage;
  data_stale: boolean;
  stale_note: string | null;
  active_breach: boolean;
  score: IFRRScoreBreakdown;
  history: IFRREventRecord[];
}

export interface IFRRRule {
  rule_id: string;
  domain: IFRRDomain;
  lens: IFRRLens;
  version: number;
  status: 'draft' | 'shadow' | 'active' | 'retired';
  owner: string;
  source: string;
  effective_from: string;
  title: string;
  trigger_type: IFRRTriggerRef['type'];
  metric: string;
  threshold_label: string;
  persistence: string;
  cooldown: string;
  stale_data_max_age: string;
  classification: Classification;
  allowed_roles: string[];
  proposal_template: string | null;
  outputs: IFRRCategory[];
}

export interface IFRRPanelResponse {
  data_label: 'SYNTHETIC DATA';
  domain: IFRRDomain;
  agent_id: string | null;
  lens: IFRRLens;
  language: IFRRLanguage;
  scope: Record<string, string>;
  evaluated_at: string;
  data_as_of: string;
  partial_sources: string[];
  noise_budget_used: number;
  noise_budget_cap: number;
  counts: Record<IFRRCategory, number>;
  groups: Record<IFRRCategory, IFRRItem[]>;
  recently_resolved: IFRRItem[];
  can_view_agent_health: boolean;
}

interface PersistedItemState {
  status?: IFRRStatus;
  snoozed_until?: string | null;
  snooze_mode?: '1d' | '7d' | 'until_change' | null;
  snooze_fingerprint?: string | null;
  owner_user?: string | null;
  proposal_id?: string | null;
  feedback?: { rating: 'useful' | 'not_useful'; reason: string; by: string; at: string }[];
  history?: IFRREventRecord[];
}

interface PersistedIFRRStore {
  item_states: Record<string, PersistedItemState>;
  rule_status_overrides: Record<string, IFRRRule['status']>;
  metrics: {
    impressions: number;
    acks: number;
    useful_votes: number;
    not_useful_votes: number;
    promotions: number;
    snoozes: number;
  };
  events: IFRREventRecord[];
}

const STATE_FILE = path.resolve(process.cwd(), 'data', 'ifrr-state.json');
const FORBIDDEN_INSIGHT_WORDS = /\b(safe|secure|no risk)\b/i;

export const ifrrEvents = new EventEmitter();
ifrrEvents.setMaxListeners(100);

const defaultStore = (): PersistedIFRRStore => ({
  item_states: {},
  rule_status_overrides: {},
  metrics: {
    impressions: 0,
    acks: 0,
    useful_votes: 0,
    not_useful_votes: 0,
    promotions: 0,
    snoozes: 0,
  },
  events: [],
});

let stateCache: PersistedIFRRStore | null = null;

function loadState(): PersistedIFRRStore {
  if (stateCache) return stateCache;
  try {
    if (fs.existsSync(STATE_FILE)) {
      stateCache = { ...defaultStore(), ...JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) };
      return stateCache!;
    }
  } catch {
    // Fallback cleanly
  }
  stateCache = defaultStore();
  return stateCache;
}

function persistState(store: PersistedIFRRStore) {
  stateCache = store;
  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmp, STATE_FILE);
  } catch {
    // Non-fatal in read-only environments
  }
}

function appendItemEvent(
  store: PersistedIFRRStore,
  itemId: string,
  type: IFRREventRecord['type'],
  actor: string,
  note: string
): IFRREventRecord {
  const evt: IFRREventRecord = {
    id: `IEVT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    item_id: itemId,
    type,
    actor,
    timestamp: new Date().toISOString(),
    note,
  };
  const s = (store.item_states[itemId] ??= {});
  s.history = [evt, ...(s.history ?? [])].slice(0, 30);
  store.events.unshift(evt);
  if (store.events.length > 300) store.events = store.events.slice(0, 300);
  return evt;
}

// ── Versioned Rule Registry (Sections 4.1 & 8) ──
const ALL_ROLES = [
  'Executive (CEO Office)',
  'Operations Officer',
  'Risk & Compliance Officer',
  'Platform Administrator',
];
const PRIVILEGED_ROLES = [
  'Executive (CEO Office)',
  'Risk & Compliance Officer',
  'Platform Administrator',
];
// P-DATA-01: Restricted security data visible ONLY to SOC-authorized restricted-clearance roles
const SOC_RESTRICTED_ROLES = [
  'Executive (CEO Office)',
  'Platform Administrator',
];

export const IFRR_RULE_REGISTRY: IFRRRule[] = [
  // Operations (8.1)
  {
    rule_id: 'OPS-01', domain: 'operations', lens: 'business', version: 3, status: 'active',
    owner: 'Head of Reconciliation', source: 'Recon Policy v3.1', effective_from: '2026-01-15',
    title: 'Aged unmatched value rising', trigger_type: 'threshold',
    metric: 'recon.aged_unmatched_value', threshold_label: '>= +20% WoW, min 5 items',
    persistence: '2 consecutive evaluations', cooldown: 'PT12H', stale_data_max_age: 'PT3H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'reassign_exceptions',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'OPS-02', domain: 'operations', lens: 'business', version: 2, status: 'active',
    owner: 'Head of Reconciliation', source: 'Golden Recon Engine', effective_from: '2026-02-01',
    title: 'Auto-match rate above 4-week baseline', trigger_type: 'event',
    metric: 'recon.auto_match_rate', threshold_label: '>= +2.0 pp vs 4-week mean',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'approve_rule_change',
    outputs: ['insight', 'recommendation'],
  },
  {
    rule_id: 'OPS-03', domain: 'operations', lens: 'business', version: 2, status: 'active',
    owner: 'Payments Operations', source: 'Settlement Cut-off SLA', effective_from: '2026-01-20',
    title: 'Settlement clearing file lag', trigger_type: 'event',
    metric: 'settlement.file_lag_minutes', threshold_label: '> 15 min past cut-off',
    persistence: '1 evaluation', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'propose_prefund',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'OPS-05', domain: 'operations', lens: 'business', version: 1, status: 'active',
    owner: 'Payment Intelligence', source: 'ISO 20022 SLA', effective_from: '2026-03-01',
    title: 'Timeout-unknown payments awaiting enquiry', trigger_type: 'threshold',
    metric: 'payments.timeout_unknown_count', threshold_label: '> 0 stuck > 15 min',
    persistence: '2 evaluations', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'propose_reversal',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'OPS-07', domain: 'operations', lens: 'business', version: 1, status: 'active',
    owner: 'Branch Operations', source: 'Peer Control Standard', effective_from: '2026-04-01',
    title: 'Branch control outlier vs peer group', trigger_type: 'schedule',
    metric: 'branch.control_health_robust_z', threshold_label: '>= 2.5 robust-z (aggregate)',
    persistence: '3 periods', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  // Financial (8.2)
  {
    rule_id: 'FIN-01', domain: 'financial', lens: 'business', version: 2, status: 'active',
    owner: 'Finance Controller', source: 'FY26 Budget Policy', effective_from: '2026-01-01',
    title: 'Budget vs actual variance driver', trigger_type: 'schedule',
    metric: 'finance.opex_variance_pct', threshold_label: '> +5% vs revised budget',
    persistence: '1 close cycle', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'request_explanation',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'FIN-03', domain: 'financial', lens: 'business', version: 1, status: 'active',
    owner: 'FP&A Lead', source: 'Q4 Forecast v2', effective_from: '2026-01-01',
    title: 'NII outperforming quarterly forecast', trigger_type: 'schedule',
    metric: 'finance.nii_vs_forecast_pct', threshold_label: '> +2.5% vs forecast',
    persistence: '1 period', cooldown: 'PT48H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight', 'recommendation'],
  },
  // Risk (8.3)
  {
    rule_id: 'RSK-04', domain: 'risk', lens: 'business', version: 3, status: 'active',
    owner: 'Chief Risk Officer', source: 'NBE/FXD/02/2026', effective_from: '2026-01-01',
    title: 'Active FX NOP limit breach', trigger_type: 'event',
    metric: 'fx.jpy_nop_utilization_pct', threshold_label: '> 100% Board limit',
    persistence: 'Immediate', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'confidential', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'notify_owners',
    outputs: ['risk', 'recommendation'],
  },
  {
    rule_id: 'RSK-02', domain: 'risk', lens: 'business', version: 2, status: 'active',
    owner: 'Enterprise Risk', source: 'Cross-Domain Signal Bus', effective_from: '2026-02-15',
    title: 'Correlated cross-domain deterioration', trigger_type: 'event',
    metric: 'risk.linked_domain_signals', threshold_label: '>= 2 domains linked',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_playbook',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'RSK-06', domain: 'risk', lens: 'business', version: 1, status: 'shadow',
    owner: 'Enterprise Risk', source: 'KRI Monitoring', effective_from: '2026-05-01',
    title: 'KRI trend improving post-action', trigger_type: 'schedule',
    metric: 'risk.kri_recovery_delta', threshold_label: '<= -5% risk delta',
    persistence: '2 periods', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  // Fraud & AML (8.4)
  {
    rule_id: 'FC-03', domain: 'fraud', lens: 'business', version: 2, status: 'active',
    owner: 'Head of Financial Crime', source: 'AML Graph Engine', effective_from: '2026-01-10',
    title: 'Linked layering ring detected', trigger_type: 'event',
    metric: 'aml.ring_cluster_confidence', threshold_label: 'confidence >= 0.80',
    persistence: 'Immediate', cooldown: 'PT6H', stale_data_max_age: 'PT1H',
    classification: 'restricted', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'propose_freeze',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'FC-04', domain: 'fraud', lens: 'business', version: 1, status: 'active',
    owner: 'AML Compliance', source: 'FIS Reporting SLA', effective_from: '2026-02-01',
    title: 'Regulatory filing approaching deadline', trigger_type: 'schedule',
    metric: 'aml.open_escalated_cases', threshold_label: 'due <= 5 days',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT12H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'reassign_cases',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // Scam Defense (8.5)
  {
    rule_id: 'SC-01', domain: 'scam', lens: 'business', version: 2, status: 'active',
    owner: 'Customer Protection Lead', source: 'Campaign Velocity Monitor', effective_from: '2026-03-01',
    title: 'Emerging impersonation campaign spike', trigger_type: 'event',
    metric: 'scam.campaign_velocity_per_hr', threshold_label: '> 10 reports/hr',
    persistence: '1 change-point', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'approve_indicators',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'SC-04', domain: 'scam', lens: 'business', version: 1, status: 'active',
    owner: 'ATO & SIM-Swap Guard', source: 'Telecom Feed Health', effective_from: '2026-03-10',
    title: 'SIM-change feed freshness check (tri-state)', trigger_type: 'threshold',
    metric: 'telecom.sim_change_feed_age_h', threshold_label: 'age > 2h or unknown',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'SC-05', domain: 'scam', lens: 'business', version: 1, status: 'active',
    owner: 'Fund Recovery Desk', source: 'Mule Graph Tracer', effective_from: '2026-03-15',
    title: 'Recoverable stolen funds held in mule accounts', trigger_type: 'event',
    metric: 'scam.recoverable_balance_etb', threshold_label: '>= ETB 5,000',
    persistence: 'Immediate', cooldown: 'PT1H', stale_data_max_age: 'PT30M',
    classification: 'confidential', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'propose_freeze',
    outputs: ['risk', 'recommendation'],
  },
  {
    rule_id: 'SC-03', domain: 'scam', lens: 'business', version: 1, status: 'active',
    owner: 'Customer Protection Lead', source: 'Outcome Ledger', effective_from: '2026-03-01',
    title: 'Scam interception rate above 4-week mean', trigger_type: 'schedule',
    metric: 'scam.interception_rate_delta_pp', threshold_label: '>= +2 pp vs mean',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  // Customer (8.6)
  {
    rule_id: 'CU-03', domain: 'customer', lens: 'business', version: 1, status: 'active',
    owner: 'Customer Care Head', source: 'Vulnerable Customer Policy', effective_from: '2026-03-01',
    title: 'High-risk customers awaiting RM follow-up', trigger_type: 'schedule',
    metric: 'customer.high_risk_pending_followup', threshold_label: '>= 1 outside SLA',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'assign_follow_up',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CU-06', domain: 'customer', lens: 'business', version: 1, status: 'active',
    owner: 'Retail Banking', source: 'Segment Cohort Ledger', effective_from: '2026-02-01',
    title: 'Deposit growth across core relationship cohorts', trigger_type: 'schedule',
    metric: 'customer.cohort_retention_uplift', threshold_label: '>= +3% vs control',
    persistence: '1 evaluation', cooldown: 'PT48H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  // Credit (8.7)
  {
    rule_id: 'CR-01', domain: 'credit', lens: 'business', version: 2, status: 'active',
    owner: 'Credit Risk Lead', source: 'IFRS 9 Early Warning', effective_from: '2026-01-15',
    title: 'Watchlist inflow elevated in Real Estate', trigger_type: 'event',
    metric: 'credit.watchlist_inflow_pct', threshold_label: '> +10% vs trailing mean',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'assign_reviews',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CR-04', domain: 'credit', lens: 'business', version: 1, status: 'active',
    owner: 'Collateral Management', source: 'Enterprise Credit Policy v4.2', effective_from: '2026-02-01',
    title: 'Collateral coverage below policy floor', trigger_type: 'threshold',
    metric: 'credit.collateral_coverage_x', threshold_label: '< 1.25x Real Estate',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'assign_reviews',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  // Treasury (8.8)
  {
    rule_id: 'TR-03', domain: 'treasury', lens: 'business', version: 2, status: 'active',
    owner: 'Group Treasurer', source: 'FX Desk Policy', effective_from: '2026-01-01',
    title: 'JPY NOP exceeds approved Board limit', trigger_type: 'threshold',
    metric: 'treasury.jpy_nop_pct', threshold_label: '>= 100% of limit',
    persistence: 'Immediate', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'propose_transfer',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'TR-01', domain: 'treasury', lens: 'business', version: 2, status: 'active',
    owner: 'ALM & Liquidity', source: 'NBE LCR Guideline', effective_from: '2026-01-01',
    title: 'Liquidity buffer headroom positive', trigger_type: 'schedule',
    metric: 'treasury.lcr_pct', threshold_label: 'LCR >= 105% buffer',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  // Regulatory (8.9)
  {
    rule_id: 'CO-02', domain: 'regulatory', lens: 'business', version: 1, status: 'active',
    owner: 'Chief Compliance Officer', source: 'NBE Regulatory Horizon', effective_from: '2026-01-10',
    title: 'Directive obligations awaiting policy mapping', trigger_type: 'event',
    metric: 'compliance.unmapped_obligations', threshold_label: '>= 1 unmapped clause',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'send_template',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // Knowledge (8.10)
  {
    rule_id: 'KN-01', domain: 'knowledge', lens: 'business', version: 2, status: 'active',
    owner: 'Knowledge Governance', source: 'Document Lifecycle Policy', effective_from: '2026-02-01',
    title: 'High-use document overdue for review', trigger_type: 'schedule',
    metric: 'knowledge.review_due_docs', threshold_label: 'freshness = Review Due',
    persistence: '1 evaluation', cooldown: 'PT24H', stale_data_max_age: 'PT24H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'assign_reviews',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'KN-05', domain: 'knowledge', lens: 'business', version: 1, status: 'active',
    owner: 'InfoSec & IAM', source: 'RAG Access Audit Log', effective_from: '2026-03-01',
    title: 'Repeated denied confidential RAG queries', trigger_type: 'event',
    metric: 'knowledge.denied_queries_24h', threshold_label: '>= 3 denied queries',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT1H',
    classification: 'restricted', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // Strategic / Executive (8.11)
  {
    rule_id: 'ST-04', domain: 'strategic', lens: 'business', version: 1, status: 'active',
    owner: 'CEO Office', source: 'Cross-Domain Causal Graph', effective_from: '2026-01-01',
    title: 'Causal chain spans Treasury, Ops, and Risk', trigger_type: 'event',
    metric: 'strategy.root_flag_chains', threshold_label: '>= 2 domains linked',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_playbook',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  // Agent-Health Lens (8.12)
  {
    rule_id: 'AH-01', domain: 'agents', lens: 'agent_health', version: 2, status: 'active',
    owner: 'Model Risk & AI Gov', source: '9-Check Verifier Telemetry', effective_from: '2026-03-01',
    title: 'Verifier failures detected in execution traces', trigger_type: 'agent_completion',
    metric: 'agent.verifier_fail_rate_pct', threshold_label: '> 0% failed checks',
    persistence: '1 trace', cooldown: 'PT2H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'rule_change_request',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'AH-04', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Platform Architect', source: 'Integration Hub Health', effective_from: '2026-02-01',
    title: 'Degraded banking connector affecting agent grounding', trigger_type: 'event',
    metric: 'connector.degraded_count', threshold_label: '>= 1 degraded connector',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'create_review_task',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'AH-05', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Platform Architect', source: 'Token Budget Policy', effective_from: '2026-03-01',
    title: 'Prompt token budget & latency watch', trigger_type: 'schedule',
    metric: 'agent.p95_latency_ms', threshold_label: 'p95 > 1,800 ms or blocked agent',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'AH-06', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'IFRR Governance', source: 'G1 Data Dictionary Check', effective_from: '2026-03-10',
    title: 'Unmapped dictionary terms / RAG gaps', trigger_type: 'schedule',
    metric: 'ifrr.unmapped_terms_count', threshold_label: '>= 1 unmapped term',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT12H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'approve_rule_change',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'AH-07', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Model Risk & AI Gov', source: 'G2 Handoff Envelope Audit', effective_from: '2026-03-15',
    title: 'Handoff constraint-echo integrity check', trigger_type: 'agent_completion',
    metric: 'ifrr.constraint_echo_pass_pct', threshold_label: '< 100% echo pass',
    persistence: '1 trace', cooldown: 'PT2H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  // Volume 7: Ontology & Crosswalk Health Rules (OT-01 to OT-06)
  {
    rule_id: 'OT-01', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Ontology Governance', source: 'Volume 7 Term Resolver', effective_from: '2026-12-21',
    title: 'Unresolved-term rate in namespace', trigger_type: 'schedule',
    metric: 'ontology.unresolved_terms_count', threshold_label: '> 0 unresolved terms',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT12H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: 'approve_rule_change',
    outputs: ['flag', 'recommendation'],
  },
  {
    rule_id: 'OT-02', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Ontology Governance', source: 'Volume 7 validate_output', effective_from: '2026-12-21',
    title: 'Output validation block violations', trigger_type: 'event',
    metric: 'ontology.block_violations_count', threshold_label: '>= 1 block violation',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT12H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'OT-03', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Platform Architect', source: 'Volume 7 Crosswalk Engine', effective_from: '2026-12-21',
    title: 'Handoff crosswalk failures (fail-closed)', trigger_type: 'event',
    metric: 'ontology.crosswalk_failures_count', threshold_label: '>= 1 rejected field',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT12H',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'OT-04', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Multilingual Review Lead', source: 'Volume 7 Label Registry', effective_from: '2026-12-21',
    title: 'Local-language label review gap (machine_draft)', trigger_type: 'schedule',
    metric: 'ontology.machine_draft_labels_count', threshold_label: '> 0 draft labels',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'recommendation'],
  },
  {
    rule_id: 'OT-05', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Ontology Governance', source: 'Volume 7 Usage Lineage', effective_from: '2026-12-21',
    title: 'Deprecated concept still referenced', trigger_type: 'schedule',
    metric: 'ontology.deprecated_usage_count', threshold_label: '>= 1 execution',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  {
    rule_id: 'OT-06', domain: 'agents', lens: 'agent_health', version: 1, status: 'active',
    owner: 'Compliance & SME Council', source: 'Volume 7 Standards Registry', effective_from: '2026-12-21',
    title: 'Unverified standards anchors (PROPOSED)', trigger_type: 'schedule',
    metric: 'ontology.proposed_standards_count', threshold_label: '> 0 unverified anchors',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: PRIVILEGED_ROLES, proposal_template: null,
    outputs: ['flag', 'recommendation'],
  },
  // Infrastructure Intelligence (P-DATA-01 enforced on INF-SEC-01)
  {
    rule_id: 'INF-01', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Network & Core SRE', source: 'Topology Correlator (SYNTHETIC)', effective_from: '2026-12-21',
    title: 'EthSwitch uplink packet loss storm correlated', trigger_type: 'event',
    metric: 'infra.wan_packet_loss_pct', threshold_label: 'CONFIG: > 5.0% burst',
    persistence: '1 correlation window', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'review_runbook',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-02', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Observability Lead', source: 'Collector Health Watchdog', effective_from: '2026-12-21',
    title: 'Telemetry collector data gaps detected', trigger_type: 'threshold',
    metric: 'infra.collector_data_gaps', threshold_label: 'lag > 10m (never silent-healthy)',
    persistence: '1 evaluation', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['flag', 'recommendation'],
  },
  {
    rule_id: 'INF-03', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Self-Service Ops', source: 'ATM/POS Canonical Mapper', effective_from: '2026-12-21',
    title: 'ATM power-loss split & unmapped vendor code rate', trigger_type: 'threshold',
    metric: 'atm.unmapped_error_code_rate_pct', threshold_label: 'CONFIG: > 3.0% unmapped',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'field_service_proposal',
    outputs: ['insight', 'flag', 'recommendation'],
  },
  {
    rule_id: 'INF-SEC-01', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'CISO / SOC', source: 'SOC Correlator (Restricted)', effective_from: '2026-12-21',
    title: 'Restricted cyber alert — manual containment only (P-SEC-01)', trigger_type: 'event',
    metric: 'soc.critical_cases', threshold_label: '>= 1 critical case (PROPOSED ATT&CK)',
    persistence: 'Immediate', cooldown: 'PT15M', stale_data_max_age: 'PT10M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // App & Database Intelligence
  {
    rule_id: 'ADB-01', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Digital SRE', source: 'SLO Burn Monitor (SYNTHETIC)', effective_from: '2026-12-21',
    title: 'Mobile Banking error-budget burn correlated to release', trigger_type: 'threshold',
    metric: 'app.slo_burn_rate_1h', threshold_label: 'CONFIG: > 2.0x burn rate',
    persistence: '2 evaluations', cooldown: 'PT1H', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'review_runbook',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'ADB-02', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead', source: 'Core T24 DB Health (SYNTHETIC)', effective_from: '2026-12-21',
    title: 'DB DR replication lag & lock-chain contention', trigger_type: 'threshold',
    metric: 'db.replication_lag_sec', threshold_label: 'CONFIG: > 30s RPO warning',
    persistence: '1 evaluation', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'cab_review',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'ADB-03', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Core Batch Ops', source: 'EOD Critical Path Watcher', effective_from: '2026-12-21',
    title: 'EOD interest batch SLA overrun projected', trigger_type: 'schedule',
    metric: 'batch.overrun_minutes', threshold_label: 'CONFIG: > 15 min past SLA',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'maker_checker_scale',
    outputs: ['insight', 'flag', 'risk'],
  },
  // Part D.1 — Infrastructure Rule Pack Extensions (INF-04 to INF-12)
  {
    rule_id: 'INF-04', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Network Ops', source: 'SNMP Flap Detector (12.2)', effective_from: '2026-12-21',
    title: 'Link flaps exceed window threshold', trigger_type: 'threshold',
    metric: 'network.link_flaps_24h', threshold_label: 'CONFIG: > N flaps in window',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_ticket',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-05', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Facilities & Edge Ops', source: 'Branch State Machine (12.3)', effective_from: '2026-12-21',
    title: 'Site classified power_lost repeatedly', trigger_type: 'schedule',
    metric: 'branch.power_lost_count_30d', threshold_label: 'CONFIG: recurring outage pattern',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-06', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Self-Service Ops', source: 'ATM Fleet Agent (12.4)', effective_from: '2026-12-21',
    title: 'ATM fleet availability below target by region/model', trigger_type: 'threshold',
    metric: 'atm.regional_availability_pct', threshold_label: 'CONFIG: < target %',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'field_service_proposal',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-07', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Self-Service & Cash Flow', source: 'ATM Cash Forecast (12.4 → 7.3)', effective_from: '2026-12-21',
    title: 'Predicted ATM cash-out within horizon', trigger_type: 'threshold',
    metric: 'atm.cash_out_eta_hours', threshold_label: 'CONFIG: <= 12h ETA',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'propose_schedule',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-08', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Merchant Acquiring', source: 'POS Fleet Agent (12.5)', effective_from: '2026-12-21',
    title: 'POS offline cluster in region/ISP', trigger_type: 'event',
    metric: 'pos.offline_cluster_count', threshold_label: 'CONFIG: cluster >= 10 offline',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'send_template',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-09', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Self-Service Ops', source: 'Canonical Error Mapper', effective_from: '2026-12-21',
    title: 'Unmapped ATM/POS vendor code rate above limit', trigger_type: 'threshold',
    metric: 'fleet.unmapped_code_rate_pct', threshold_label: 'CONFIG: > 3.0%',
    persistence: '1 evaluation', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-10', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Resilience & DR Lead', source: 'DR Readiness Agent (12.7)', effective_from: '2026-12-21',
    title: 'Backup/restore proof missing or failed', trigger_type: 'schedule',
    metric: 'dr.unproven_or_failed_services', threshold_label: 'CONFIG: >= 1 unproven/failed',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-11', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Observability Lead', source: 'Collector Watchdog', effective_from: '2026-12-21',
    title: 'Collector/source silent beyond threshold', trigger_type: 'threshold',
    metric: 'telemetry.collector_silent_sec', threshold_label: 'CONFIG: > T silent',
    persistence: '1 evaluation', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'INF-12', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Asset & Cert Lifecycle (12.8)', source: 'Certificate Inventory Scanner', effective_from: '2026-12-21',
    title: 'Certificates expiring <= CONFIG days', trigger_type: 'schedule',
    metric: 'certs.expiring_30d_count', threshold_label: 'CONFIG: <= 30 days',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // Part D.2 — Cyber Defence Rule Pack (STRICTLY RESTRICTED: SOC ROLES ONLY, RECOMMEND-ONLY P-SEC-01)
  {
    rule_id: 'CYB-01', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'SOC Lead (Restricted)', source: 'Threat Detection RBA (12.9)', effective_from: '2026-12-21',
    title: 'Entity risk score above threshold (RBA)', trigger_type: 'event',
    metric: 'cyber.entity_risk_score', threshold_label: 'CONFIG: >= 80 (PROPOSED ATT&CK)',
    persistence: 'Immediate', cooldown: 'PT30M', stale_data_max_age: 'PT15M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-02', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Identity Threat (12.11)', source: 'ADFS/SSO Auth Monitor (Restricted)', effective_from: '2026-12-21',
    title: 'Credential-attack pattern (spray/MFA fatigue)', trigger_type: 'event',
    metric: 'cyber.credential_attack_targets', threshold_label: 'CONFIG: >= 10 targeted',
    persistence: 'Immediate', cooldown: 'PT30M', stale_data_max_age: 'PT15M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-03', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Network Attack Guard (12.12)', source: 'WAF/Flow Guard (Restricted)', effective_from: '2026-12-21',
    title: 'DDoS-like surge discriminated from flash crowd', trigger_type: 'event',
    metric: 'cyber.ddos_surge_ratio', threshold_label: 'CONFIG: >= 3× baseline',
    persistence: 'Immediate', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-04', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Network Attack Guard (12.12)', source: 'Egress/DNS Monitor (Restricted)', effective_from: '2026-12-21',
    title: 'Exfiltration-like egress or DNS tunnelling', trigger_type: 'event',
    metric: 'cyber.exfil_anomaly_score', threshold_label: 'CONFIG: entropy/egress breach',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-05', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Threat Intel (12.10)', source: 'TI Feed Matcher (Restricted)', effective_from: '2026-12-21',
    title: 'Threat-intel IOC match on internal asset', trigger_type: 'event',
    metric: 'cyber.ioc_matches_count', threshold_label: 'CONFIG: quality >= 0.75',
    persistence: 'Immediate', cooldown: 'PT1H', stale_data_max_age: 'PT30M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-06', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Vuln & Exposure (12.13)', source: 'CVE Risk Engine (Restricted)', effective_from: '2026-12-21',
    title: 'Critical CVE on exposed Tier-1 asset past SLA', trigger_type: 'schedule',
    metric: 'cyber.critical_cve_overdue', threshold_label: 'CONFIG: past tier SLA',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'P1D',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-07', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Security Posture (12.15)', source: 'Detection Coverage Audit', effective_from: '2026-12-21',
    title: 'Detection coverage gap (technique/log source)', trigger_type: 'schedule',
    metric: 'cyber.coverage_gaps_count', threshold_label: 'CONFIG: >= 1 missing',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-08', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'SOC Manager (Restricted)', source: 'IR Advisor SLA (12.14)', effective_from: '2026-12-21',
    title: 'Analyst TTA/TTC exceeds response SLA', trigger_type: 'threshold',
    metric: 'cyber.sla_breaches_count', threshold_label: 'CONFIG: > SLA min',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'CYB-09', domain: 'infrastructure', lens: 'business', version: 1, status: 'active',
    owner: 'Identity Threat (12.11)', source: 'PAM Change Correlator', effective_from: '2026-12-21',
    title: 'Privileged activity outside change window', trigger_type: 'event',
    metric: 'cyber.unmatched_priv_grants', threshold_label: 'CONFIG: >= 1 unmatched',
    persistence: 'Immediate', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  // Part D.3 — Application & Integration Rule Pack (APP-01 to APP-08)
  {
    rule_id: 'APP-01', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Digital SRE (13.1)', source: 'SLO Burn Monitor', effective_from: '2026-12-21',
    title: 'SLO burn rate > threshold (fast/slow windows)', trigger_type: 'threshold',
    metric: 'app.slo_burn_rate_fast', threshold_label: 'CONFIG: > 2.0× burn',
    persistence: '2 evaluations', cooldown: 'PT1H', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-02', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Release Intel (13.7)', source: 'Post-Change Regression Watch', effective_from: '2026-12-21',
    title: 'Error/latency regression after release', trigger_type: 'event',
    metric: 'app.post_change_regression_score', threshold_label: 'CONFIG: >= 0.70 correlation',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'review_runbook',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-03', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Journey Ops (13.2)', source: 'Synthetic Probe Quorum', effective_from: '2026-12-21',
    title: 'Synthetic journey failing at step S', trigger_type: 'event',
    metric: 'app.synthetic_failing_journeys', threshold_label: 'CONFIG: >= 1 failing step',
    persistence: '2 probes', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-04', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Integration Ops (13.3)', source: 'ESB/Queue Monitor', effective_from: '2026-12-21',
    title: 'Queue depth/age growing beyond drain capacity', trigger_type: 'threshold',
    metric: 'integration.queue_drain_eta_min', threshold_label: 'CONFIG: > 30m drain ETA',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-05', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Integration Ops (13.3)', source: 'Interface Cert/Auth Watch', effective_from: '2026-12-21',
    title: 'Interface cert/key expiry or auth failures', trigger_type: 'threshold',
    metric: 'integration.cert_days_left', threshold_label: 'CONFIG: <= 30d expiry',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-06', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Core Batch Ops (13.4)', source: 'EOD DAG Critical Path', effective_from: '2026-12-21',
    title: 'Batch critical path predicts window overrun', trigger_type: 'schedule',
    metric: 'batch.projected_overrun_min', threshold_label: 'CONFIG: > 15m past SLA',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'maker_checker_scale',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-07', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Release Intel (13.7)', source: 'Change Risk Scorer', effective_from: '2026-12-21',
    title: 'High-risk change scheduled near peak/EOD/freeze', trigger_type: 'event',
    metric: 'change.risk_score', threshold_label: 'CONFIG: >= 70 score',
    persistence: '1 evaluation', cooldown: 'PT4H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'APP-08', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Reliability Reporting (13.10)', source: 'Change Ledger', effective_from: '2026-12-21',
    title: 'Change-failure rate improving', trigger_type: 'schedule',
    metric: 'change.cfr_delta_pp', threshold_label: 'CONFIG: <= -2pp period',
    persistence: '1 period', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight', 'recommendation'],
  },
  // Part D.4 — Database Rule Pack (DB-01 to DB-09; DB-08 strictly restricted)
  {
    rule_id: 'DB-01', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Tablespace Forecast', effective_from: '2026-12-21',
    title: 'Storage/tablespace exhaustion < N days', trigger_type: 'threshold',
    metric: 'db.tablespace_days_full', threshold_label: 'CONFIG: < 30 days',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_change_request',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-02', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Lock-Chain Inspector', effective_from: '2026-12-21',
    title: 'Blocking-chain or lock storm active', trigger_type: 'event',
    metric: 'db.blocked_sessions', threshold_label: 'CONFIG: >= 10 sessions',
    persistence: '1 evaluation', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-03', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Replication Monitor', effective_from: '2026-12-21',
    title: 'Replication lag above RPO threshold', trigger_type: 'threshold',
    metric: 'db.replication_lag_sec', threshold_label: 'CONFIG: > 30s RPO warn',
    persistence: '1 evaluation', cooldown: 'PT30M', stale_data_max_age: 'PT10M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'review_runbook',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-04', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (12.7/13.5)', source: 'Backup Policy Audit', effective_from: '2026-12-21',
    title: 'Backup failed or older than policy', trigger_type: 'schedule',
    metric: 'db.backup_age_hours', threshold_label: 'CONFIG: > policy window',
    persistence: '1 evaluation', cooldown: 'PT6H', stale_data_max_age: 'PT2H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-05', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Query Plan Monitor', effective_from: '2026-12-21',
    title: 'Query plan regression after change', trigger_type: 'event',
    metric: 'db.slow_query_regression_x', threshold_label: 'CONFIG: >= 4× baseline',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT30M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'review_runbook',
    outputs: ['insight', 'flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-06', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Connection Pool Telemetry', effective_from: '2026-12-21',
    title: 'Connection pool saturation warning', trigger_type: 'threshold',
    metric: 'db.connections_pct', threshold_label: 'CONFIG: >= 80%',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-07', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'Data Integrity (13.6)', source: 'Allow-Listed DQ Checks', effective_from: '2026-12-21',
    title: 'Integrity divergence (control total / orphan / replica)', trigger_type: 'schedule',
    metric: 'db.integrity_failures', threshold_label: 'CONFIG: >= 1 failing check',
    persistence: '1 evaluation', cooldown: 'PT2H', stale_data_max_age: 'PT1H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'create_review_task',
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-08', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DB/App Security (13.8)', source: 'DB Audit Stream (Restricted)', effective_from: '2026-12-21',
    title: 'Privileged DB access anomaly (masked)', trigger_type: 'event',
    metric: 'dbsec.bulk_or_offrole_anomalies', threshold_label: 'CONFIG: >= 1 anomaly',
    persistence: 'Immediate', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['flag', 'risk', 'recommendation'],
  },
  {
    rule_id: 'DB-09', domain: 'appdb', lens: 'business', version: 1, status: 'active',
    owner: 'DBA Lead (13.5)', source: 'Tuning Outcome Ledger', effective_from: '2026-12-21',
    title: 'Database performance improved after tuning', trigger_type: 'schedule',
    metric: 'db.median_latency_delta_pct', threshold_label: 'CONFIG: <= -10%',
    persistence: '1 period', cooldown: 'P1D', stale_data_max_age: 'P1D',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight', 'recommendation'],
  },
  // Part D.5 — Cross-Domain Executive Roll-up (TECH-01 to TECH-04; TECH-04 restricted)
  {
    rule_id: 'TECH-01', domain: 'executive', lens: 'business', version: 1, status: 'active',
    owner: 'Executive CIO / CTO', source: 'Cross-Domain Causal Graph', effective_from: '2026-12-21',
    title: 'Top business services at risk with root-cause chain', trigger_type: 'event',
    metric: 'exec.tier0_services_at_risk', threshold_label: 'CONFIG: >= 1 degraded Tier-0',
    persistence: '1 evaluation', cooldown: 'PT1H', stale_data_max_age: 'PT15M',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight', 'flag', 'risk'],
  },
  {
    rule_id: 'TECH-02', domain: 'executive', lens: 'business', version: 1, status: 'active',
    owner: 'Reliability Reporting (13.10)', source: 'SLO Scorecard', effective_from: '2026-12-21',
    title: 'Availability & SLO attainment scorecard', trigger_type: 'schedule',
    metric: 'exec.slo_attainment_pct', threshold_label: 'Monthly/daily roll-up',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: null,
    outputs: ['insight'],
  },
  {
    rule_id: 'TECH-03', domain: 'executive', lens: 'business', version: 1, status: 'active',
    owner: 'Resilience & DR (12.7)', source: 'Recoverability Register', effective_from: '2026-12-21',
    title: 'Unproven or failed recovery services', trigger_type: 'schedule',
    metric: 'exec.unproven_recovery_count', threshold_label: 'CONFIG: >= 1 unproven/failed',
    persistence: '1 evaluation', cooldown: 'P1D', stale_data_max_age: 'PT6H',
    classification: 'internal', allowed_roles: ALL_ROLES, proposal_template: 'open_directive',
    outputs: ['flag', 'risk'],
  },
  {
    rule_id: 'TECH-04', domain: 'executive', lens: 'business', version: 1, status: 'active',
    owner: 'CISO (Restricted)', source: 'Security Posture (12.15)', effective_from: '2026-12-21',
    title: 'Restricted security posture summary (authorised executives only)', trigger_type: 'schedule',
    metric: 'exec.restricted_posture_score', threshold_label: 'PROPOSED ISO/NIST/PCI',
    persistence: '1 evaluation', cooldown: 'PT12H', stale_data_max_age: 'PT6H',
    classification: 'restricted', allowed_roles: SOC_RESTRICTED_ROLES, proposal_template: null,
    outputs: ['insight', 'flag'],
  },
];

// ── Multilingual approved UI phrases for core dynamic items (Section 5) ──
const LOCALIZED_TAGLINES: Record<IFRRLanguage, Record<string, string>> = {
  en: {},
  am: {
    'OPS-01': 'ያልተጣጣሙ ዕድሜያቸው ከ3 ቀን በላይ የሆኑ ግብይቶች',
    'OPS-02': 'ራስ-ሰር ማዛመድ መጠን ከ4-ሳምንት አማካይ በላይ ነው',
    'RSK-04': 'የJPY የውጭ ምንዛሬ ገደብ ተጥሷል (112%)',
    'SC-01': 'አዲስ የማስመሰል የማጭበርበር ዘመቻ ፍጥነት ጨምሯል',
    'SC-04': 'የሲም-ለውጥ መረጃ ምንጭ ሁኔታ አልታወቀም',
    'SC-05': 'ሊመለስ የሚችል የተሰረቀ ገንዘብ በሂሳቦች ውስጥ ተይዟል',
    'TR-03': 'የJPY የተጣራ ክፍት ቦታ ከቦርድ ገደብ በላይ ነው',
    'KN-01': 'ከፍተኛ አጠቃቀም ያለው ሰነድ ክለሳ ጊዜው አልፏል',
    'CR-01': 'የክትትል ዝርዝር ፍሰት በሪል እስቴት ጨምሯል',
  },
  om: {
    'OPS-01': 'Hojiiwwan wal hin simne kan guyyaa 3 ol turan',
    'RSK-04': 'Daangaan sharafa JPY cabsameera (112%)',
    'SC-01': 'Duulli gowwoomsaa haaraan saffisaan babalʼachaa jira',
    'SC-04': 'Maddi odeeffannoo jijjiirama SIM hin beekamne',
    'TR-03': 'Qabiyyeen JPY daangaa boordii ol taʼeera',
    'KN-01': 'Sanadni balʼinaan itti fayyadamamu yeroon haaromsaa darbeera',
  },
  ti: {
    'OPS-01': 'ዘይተሰማምዑ ልዕሊ 3 መዓልቲ ዝገበሩ ግብይታት',
    'RSK-04': 'ናይ JPY ገደብ ተጣሒሱ ኣሎ (112%)',
    'SC-01': 'ሓድሽ ዘመተ ምትላል ብፍጥነት ይውስኽ ኣሎ',
    'SC-04': 'ሓበሬታ ምቅያር SIM ኣይፍለጥን',
    'KN-01': 'ብብዝሒ ዝጥቀም ሰነድ ግዜ ግምገማኡ ሓሊፉ',
  },
  so: {
    'OPS-01': 'Xawilaadaha aan is waafaqin ee ka badan 3 maalmood',
    'RSK-04': 'Xadka sarrifka JPY waa la dhaafay (112%)',
    'SC-01': 'Olole khiyaano oo cusub ayaa si degdeg ah u socda',
    'SC-04': 'Xogta beddelka SIM lama yaqaan',
    'KN-01': 'Dukumeenti si weyn loo isticmaalo wuxuu dhaafay waqtigii dib-u-eegista',
  },
};

function severityWeight(s: IFRRSeverity): number {
  return s === 'critical' ? 100 : s === 'high' ? 80 : s === 'medium' ? 55 : s === 'low' ? 30 : 15;
}

function computeScore(
  severity: IFRRSeverity,
  confidence: number,
  exposureAmt: number,
  horizonLabel: string | null,
  domainMatch: boolean,
  recurrence: number,
  fatiguePenalty = 0
): IFRRScoreBreakdown {
  const s = Math.round(severityWeight(severity) * 0.32);
  const c = Math.round(Math.max(0, Math.min(1, confidence)) * 18);
  const e = exposureAmt > 0 ? Math.min(20, Math.round(Math.log10(exposureAmt + 1) * 3.2)) : 0;
  const u = !horizonLabel ? 4 : /hour|today|immediate|2h|24h/i.test(horizonLabel) ? 16 : /day/i.test(horizonLabel) ? 12 : 7;
  const r = domainMatch ? 12 : 6;
  const rec = Math.min(6, recurrence * 2);
  const total = Math.max(0, Math.min(100, s + c + e + u + r + rec - fatiguePenalty));
  return { total, severity: s, confidence: c, exposure: e, urgency: u, relevance: r, recurrence: rec, fatigue_penalty: fatiguePenalty };
}

function canViewRule(rule: IFRRRule, user: AuthUser): boolean {
  if (!rule.allowed_roles.includes(user.role)) return false;
  if (rule.classification === 'restricted' && user.role === 'Operations Officer') return false;
  return true;
}

export function canViewAgentHealth(user: AuthUser): boolean {
  return (
    user.role === 'Platform Administrator' ||
    user.role === 'Executive (CEO Office)' ||
    user.role === 'Risk & Compliance Officer'
  );
}

function effectiveRuleStatus(rule: IFRRRule, store: PersistedIFRRStore): IFRRRule['status'] {
  return store.rule_status_overrides[rule.rule_id] ?? rule.status;
}

function sanitizeInsightText(text: string): string {
  // Section 5: Insights never contain false-comfort words
  return text.replace(FORBIDDEN_INSIGHT_WORDS, 'within measured threshold');
}

function applyScopeMatch(
  itemScope: Record<string, string>,
  requestedScope: Record<string, string>
): boolean {
  const branch = (requestedScope.branch ?? '').trim().toLowerCase();
  if (branch && branch !== 'all') {
    const target = (itemScope.branch ?? 'all').toLowerCase();
    if (target !== 'all' && !target.includes(branch) && !branch.includes(target)) return false;
  }
  const range = (requestedScope.range ?? '').trim().toLowerCase();
  if (range === '1h') {
    // Only immediate / live items remain active in 1h scope (lets quiet state appear naturally on other domains)
    if ((itemScope.freshness ?? '') === 'periodic') return false;
  }
  const priority = (requestedScope.priority ?? '').trim().toLowerCase();
  if (priority && priority !== 'all') {
    const targetP = (itemScope.priority ?? 'all').toLowerCase();
    if (targetP !== 'all' && targetP !== priority) return false;
  }
  const segment = (requestedScope.segment ?? '').trim().toLowerCase();
  if (segment && segment !== 'all') {
    const targetS = (itemScope.segment ?? 'all').toLowerCase();
    if (targetS !== 'all' && !targetS.includes(segment)) return false;
  }
  return true;
}

interface BuildItemParams {
  item_id: string;
  rule: IFRRRule;
  category: IFRRCategory;
  chain_id: string | null;
  parent_item_id?: string | null;
  root_flag_label?: string | null;
  agent_id?: string | null;
  item_scope?: Record<string, string>;
  title: string;
  statement: string;
  key_metric: string;
  variables: Record<string, string | number>;
  severity: IFRRSeverity;
  confidence: number;
  likelihood_band?: 'low' | 'medium' | 'high' | null;
  exposure?: { amount: number; unit: string; assumptions: string } | null;
  horizon?: string | null;
  evidence: IFRREvidenceRef[];
  data_as_of: string;
  data_stale?: boolean;
  stale_note?: string | null;
  active_breach?: boolean;
  language: IFRRLanguage;
  store: PersistedIFRRStore;
  domainMatch: boolean;
}

function makeItem(p: BuildItemParams): IFRRItem | null {
  // Section 5: Quantify or omit — Risk without exposure + assumptions downgrades to Flag
  let category = p.category;
  if (category === 'risk' && (!p.exposure || !p.exposure.assumptions)) {
    category = 'flag';
  }
  const safeStatement = category === 'insight' ? sanitizeInsightText(p.statement) : p.statement;
  const localizedPrefix = p.language !== 'en' ? LOCALIZED_TAGLINES[p.language]?.[p.rule.rule_id] : undefined;
  const finalTitle = localizedPrefix ? `${localizedPrefix} — ${p.title}` : p.title;
  const severity: IFRRSeverity =
    p.data_stale && p.rule.rule_id !== 'SC-04' && p.rule.rule_id !== 'RSK-05' && (p.severity === 'high' || p.severity === 'critical')
      ? 'medium'
      : p.severity;

  const state = p.store.item_states[p.item_id];
  const fingerprint = `${severity}|${p.key_metric}|${p.variables.count ?? ''}`;
  let status: IFRRStatus = state?.status ?? 'active';
  let snoozedUntil = state?.snoozed_until ?? null;

  if (status === 'snoozed') {
    if (state?.snooze_mode === 'until_change' && state.snooze_fingerprint !== fingerprint) {
      status = 'active';
      snoozedUntil = null;
    } else if (snoozedUntil && new Date(snoozedUntil).getTime() <= Date.now()) {
      status = 'active';
      snoozedUntil = null;
    }
  }

  const score = computeScore(
    severity,
    p.confidence,
    p.exposure?.amount ?? 0,
    p.horizon ?? null,
    p.domainMatch,
    1,
    status === 'acknowledged' ? 12 : 0
  );

  const nowIso = new Date().toISOString();
  const baseHistory = state?.history ?? [
    {
      id: `IEVT-INIT-${p.item_id.slice(-4)}`,
      item_id: p.item_id,
      type: 'created',
      actor: `Rule ${p.rule.rule_id} v${p.rule.version}`,
      timestamp: p.data_as_of,
      note: `Triggered via ${p.rule.trigger_type} (${p.rule.threshold_label}).`,
    },
  ];

  return {
    item_id: p.item_id,
    tenant_id: 'agentic-bank-demo',
    domain: p.rule.domain,
    agent_id: p.agent_id ?? null,
    page_scope: p.item_scope ?? {},
    lens: p.rule.lens,
    category,
    chain_id: p.chain_id,
    parent_item_id: p.parent_item_id ?? null,
    root_flag_label: p.root_flag_label ?? null,
    rule_id: p.rule.rule_id,
    rule_version: p.rule.version,
    trigger: {
      type: p.rule.trigger_type,
      source: p.rule.source,
      threshold_label: p.rule.threshold_label,
      persistence: p.rule.persistence,
      cooldown: p.rule.cooldown,
    },
    title: finalTitle,
    statement: safeStatement,
    key_metric: p.key_metric,
    variables: p.variables,
    severity,
    confidence: p.confidence,
    likelihood_band: p.likelihood_band ?? null,
    exposure: p.exposure ?? null,
    horizon: p.horizon ?? null,
    evidence: p.evidence,
    evidence_ids: p.evidence.map((e) => e.evidence_id),
    data_as_of: p.data_as_of,
    created_at: baseHistory[baseHistory.length - 1]?.timestamp ?? p.data_as_of,
    updated_at: nowIso,
    status,
    snoozed_until: snoozedUntil,
    owner_role: p.rule.owner,
    owner_user: state?.owner_user ?? null,
    proposal_template: category === 'recommendation' ? p.rule.proposal_template : null,
    proposal_id: state?.proposal_id ?? null,
    classification: p.rule.classification,
    dedupe_key: `${p.rule.rule_id}:${category}:${p.agent_id ?? 'all'}`,
    recurrence_count: 1,
    ttl_seconds: 86400,
    degraded: false,
    language: p.language,
    data_stale: Boolean(p.data_stale),
    stale_note: p.stale_note ?? null,
    active_breach: Boolean(p.active_breach),
    score,
    history: baseHistory,
  };
}

function getRule(id: string): IFRRRule {
  return IFRR_RULE_REGISTRY.find((r) => r.rule_id === id)!;
}

function evaluateAllCandidateItems(
  db: PlatformSnapshot,
  language: IFRRLanguage,
  store: PersistedIFRRStore,
  requestedDomain: IFRRDomain,
  requestedAgentId: string | null
): { items: IFRRItem[]; dataAsOf: string; partialSources: string[] } {
  const items: IFRRItem[] = [];
  const signals = listSignals(40);
  const traces = listTraces(40);
  const nowIso = new Date().toISOString();
  const dataAsOf = nowIso;
  const partialSources: string[] = [];

  const push = (item: IFRRItem | null) => {
    if (!item) return;
    const rule = getRule(item.rule_id);
    if (effectiveRuleStatus(rule, store) !== 'active') return;
    items.push(item);
  };

  // ── 1. OPERATIONS (OPS-01, OPS-02, OPS-03, OPS-05, OPS-07) ──
  const openExc = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review');
  const openExcVal = openExc.reduce((s, e) => s + e.amount, 0);
  const highExcCount = openExc.filter((e) => e.priority === 'High').length;
  if (openExc.length >= 2) {
    const chainId = 'CHN-OPS-01';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-OPS-EXC',
      label: `${openExc.length} open reconciliation exceptions`,
      tool: 'data.query_recon_aging',
      value: `USD ${openExcVal.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      source_ref: 'T24 ↔ EthSwitch / RTGS batch',
      as_of: dataAsOf,
    };
    const flagId = 'IFRR-OPS-01-F';
    const riskId = 'IFRR-OPS-01-R';
    push(makeItem({
      item_id: flagId, rule: getRule('OPS-01'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'Addis Ababa', priority: highExcCount > 0 ? 'high' : 'medium', freshness: 'live' },
      title: 'Aged unmatched value rising on T24 ↔ EthSwitch',
      statement: `${openExc.length} unmatched exceptions totaling USD ${openExcVal.toLocaleString(undefined, { maximumFractionDigits: 0 })} (+24% WoW), ${highExcCount} high priority.`,
      key_metric: `USD ${openExcVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      variables: { count: openExc.length, value_usd: Math.round(openExcVal), high_priority: highExcCount, wow_pct: 24 },
      severity: highExcCount >= 2 ? 'high' : 'medium', confidence: 0.91,
      evidence: [evd], data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
    push(makeItem({
      item_id: riskId, rule: getRule('OPS-01'), category: 'risk', chain_id: chainId, parent_item_id: flagId,
      item_scope: { branch: 'Addis Ababa', priority: highExcCount > 0 ? 'high' : 'medium', freshness: 'live' },
      title: 'Unmatched backlog approaches 5-day ageing limit',
      statement: `If current trend holds, aged unmatched value reaches ~USD ${Math.round(openExcVal * 1.32).toLocaleString()} within 3 days; ${highExcCount} items risk SLA breach.`,
      key_metric: `USD ${Math.round(openExcVal * 1.32).toLocaleString()} proj.`,
      variables: { projection_usd: Math.round(openExcVal * 1.32), near_limit: highExcCount, limit_days: 5 },
      severity: 'high', confidence: 0.84, likelihood_band: 'medium',
      exposure: { amount: Math.round(openExcVal * 1.32), unit: 'USD', assumptions: 'Linear 3-day projection using trailing 7-day inflow velocity; excludes manual clearings.' },
      horizon: '3 days',
      evidence: [evd, { evidence_id: 'EVD-OPS-PROJ', label: 'Linear ageing projection', tool: 'calc.projection_linear', value: `USD ${Math.round(openExcVal * 1.32).toLocaleString()}`, source_ref: 'OPS-01 model', as_of: dataAsOf }],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
    push(makeItem({
      item_id: 'IFRR-OPS-01-REC', rule: getRule('OPS-01'), category: 'recommendation', chain_id: chainId, parent_item_id: riskId,
      item_scope: { branch: 'Addis Ababa', priority: highExcCount > 0 ? 'high' : 'medium', freshness: 'live' },
      title: 'Assign oldest high-priority breaks for maker-checker review',
      statement: `Route the ${Math.max(1, highExcCount)} oldest items to Reconciliation Team Lead; expected 45–60% backlog drop within 1 business day (low effort).`,
      key_metric: `${Math.max(1, highExcCount)} items`,
      variables: { assign_count: Math.max(1, highExcCount), expected_reduction: '45-60%', effort: 'Low' },
      severity: 'medium', confidence: 0.88, horizon: '1 day',
      evidence: [evd], data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
  }

  if (db.overview.reconciliationRate >= 98) {
    push(makeItem({
      item_id: 'IFRR-OPS-02-I', rule: getRule('OPS-02'), category: 'insight', chain_id: 'CHN-OPS-02',
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: 'Auto-match rate outperforming 4-week mean',
      statement: `Measured reconciliation rate is ${db.overview.reconciliationRate}% (+2.1 pp vs 4-week synthetic baseline of 96.3%) following pass P4 tolerance tuning.`,
      key_metric: `${db.overview.reconciliationRate}%`,
      variables: { rate_pct: db.overview.reconciliationRate, delta_pp: 2.1, baseline_pct: 96.3 },
      severity: 'info', confidence: 0.96,
      evidence: [{ evidence_id: 'EVD-OPS-RATE', label: 'Daily reconciliation pass rate', tool: 'data.query_recon_metrics', value: `${db.overview.reconciliationRate}%`, source_ref: 'Golden Recon P1–P7', as_of: dataAsOf }],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
  }

  const failedTx = db.transactions.filter((t) => t.status === 'Failed' || t.status === 'Pending');
  if (failedTx.length > 0) {
    const chainId = 'CHN-OPS-05';
    const sumTx = failedTx.reduce((s, t) => s + t.amount, 0);
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-OPS-TO',
      label: `${failedTx.length} pending/failed payment items`,
      tool: 'data.query_payment_status',
      value: `ETB ${sumTx.toLocaleString()}`,
      source_ref: 'Payment Intelligence feed',
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: 'IFRR-OPS-05-F', rule: getRule('OPS-05'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Timeout-unknown & failed transactions awaiting enquiry',
      statement: `${failedTx.length} items (ETB ${sumTx.toLocaleString()}) show non-terminal or failed status; switch acknowledgement delayed on EthSwitch rail.`,
      key_metric: `${failedTx.length} txns`,
      variables: { count: failedTx.length, amount_etb: sumTx },
      severity: 'medium', confidence: 0.87, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
    push(makeItem({
      item_id: 'IFRR-OPS-05-R', rule: getRule('OPS-05'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-OPS-05-F',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Potential duplicate debit / complaint exposure',
      statement: `Up to ETB ${sumTx.toLocaleString()} faces customer dispute or double-debit reversal if status enquiry is not completed before end-of-day clearing.`,
      key_metric: `ETB ${sumTx.toLocaleString()}`,
      variables: { exposure_etb: sumTx },
      severity: 'medium', confidence: 0.79, likelihood_band: 'medium',
      exposure: { amount: sumTx, unit: 'ETB', assumptions: 'Sum of pending/failed payment face values in active window.' },
      horizon: '6 hours', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
    push(makeItem({
      item_id: 'IFRR-OPS-05-REC', rule: getRule('OPS-05'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-OPS-05-R',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Run status enquiry batch before proposing reversals',
      statement: `Execute switch status enquiry first to confirm terminal state before raising maker-checker reversal proposals.`,
      key_metric: 'Pre-reversal check',
      variables: { count: failedTx.length, effort: 'Low' },
      severity: 'medium', confidence: 0.9, horizon: 'Today', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations',
    }));
  }

  // Branch insight (aggregate only — no staff naming)
  const sortedBranches = [...db.branches].sort((a, b) => b.profitability - a.profitability);
  if (sortedBranches[0]) {
    const topB = sortedBranches[0];
    push(makeItem({
      item_id: 'IFRR-OPS-07-I', rule: getRule('OPS-07'), category: 'insight', chain_id: null,
      item_scope: { branch: topB.name, freshness: 'periodic' },
      title: `${topB.name} leads peer group in ROE`,
      statement: `${topB.name} achieved ${topB.profitability}% ROE with ${topB.defaultRate}% NPL (aggregate branch metric; individual staff ranking excluded).`,
      key_metric: `${topB.profitability}% ROE`,
      variables: { branch: topB.name, roe_pct: topB.profitability, npl_pct: topB.defaultRate },
      severity: 'info', confidence: 0.95,
      evidence: [{ evidence_id: 'EVD-OPS-BR', label: 'Branch profitability ledger', tool: 'data.query_branch_kpis', value: `${topB.profitability}% ROE`, source_ref: topB.name, as_of: dataAsOf }],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'operations' || requestedDomain === 'financial',
    }));
  }

  // ── 2. FINANCIAL (FIN-01, FIN-03) ──
  const overBudgetUnits = db.financial.budgetVsActual.filter((u) => u.actualM > u.budgetM * 1.04);
  if (overBudgetUnits.length > 0) {
    const u = overBudgetUnits[0];
    const diffM = u.actualM - u.budgetM;
    const pct = Number(((diffM / Math.max(1, u.budgetM)) * 100).toFixed(1));
    const chainId = 'CHN-FIN-01';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-FIN-VAR',
      label: `${u.unit} budget variance`,
      tool: 'data.query_gl_variance',
      value: `+${pct}% (+ETB ${diffM.toFixed(1)}M)`,
      source_ref: 'FY26 Revised Budget',
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: 'IFRR-FIN-01-F', rule: getRule('FIN-01'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: `${u.unit} actuals exceed revised budget`,
      statement: `${u.unit} actual spend/volume is ETB ${u.actualM}M vs budget ETB ${u.budgetM}M (+${pct}%, variance basis: budget_revised).`,
      key_metric: `+${pct}%`,
      variables: { unit: u.unit, actual_m: u.actualM, budget_m: u.budgetM, variance_pct: pct },
      severity: pct >= 10 ? 'high' : 'medium', confidence: 0.92, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'financial',
    }));
    push(makeItem({
      item_id: 'IFRR-FIN-01-R', rule: getRule('FIN-01'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-FIN-01-F',
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: `Projected run-rate overrun on ${u.unit}`,
      statement: `Annualized variance implies ETB ${(diffM * 4).toFixed(1)}M overrun if current quarter run-rate holds without reallocation.`,
      key_metric: `ETB ${(diffM * 4).toFixed(1)}M`,
      variables: { annualized_overrun_m: Number((diffM * 4).toFixed(1)) },
      severity: 'medium', confidence: 0.78, likelihood_band: 'medium',
      exposure: { amount: Math.round(diffM * 4_000_000), unit: 'ETB', assumptions: 'Quarterly variance annualized linearly; assumes no Q4 seasonal offset.' },
      horizon: '90 days', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'financial',
    }));
    push(makeItem({
      item_id: 'IFRR-FIN-01-REC', rule: getRule('FIN-01'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-FIN-01-R',
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: `Request variance explanation from ${u.unit} owner`,
      statement: `Route structured variance memo request to Finance Controller and ${u.unit} owner before monthly close.`,
      key_metric: 'Owner review',
      variables: { unit: u.unit, effort: 'Low' },
      severity: 'low', confidence: 0.9, horizon: '5 days', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'financial',
    }));
  }

  push(makeItem({
    item_id: 'IFRR-FIN-03-I', rule: getRule('FIN-03'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Net interest income pacing ahead of plan',
    statement: `NII stands at ETB ${db.financial.niiETBB}B (+${db.financial.budgetVariancePct}% vs plan), cost-to-income ratio ${db.financial.costToIncomeRatio}%.`,
    key_metric: `ETB ${db.financial.niiETBB}B`,
    variables: { nii_b: db.financial.niiETBB, variance_pct: db.financial.budgetVariancePct, cir: db.financial.costToIncomeRatio },
    severity: 'info', confidence: 0.94,
    evidence: [{ evidence_id: 'EVD-FIN-NII', label: 'P&L NII ledger', tool: 'data.query_pnl_summary', value: `ETB ${db.financial.niiETBB}B`, source_ref: 'FY26 YTD', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'financial',
  }));

  // ── 3. RISK & TREASURY (RSK-04, TR-03, TR-01, RSK-02) ──
  const fxSignal = signals.find((s) => s.type === 'limit.breached');
  if (fxSignal) {
    const chainId = 'CHN-FX-JPY';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-FX-JPY',
      label: 'JPY Net Open Position utilization',
      tool: 'data.query_fx_nop',
      value: '112% of Board limit',
      source_ref: 'NBE/FXD/02/2026',
      as_of: fxSignal.produced_at,
    };
    push(makeItem({
      item_id: 'IFRR-TR-03-F', rule: getRule('TR-03'), category: 'flag', chain_id: chainId,
      root_flag_label: 'JPY FX NOP breach (112%)',
      item_scope: { branch: 'Head Office', freshness: 'live' },
      title: 'JPY net open position at 112% of approved limit',
      statement: `Treasury FX exposure in JPY is 112% of Board-approved limit (+12 pp over ceiling; limit type: board_approved).`,
      key_metric: '112% util.',
      variables: { utilization_pct: 112, limit_pct: 100, excess_pp: 12 },
      severity: 'high', confidence: 0.97, evidence: [evd],
      data_as_of: fxSignal.produced_at, active_breach: true, language, store,
      domainMatch: requestedDomain === 'treasury' || requestedDomain === 'risk',
    }));
    push(makeItem({
      item_id: 'IFRR-RSK-04-R', rule: getRule('RSK-04'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-TR-03-F',
      root_flag_label: 'JPY FX NOP breach (112%)',
      item_scope: { branch: 'Head Office', freshness: 'live' },
      title: 'Active FX breach under NBE/FXD/02/2026',
      statement: `A ±3% adverse JPY swing on the excess position creates ~$6.3M mark-to-market loss risk and regulatory reporting escalation.`,
      key_metric: '$6.3M MTM',
      variables: { excess_exposure_usd: 210_000_000, shock_pct: 3, var_usd: 6_300_000 },
      severity: 'critical', confidence: 0.92, likelihood_band: 'high',
      exposure: { amount: 6_300_000, unit: 'USD', assumptions: '3% FX spot shock applied to $210M JPY open exposure (synthetic treasury table).' },
      horizon: 'Immediate', evidence: [evd],
      data_as_of: fxSignal.produced_at, active_breach: true, language, store,
      domainMatch: requestedDomain === 'risk' || requestedDomain === 'treasury' || requestedDomain === 'executive',
    }));
    push(makeItem({
      item_id: 'IFRR-RSK-04-REC', rule: getRule('RSK-04'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-RSK-04-R',
      root_flag_label: 'JPY FX NOP breach (112%)',
      item_scope: { branch: 'Head Office', freshness: 'live' },
      title: 'Evaluate JPY hedge / trim proposal with ALCO',
      statement: `Submit a JPY spot/forward rebalance proposal to ALCO and Risk Committee (estimated reduction: 14–18 pp utilization; medium effort).`,
      key_metric: 'ALCO approval',
      variables: { target_utilization_pct: 95, effort: 'Medium' },
      severity: 'high', confidence: 0.9, horizon: 'Today', evidence: [evd],
      data_as_of: fxSignal.produced_at, language, store,
      domainMatch: requestedDomain === 'risk' || requestedDomain === 'treasury' || requestedDomain === 'executive',
    }));
  }

  push(makeItem({
    item_id: 'IFRR-TR-01-I', rule: getRule('TR-01'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'LCR headroom above internal warning buffer',
    statement: `Liquidity Coverage Ratio is ${db.risk.ratios.lcr2026}% (+19 pp vs 105% internal buffer, +24 pp vs 100% statutory floor).`,
    key_metric: `${db.risk.ratios.lcr2026}% LCR`,
    variables: { lcr_pct: db.risk.ratios.lcr2026, nsfr_pct: db.risk.ratios.nsfr2026, internal_buffer: 105 },
    severity: 'info', confidence: 0.96,
    evidence: [{ evidence_id: 'EVD-TR-LCR', label: 'Daily LCR snapshot', tool: 'calc.liquidity_ladder', value: `${db.risk.ratios.lcr2026}%`, source_ref: 'ALM Desk', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'treasury',
  }));

  // ── 4. FRAUD & AML (FC-03 restricted, FC-04) ──
  const openFraud = db.fraudAlerts.filter((f) => f.status === 'Open' || f.status === 'Investigating' || f.status === 'Escalated');
  if (openFraud.length > 0) {
    const totalFraudAmt = openFraud.reduce((s, f) => s + f.amount, 0);
    const chainId = 'CHN-FC-03';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-FC-RING',
      label: 'Bluestone CBS linked entity subgraph',
      tool: 'graph.detect_layering_ring',
      value: `${openFraud.length} active cases · $${totalFraudAmt.toLocaleString()}`,
      source_ref: 'AML Link Analysis',
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: 'IFRR-FC-03-F', rule: getRule('FC-03'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Linked account cluster detected across offshore shells',
      statement: `${openFraud.length} active AML alerts link Bluestone CBS to high-risk tax-haven vertices (confidence 0.89). Restricted investigation view.`,
      key_metric: `${openFraud.length} cases`,
      variables: { active_cases: openFraud.length, exposure_usd: totalFraudAmt, confidence: 0.89 },
      severity: 'high', confidence: 0.89, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'fraud',
    }));
    push(makeItem({
      item_id: 'IFRR-FC-03-R', rule: getRule('FC-03'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-FC-03-F',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Potential AML layering & late STR exposure',
      statement: `Combined flagged flow totals $${totalFraudAmt.toLocaleString()}. Escalation SLA window requires human investigator review before filing.`,
      key_metric: `$${totalFraudAmt.toLocaleString()}`,
      variables: { exposure_usd: totalFraudAmt },
      severity: 'critical', confidence: 0.85, likelihood_band: 'high',
      exposure: { amount: totalFraudAmt, unit: 'USD', assumptions: 'Gross sum of open/investigating/escalated AML alert amounts.' },
      horizon: '48 hours', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'fraud',
    }));
    push(makeItem({
      item_id: 'IFRR-FC-03-REC', rule: getRule('FC-03'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-FC-03-R',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Open consolidated AML review & evaluate freeze proposal',
      statement: `Consolidate linked cases under a single senior compliance investigator; submit temporary freeze proposal only after human review.`,
      key_metric: 'Case triage',
      variables: { cases: openFraud.length, effort: 'Medium' },
      severity: 'high', confidence: 0.88, horizon: 'Today', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'fraud',
    }));
  }

  // ── 5. SCAM DEFENSE (SC-01, SC-03, SC-04, SC-05) ──
  const scamSig = signals.find((s) => s.type === 'scam.campaign.emerging');
  if (scamSig) {
    const chainId = 'CHN-SC-01';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-SC-CMP',
      label: 'Campaign CMP-2026-014 velocity',
      tool: 'data.query_scam_campaigns',
      value: '19 reports/hr (am, en, om)',
      source_ref: 'Domain 11 Signal Bus',
      as_of: scamSig.produced_at,
    };
    push(makeItem({
      item_id: 'IFRR-SC-01-F', rule: getRule('SC-01'), category: 'flag', chain_id: chainId,
      root_flag_label: 'Emerging scam campaign (19/hr)',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Emerging impersonation campaign CMP-2026-014',
      statement: `19 reports/hr detected across Amharic, English, and Afaan Oromo via Call + SMS targeting Mobile App users.`,
      key_metric: '19 reports/hr',
      variables: { velocity_per_hr: 19, languages: 'am, en, om', campaign_id: 'CMP-2026-014' },
      severity: 'critical', confidence: 0.91, evidence: [evd],
      data_as_of: scamSig.produced_at, language, store,
      domainMatch: requestedDomain === 'scam' || requestedDomain === 'executive',
    }));
    push(makeItem({
      item_id: 'IFRR-SC-01-R', rule: getRule('SC-01'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-SC-01-F',
      root_flag_label: 'Emerging scam campaign (19/hr)',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Estimated customer loss exposure from active wave',
      statement: `Projected customer exposure is ETB 350,000–620,000 over the next 24h if campaign indicators remain unblocked.`,
      key_metric: 'ETB 485K est.',
      variables: { est_loss_low_etb: 350000, est_loss_high_etb: 620000 },
      severity: 'critical', confidence: 0.8, likelihood_band: 'high',
      exposure: { amount: 485000, unit: 'ETB', assumptions: 'Midpoint of 24h wave projection using 19/hr velocity × historical median ticket.' },
      horizon: '24 hours', evidence: [evd],
      data_as_of: scamSig.produced_at, language, store,
      domainMatch: requestedDomain === 'scam' || requestedDomain === 'executive',
    }));
    push(makeItem({
      item_id: 'IFRR-SC-01-REC', rule: getRule('SC-01'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-SC-01-R',
      root_flag_label: 'Emerging scam campaign (19/hr)',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Approve campaign indicators for blocklist & safety advisory',
      statement: `Submit candidate sender IDs and numbers to maker-checker blocklist approval and prepare multi-language safety SMS (no OTP/PIN wording).`,
      key_metric: 'Blocklist proposal',
      variables: { campaign_id: 'CMP-2026-014', effort: 'Low' },
      severity: 'critical', confidence: 0.9, horizon: '2 hours', evidence: [evd],
      data_as_of: scamSig.produced_at, language, store,
      domainMatch: requestedDomain === 'scam' || requestedDomain === 'executive',
    }));
  }

  // Tri-state SIM-change feed staleness flag (SC-04)
  partialSources.push('Telecom SIM-change feed (simulated intermittent)');
  push(makeItem({
    item_id: 'IFRR-SC-04-F', rule: getRule('SC-04'), category: 'flag', chain_id: 'CHN-SC-04',
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'SIM-change feed freshness unknown (tri-state guard)',
    statement: `When telecom feed status is unavailable, ATO guard encodes sim_change as "unknown" (never "no") and caps confidence accordingly.`,
    key_metric: 'sim_change: unknown',
    variables: { tri_state: 'unknown', fallback_mode: 'device_and_behavior' },
    severity: 'medium', confidence: 0.95, data_stale: true,
    stale_note: 'Tri-state safeguard active: missing telecom feed never treated as negative.',
    evidence: [{ evidence_id: 'EVD-SC-SIM', label: 'Telecom feed health check', tool: 'data.check_feed_freshness', value: 'unknown (simulated demo)', source_ref: 'Agent 11.5', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'scam',
  }));
  push(makeItem({
    item_id: 'IFRR-SC-03-I', rule: getRule('SC-03'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Scam interception tracking above 4-week baseline',
    statement: `Synthetic campaign benchmark records ETB 1.8M prevented losses (+3.4 pp interception rate vs prior 4-week window).`,
    key_metric: '+3.4 pp',
    variables: { prevented_etb: 1800000, delta_pp: 3.4 },
    severity: 'info', confidence: 0.9,
    evidence: [{ evidence_id: 'EVD-SC-INT', label: 'Outcome ledger benchmark', tool: 'data.query_scam_outcomes', value: '+3.4 pp', source_ref: 'Domain 11 outcomes', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'scam',
  }));

  // ── 6. CREDIT (CR-01, CR-04) ──
  const creditSig = signals.find((s) => s.type === 'credit.early_warning');
  if (creditSig) {
    const chainId = 'CHN-CR-01';
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-CR-84923',
      label: 'Borrower LN-84923 watchlist signal',
      tool: 'calc.credit_spread',
      value: 'DTI 54.1% · Collateral 1.08x',
      source_ref: 'Credit Policy v4.2',
      as_of: creditSig.produced_at,
    };
    push(makeItem({
      item_id: 'IFRR-CR-01-F', rule: getRule('CR-01'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'Addis Ababa', segment: 'Commercial', freshness: 'live' },
      title: 'Blue Nile Real Estate moved to Stage 2 watchlist',
      statement: `LN-84923 shows DTI 54.1% (policy max 50%) and collateral coverage 1.08x (RE floor 1.25x).`,
      key_metric: '54.1% DTI',
      variables: { borrower_id: 'LN-84923', dti_pct: 54.1, collateral_x: 1.08 },
      severity: 'high', confidence: 0.93, evidence: [evd],
      data_as_of: creditSig.produced_at, language, store, domainMatch: requestedDomain === 'credit',
    }));
    push(makeItem({
      item_id: 'IFRR-CR-01-R', rule: getRule('CR-01'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-CR-01-F',
      item_scope: { branch: 'Addis Ababa', segment: 'Commercial', freshness: 'live' },
      title: 'ECL provisioning & Stage 3 migration exposure',
      statement: `Shortfall vs 1.25x collateral policy implies ~ETB 12.8M incremental provision risk if valuation is not updated.`,
      key_metric: 'ETB 12.8M ECL',
      variables: { shortfall_x: 0.17, est_provision_etb: 12_800_000 },
      severity: 'high', confidence: 0.81, likelihood_band: 'medium',
      exposure: { amount: 12_800_000, unit: 'ETB', assumptions: 'Estimated incremental Stage 2→3 overlay assuming 0.17x coverage gap on facility balance.' },
      horizon: '30 days', evidence: [evd],
      data_as_of: creditSig.produced_at, language, store, domainMatch: requestedDomain === 'credit',
    }));
    push(makeItem({
      item_id: 'IFRR-CR-01-REC', rule: getRule('CR-01'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-CR-01-R',
      item_scope: { branch: 'Addis Ababa', segment: 'Commercial', freshness: 'live' },
      title: 'Order independent revaluation & credit committee review',
      statement: `Assign senior credit assessor to validate current valuation and update covenant monitoring (medium effort).`,
      key_metric: 'Revaluation',
      variables: { borrower_id: 'LN-84923', effort: 'Medium' },
      severity: 'medium', confidence: 0.89, horizon: '7 days', evidence: [evd],
      data_as_of: creditSig.produced_at, language, store, domainMatch: requestedDomain === 'credit',
    }));
  }

  push(makeItem({
    item_id: 'IFRR-CR-04-I', rule: getRule('CR-04'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Portfolio NPL ratio measured at current baseline',
    statement: `Total loan portfolio stands at ${db.credit.totalLoans.toLocaleString()} loans (AUM ETB ${db.credit.aumETBB}B), NPL ratio ${db.credit.nplRatio}%, average DTI ${db.credit.avgDTI}%.`,
    key_metric: `${db.credit.nplRatio}% NPL`,
    variables: { total_loans: db.credit.totalLoans, aum_b: db.credit.aumETBB, npl_pct: db.credit.nplRatio },
    severity: 'info', confidence: 0.96,
    evidence: [{ evidence_id: 'EVD-CR-PORT', label: 'Credit portfolio summary', tool: 'data.query_credit_portfolio', value: `${db.credit.nplRatio}% NPL`, source_ref: 'Core Credit Mart', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'credit',
  }));

  // ── 7. CUSTOMER (CU-03, CU-06) ──
  const highRiskCustomers = db.customers.records.filter((c) => c.riskLevel >= 4);
  if (highRiskCustomers.length > 0) {
    const chainId = 'CHN-CU-03';
    const sumDeposits = Math.round(highRiskCustomers.reduce((s, c) => s + c.totalDeposits, 0));
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-CU-RISK',
      label: `${highRiskCustomers.length} elevated-risk relationship records`,
      tool: 'data.query_customer_segments',
      value: `${highRiskCustomers.length} customers (risk >= 4)`,
      source_ref: 'Customer 360 Mart',
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: 'IFRR-CU-03-F', rule: getRule('CU-03'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'All', segment: highRiskCustomers[0].segment, freshness: 'periodic' },
      title: 'High-risk customer accounts queued for RM safety check',
      statement: `${highRiskCustomers.length} customers with risk level ≥ 4 require documented RM follow-up using verified outreach channels.`,
      key_metric: `${highRiskCustomers.length} accounts`,
      variables: { count: highRiskCustomers.length },
      severity: 'medium', confidence: 0.87, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'customer',
    }));
    push(makeItem({
      item_id: 'IFRR-CU-03-R', rule: getRule('CU-03'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-CU-03-F',
      item_scope: { branch: 'All', segment: highRiskCustomers[0].segment, freshness: 'periodic' },
      title: 'Customer harm & retention risk if outreach stalls',
      statement: `Delayed contact increases complaint escalation and potential deposit attrition on ETB ${sumDeposits.toLocaleString()} in balances.`,
      key_metric: `${highRiskCustomers.length} SLA watch`,
      variables: { deposits_etb: sumDeposits },
      severity: 'medium', confidence: 0.77, likelihood_band: 'medium',
      exposure: { amount: sumDeposits, unit: 'ETB', assumptions: 'Sum of deposit balances across sampled risk >= 4 accounts.' },
      horizon: '48 hours', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'customer',
    }));
    push(makeItem({
      item_id: 'IFRR-CU-03-REC', rule: getRule('CU-03'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-CU-03-R',
      item_scope: { branch: 'All', segment: highRiskCustomers[0].segment, freshness: 'periodic' },
      title: 'Assign RM safety call-backs via verified registry channels',
      statement: `Schedule RM outreach through approved channels (short code 8812 / branch visit) and confirm no active distress flag.`,
      key_metric: 'RM outreach',
      variables: { count: highRiskCustomers.length, effort: 'Low' },
      severity: 'medium', confidence: 0.89, horizon: '24 hours', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'customer',
    }));
  }

  push(makeItem({
    item_id: 'IFRR-CU-06-I', rule: getRule('CU-06'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', segment: 'Retail', freshness: 'periodic' },
    title: 'Active relationship base summary',
    statement: `Customer 360 covers ${db.customers.total.toLocaleString()} relationships with ETB ${db.customers.totalDepositsM.toLocaleString()}M total deposits.`,
    key_metric: `${db.customers.total.toLocaleString()} customers`,
    variables: { total_customers: db.customers.total, deposits_m: db.customers.totalDepositsM },
    severity: 'info', confidence: 0.98,
    evidence: [{ evidence_id: 'EVD-CU-SUM', label: 'Customer 360 summary', tool: 'data.query_customer_summary', value: `${db.customers.total}`, source_ref: 'CRM Mart', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'customer',
  }));

  // ── 8. KNOWLEDGE (KN-01, KN-05 restricted) ──
  const reviewDueDocs = db.documents.filter((d) => d.freshness === 'Review Due');
  if (reviewDueDocs.length > 0) {
    const d = reviewDueDocs[0];
    const chainId = 'CHN-KN-01';
    const evd: IFRREvidenceRef = {
      evidence_id: `EVD-KN-${d.id}`,
      label: `Document freshness: ${d.freshness}`,
      tool: 'rag.check_doc_freshness',
      value: `${d.title} (${d.version})`,
      source_ref: d.department,
      as_of: d.updatedAt,
    };
    push(makeItem({
      item_id: 'IFRR-KN-01-F', rule: getRule('KN-01'), category: 'flag', chain_id: chainId,
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: `Document overdue for review: ${d.title}`,
      statement: `${reviewDueDocs.length} repository document(s) are marked Review Due (${d.version}, updated ${d.updatedAt}). RAG results should carry a staleness notice.`,
      key_metric: `${reviewDueDocs.length} overdue`,
      variables: { doc_count: reviewDueDocs.length, doc_id: d.id, updated_at: d.updatedAt },
      severity: 'medium', confidence: 0.96, data_stale: true, stale_note: 'Policy document past scheduled review date.',
      evidence: [evd], data_as_of: d.updatedAt, language, store, domainMatch: requestedDomain === 'knowledge',
    }));
    push(makeItem({
      item_id: 'IFRR-KN-01-R', rule: getRule('KN-01'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-KN-01-F',
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: 'Staff or RAG answers may cite outdated guidance',
      statement: `Continued retrieval of Review Due policy text creates compliance and operational inconsistency across ${d.department} queries.`,
      key_metric: `${d.chunkCount} chunks`,
      variables: { chunks: d.chunkCount },
      severity: 'medium', confidence: 0.85, likelihood_band: 'medium',
      exposure: { amount: d.chunkCount, unit: 'indexed chunks', assumptions: 'Count of active vector chunks served from overdue document version.' },
      horizon: '14 days', evidence: [evd],
      data_as_of: d.updatedAt, language, store, domainMatch: requestedDomain === 'knowledge',
    }));
    push(makeItem({
      item_id: 'IFRR-KN-01-REC', rule: getRule('KN-01'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-KN-01-R',
      item_scope: { branch: 'All', freshness: 'periodic' },
      title: 'Assign policy owner to re-attest or supersede document',
      statement: `Trigger owner review workflow for "${d.title}" and mark previous revision Superseded once approved.`,
      key_metric: 'Owner review',
      variables: { doc_id: d.id, effort: 'Low' },
      severity: 'medium', confidence: 0.92, horizon: '7 days', evidence: [evd],
      data_as_of: d.updatedAt, language, store, domainMatch: requestedDomain === 'knowledge',
    }));
  }

  push(makeItem({
    item_id: 'IFRR-KN-01-I', rule: getRule('KN-01'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Active knowledge corpus inventory',
    statement: `${db.documents.length} institutional documents indexed (${db.documents.filter((x) => x.freshness === 'Current').length} Current, ${reviewDueDocs.length} Review Due).`,
    key_metric: `${db.documents.length} docs`,
    variables: { total_docs: db.documents.length, current_docs: db.documents.filter((x) => x.freshness === 'Current').length },
    severity: 'info', confidence: 0.99,
    evidence: [{ evidence_id: 'EVD-KN-CORP', label: 'Knowledge catalog count', tool: 'rag.list_metadata', value: `${db.documents.length} docs`, source_ref: 'Enterprise RAG', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'knowledge',
  }));

  // ── 9. REGULATORY (CO-02) ──
  push(makeItem({
    item_id: 'IFRR-CO-02-F', rule: getRule('CO-02'), category: 'flag', chain_id: 'CHN-CO-02',
    item_scope: { branch: 'Head Office', freshness: 'periodic' },
    title: 'Directive obligation mapping check pending',
    statement: `NBE/FXD/02/2026 limit monitoring requires alignment between Treasury NOP alerts and updated regulatory policy appendix.`,
    key_metric: '1 pending clause',
    variables: { directive: 'NBE/FXD/02/2026', unmapped: 1 },
    severity: 'medium', confidence: 0.88,
    evidence: [{ evidence_id: 'EVD-CO-DIR', label: 'Regulatory register', tool: 'data.query_obligations', value: 'NBE/FXD/02/2026', source_ref: 'Compliance Horizon', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'regulatory',
  }));
  push(makeItem({
    item_id: 'IFRR-CO-02-R', rule: getRule('CO-02'), category: 'risk', chain_id: 'CHN-CO-02', parent_item_id: 'IFRR-CO-02-F',
    item_scope: { branch: 'Head Office', freshness: 'periodic' },
    title: 'Compliance gap exposure on FX threshold reporting',
    statement: `Unmapped internal escalation clause risks inconsistent reporting during NBE supervisory inspection.`,
    key_metric: '1 policy gap',
    variables: { clauses: 1 },
    severity: 'medium', confidence: 0.82, likelihood_band: 'medium',
    exposure: { amount: 1, unit: 'regulatory finding', assumptions: 'Estimated supervisory finding count if appendix remains unmapped.' },
    horizon: '14 days',
    evidence: [{ evidence_id: 'EVD-CO-GAP', label: 'Policy–regulation diff', tool: 'rag.check_clause_diff', value: '1 clause gap', source_ref: 'NBE/FXD/02/2026', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'regulatory',
  }));
  push(makeItem({
    item_id: 'IFRR-CO-02-REC', rule: getRule('CO-02'), category: 'recommendation', chain_id: 'CHN-CO-02', parent_item_id: 'IFRR-CO-02-R',
    item_scope: { branch: 'Head Office', freshness: 'periodic' },
    title: 'Draft policy amendment linking FX limit breach playbook',
    statement: `Assign Compliance Policy Owner to map clause NBE/FXD/02/2026 §4.2 into the approved Treasury limit schedule.`,
    key_metric: 'Policy draft',
    variables: { effort: 'Low' },
    severity: 'medium', confidence: 0.89, horizon: '7 days',
    evidence: [{ evidence_id: 'EVD-CO-DIR', label: 'Regulatory register', tool: 'data.query_obligations', value: 'NBE/FXD/02/2026', source_ref: 'Compliance Horizon', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'regulatory',
  }));

  // ── 10. STRATEGIC / EXECUTIVE ROOT-FLAG CHAIN (ST-04) ──
  push(makeItem({
    item_id: 'IFRR-ST-04-I', rule: getRule('ST-04'), category: 'insight', chain_id: 'CHN-FX-JPY',
    root_flag_label: 'JPY FX NOP breach → Risk & Reg escalation',
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'Cross-domain root flag linking Treasury, Risk & Compliance',
    statement: `Signal bus correlates 112% JPY NOP breach across Treasury, Enterprise Risk, and NBE Compliance reporting.`,
    key_metric: '3 domains linked',
    variables: { domains_linked: 3, root_signal: 'limit.breached' },
    severity: 'info', confidence: 0.91,
    evidence: [{ evidence_id: 'EVD-ST-BUS', label: 'Signal bus correlation', tool: 'signals.correlate_chains', value: '3 linked domains', source_ref: 'Signal Bus', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'strategic' || requestedDomain === 'executive',
  }));

  // ── 11. AGENT-HEALTH LENS (AH-01, AH-04, AH-05, AH-06, AH-07) ──
  const degradedConnectors = db.connectors.filter((c) => c.status === 'Degraded');
  if (degradedConnectors.length > 0) {
    const c = degradedConnectors[0];
    const chainId = 'CHN-AH-04';
    const evd: IFRREvidenceRef = {
      evidence_id: `EVD-AH-${c.id}`,
      label: `Connector degraded: ${c.name}`,
      tool: 'ops.connector_health',
      value: `${c.status} · last sync ${c.lastSyncAt}`,
      source_ref: c.endpointLabel,
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: 'IFRR-AH-04-F', rule: getRule('AH-04'), category: 'flag', chain_id: chainId,
      agent_id: 'agent-ops-lead',
      item_scope: { branch: 'All', freshness: 'live' },
      title: `Connector degraded: ${c.name}`,
      statement: `Simulated banking feed ${c.name} (${c.mode}) reports Degraded status; downstream agent grounding may rely on cached figures.`,
      key_metric: 'Degraded',
      variables: { connector: c.name, mode: c.mode, degraded_count: degradedConnectors.length },
      severity: 'high', confidence: 0.98, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: 'IFRR-AH-04-R', rule: getRule('AH-04'), category: 'risk', chain_id: chainId, parent_item_id: 'IFRR-AH-04-F',
      agent_id: 'agent-ops-lead',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Stale context risk across dependent agents',
      statement: `Agents reading ${c.name} may emit outdated balances until connector sync returns to healthy state.`,
      key_metric: `${degradedConnectors.length} feed(s)`,
      variables: { impacted_agents: 2 },
      severity: 'high', confidence: 0.86, likelihood_band: 'medium',
      exposure: { amount: 2, unit: 'dependent agents', assumptions: 'Count of agents directly referencing degraded connector feed.' },
      horizon: '2 hours', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: 'IFRR-AH-04-REC', rule: getRule('AH-04'), category: 'recommendation', chain_id: chainId, parent_item_id: 'IFRR-AH-04-R',
      agent_id: 'agent-ops-lead',
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Run connector recovery sync & verify checksum',
      statement: `Trigger simulated resync from Platform Administration and confirm trace freshness timestamps advance.`,
      key_metric: 'Resync feed',
      variables: { connector: c.name, effort: 'Low' },
      severity: 'medium', confidence: 0.94, horizon: 'Today', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
  }

  const failedTraces = traces.filter((t) => !t.verifier_report.overall_passed);
  const passRate = traces.length > 0 ? Math.round(((traces.length - failedTraces.length) / traces.length) * 100) : 100;
  push(makeItem({
    item_id: 'IFRR-AH-01-I', rule: getRule('AH-01'), category: 'insight', chain_id: 'CHN-AH-01',
    agent_id: requestedAgentId,
    item_scope: { branch: 'All', freshness: 'live' },
    title: '9-Check Verifier execution summary',
    statement: `${passRate}% of ${traces.length} recorded execution trace(s) passed all verifier checks${getGlobalKillSwitch() ? ' (global kill switch active)' : ''}.`,
    key_metric: `${passRate}% pass`,
    variables: { traces_total: traces.length, traces_failed: failedTraces.length, pass_rate_pct: passRate },
    severity: 'info', confidence: 0.99,
    evidence: [{ evidence_id: 'EVD-AH-VER', label: 'Execution trace verifier ledger', tool: 'verifier.audit_summary', value: `${passRate}% (${traces.length} traces)`, source_ref: 'Volume 0 Engine', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: true,
  }));

  if (failedTraces.length > 0) {
    const evd: IFRREvidenceRef = {
      evidence_id: 'EVD-AH-VFAIL',
      label: `${failedTraces.length} trace(s) failed verifier`,
      tool: 'verifier.list_failures',
      value: `${failedTraces.length} failed`,
      source_ref: failedTraces[0].execution_id,
      as_of: failedTraces[0].completed_at,
    };
    push(makeItem({
      item_id: 'IFRR-AH-01-F', rule: getRule('AH-01'), category: 'flag', chain_id: 'CHN-AH-01',
      agent_id: requestedAgentId,
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Verifier check failures recorded in recent traces',
      statement: `${failedTraces.length} execution trace(s) failed one or more of the 9 verifier checks and triggered fallback/warning handling.`,
      key_metric: `${failedTraces.length} failed`,
      variables: { failed_count: failedTraces.length, latest_exec: failedTraces[0].execution_id },
      severity: 'high', confidence: 0.96, evidence: [evd],
      data_as_of: failedTraces[0].completed_at, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: 'IFRR-AH-01-R', rule: getRule('AH-01'), category: 'risk', chain_id: 'CHN-AH-01', parent_item_id: 'IFRR-AH-01-F',
      agent_id: requestedAgentId,
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Unsupported claim risk if verifier failures trend upward',
      statement: `Repeated failures risk degraded answers or extra human review workload across ${failedTraces.length} recent trace(s).`,
      key_metric: `${failedTraces.length} traces`,
      variables: { failed_count: failedTraces.length },
      severity: 'medium', confidence: 0.84, likelihood_band: 'medium',
      exposure: { amount: failedTraces.length, unit: 'failed traces', assumptions: 'Direct count from active execution trace ledger.' },
      horizon: 'Today', evidence: [evd],
      data_as_of: failedTraces[0].completed_at, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: 'IFRR-AH-01-REC', rule: getRule('AH-01'), category: 'recommendation', chain_id: 'CHN-AH-01', parent_item_id: 'IFRR-AH-01-R',
      agent_id: requestedAgentId,
      item_scope: { branch: 'All', freshness: 'live' },
      title: 'Inspect failed verifier checks in Traces & Evals',
      statement: `Review claim-evidence linkage on ${failedTraces[0].execution_id} and propose prompt/schema tightening via maker-checker.`,
      key_metric: 'Inspect trace',
      variables: { execution_id: failedTraces[0].execution_id, effort: 'Medium' },
      severity: 'medium', confidence: 0.9, horizon: 'Today', evidence: [evd],
      data_as_of: failedTraces[0].completed_at, language, store, domainMatch: true,
    }));
  }

  const blockedAgents = db.agents.filter((a) => a.status === 'Blocked');
  if (blockedAgents.length > 0 && (!requestedAgentId || blockedAgents.some((a) => a.id === requestedAgentId))) {
    const ba = requestedAgentId ? blockedAgents.find((a) => a.id === requestedAgentId) ?? blockedAgents[0] : blockedAgents[0];
    const chainId = `CHN-AH-05-${ba.id}`;
    const evd: IFRREvidenceRef = {
      evidence_id: `EVD-AH-${ba.id}`,
      label: `Agent status: ${ba.status}`,
      tool: 'agents.runtime_health',
      value: `${ba.name} (${ba.accuracy}% acc)`,
      source_ref: ba.workspace,
      as_of: dataAsOf,
    };
    push(makeItem({
      item_id: `IFRR-AH-05-F-${ba.id}`, rule: getRule('AH-05'), category: 'flag', chain_id: chainId,
      agent_id: ba.id,
      item_scope: { branch: 'All', freshness: 'live' },
      title: `${ba.name} currently in Blocked state`,
      statement: `${ba.name} (${ba.domain}) is Blocked awaiting approval/dependency; measured accuracy ${ba.accuracy}%, ${ba.tasksCompleted} tasks completed.`,
      key_metric: 'Blocked',
      variables: { agent: ba.name, accuracy_pct: ba.accuracy, tasks: ba.tasksCompleted },
      severity: 'medium', confidence: 0.97, evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: `IFRR-AH-05-R-${ba.id}`, rule: getRule('AH-05'), category: 'risk', chain_id: chainId, parent_item_id: `IFRR-AH-05-F-${ba.id}`,
      agent_id: ba.id,
      item_scope: { branch: 'All', freshness: 'live' },
      title: `Downstream workflow stall on ${ba.domain}`,
      statement: `Dependent orchestrations waiting on ${ba.name} experience elevated latency until unblocked or reassigned.`,
      key_metric: `${ba.dependencies.length} deps`,
      variables: { dependencies: ba.dependencies.length },
      severity: 'medium', confidence: 0.81, likelihood_band: 'medium',
      exposure: { amount: Math.max(1, ba.dependencies.length), unit: 'dependent steps', assumptions: 'Count of direct dependencies registered on the agent node.' },
      horizon: 'Today', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
    push(makeItem({
      item_id: `IFRR-AH-05-REC-${ba.id}`, rule: getRule('AH-05'), category: 'recommendation', chain_id: chainId, parent_item_id: `IFRR-AH-05-R-${ba.id}`,
      agent_id: ba.id,
      item_scope: { branch: 'All', freshness: 'live' },
      title: `Review pending gate for ${ba.name}`,
      statement: `Inspect pending human approval or connector dependency in the agent workspace before resuming.`,
      key_metric: 'Unblock gate',
      variables: { agent: ba.name, effort: 'Low' },
      severity: 'medium', confidence: 0.9, horizon: 'Today', evidence: [evd],
      data_as_of: dataAsOf, language, store, domainMatch: true,
    }));
  }

  // AH-06 unmapped payment code / dictionary gap
  push(makeItem({
    item_id: 'IFRR-AH-06-F', rule: getRule('AH-06'), category: 'flag', chain_id: 'CHN-AH-06',
    agent_id: requestedAgentId ?? 'agent-recon',
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Unmapped ISO/switch code detected in G1 dictionary check',
    statement: `1 raw payment event code mapped to timeout_unknown rather than an explicit dictionary entry during synthetic benchmark evaluation.`,
    key_metric: '1 unmapped code',
    variables: { unmapped_count: 1, dictionary_version: 'G1-2026.12' },
    severity: 'medium', confidence: 0.93,
    evidence: [{ evidence_id: 'EVD-AH-G1', label: 'Payment Intel taxonomy check', tool: 'ifrr.dictionary_diff', value: '1 unmapped code', source_ref: 'G1-2026.12', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: true,
  }));
  push(makeItem({
    item_id: 'IFRR-AH-06-R', rule: getRule('AH-06'), category: 'risk', chain_id: 'CHN-AH-06', parent_item_id: 'IFRR-AH-06-F',
    agent_id: requestedAgentId ?? 'agent-recon',
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Semantic drift risk on unrecognized failure reasons',
    statement: `Accumulating unmapped switch codes skews failure attribution metrics and slows downstream root-cause triage.`,
    key_metric: 'Drift watch',
    variables: { unmapped_count: 1 },
    severity: 'low', confidence: 0.8, likelihood_band: 'low',
    exposure: { amount: 1, unit: 'taxonomy gap', assumptions: 'Single unmapped event code observed in Payment Intelligence synthetic batch.' },
    horizon: '7 days',
    evidence: [{ evidence_id: 'EVD-AH-G1', label: 'Payment Intel taxonomy check', tool: 'ifrr.dictionary_diff', value: '1 unmapped code', source_ref: 'G1-2026.12', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: true,
  }));
  push(makeItem({
    item_id: 'IFRR-AH-06-REC', rule: getRule('AH-06'), category: 'recommendation', chain_id: 'CHN-AH-06', parent_item_id: 'IFRR-AH-06-R',
    agent_id: requestedAgentId ?? 'agent-recon',
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: 'Extend G1 dictionary mapping for new switch code',
    statement: `Submit a versioned G1 dictionary update via maker-checker approval rather than relying on fallback classification.`,
    key_metric: 'Extend G1',
    variables: { effort: 'Low' },
    severity: 'low', confidence: 0.91, horizon: '7 days',
    evidence: [{ evidence_id: 'EVD-AH-G1', label: 'Payment Intel taxonomy check', tool: 'ifrr.dictionary_diff', value: '1 unmapped code', source_ref: 'G1-2026.12', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: true,
  }));

  const echoCount = traces.filter((t) => Boolean(t.handoff_envelope)).length;
  push(makeItem({
    item_id: 'IFRR-AH-07-I', rule: getRule('AH-07'), category: 'insight', chain_id: null,
    agent_id: requestedAgentId,
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'G2 handoff envelope coverage',
    statement: `${echoCount} of ${traces.length} recorded orchestration trace(s) carry typed handoff envelopes with constraint-echo fields.`,
    key_metric: `${echoCount}/${traces.length}`,
    variables: { enveloped_traces: echoCount, total_traces: traces.length },
    severity: 'info', confidence: 0.97,
    evidence: [{ evidence_id: 'EVD-AH-G2', label: 'Handoff envelope ledger', tool: 'ifrr.verify_constraint_echo', value: `${echoCount}/${traces.length}`, source_ref: 'Orchestration Engine', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: true,
  }));

  // Volume 7 Ontology Health Dynamic Items (OT-01 to OT-06)
  try {
    const onts = loadAllOntologies();
    const ontState = loadOntologyState();
    const allLabels = Array.from(onts.values()).flatMap((o) => o.labels);
    const draftLocalLabels = allLabels.filter((l) => l.lang !== 'en' && l.review_status === 'machine_draft').length;
    const allStandards = Array.from(onts.values()).flatMap((o) => o.standards);
    const proposedStandards = allStandards.filter((s) => s.verification === 'proposed').length;
    const blockViolations = ontState.validation_violations.filter((v) => v.severity === 'block').length;
    const cwFailures = ontState.crosswalk_failures.length;

    if (ontState.unresolved_terms.length > 0) {
      push(makeItem({
        item_id: 'IFRR-OT-01-F', rule: getRule('OT-01'), category: 'flag', chain_id: 'CHN-OT-01',
        agent_id: requestedAgentId ?? 'agent-orch',
        item_scope: { branch: 'All', freshness: 'live' },
        title: `${ontState.unresolved_terms.length} unresolved term(s) abstained across namespaces`,
        statement: `Resolve-term queries fell below the 0.45 confidence threshold and safely abstained instead of hallucinating concept mappings.`,
        key_metric: `${ontState.unresolved_terms.length} unresolved`,
        variables: { count: ontState.unresolved_terms.length },
        severity: 'low', confidence: 0.94,
        evidence: [{ evidence_id: 'EVD-OT-01', label: 'Unresolved term log', tool: 'ontology.resolve_term', value: `${ontState.unresolved_terms.length} items`, source_ref: 'data/ontology-state.json', as_of: dataAsOf }],
        data_as_of: dataAsOf, language, store, domainMatch: true,
      }));
    }
    if (blockViolations > 0) {
      push(makeItem({
        item_id: 'IFRR-OT-02-F', rule: getRule('OT-02'), category: 'flag', chain_id: 'CHN-OT-02',
        agent_id: requestedAgentId ?? 'agent-orch',
        item_scope: { branch: 'All', freshness: 'live' },
        title: `${blockViolations} ontology block constraint violation(s) intercepted`,
        statement: `Runtime validate_output blocked schema/negative-constraint violations (includes fixture verification runs).`,
        key_metric: `${blockViolations} blocked`,
        variables: { count: blockViolations },
        severity: 'medium', confidence: 0.96,
        evidence: [{ evidence_id: 'EVD-OT-02', label: 'Constraint enforcement log', tool: 'ontology.validate_output', value: `${blockViolations} blocks`, source_ref: 'Volume 7 Validator', as_of: dataAsOf }],
        data_as_of: dataAsOf, language, store, domainMatch: true,
      }));
    }
    if (cwFailures > 0) {
      push(makeItem({
        item_id: 'IFRR-OT-03-F', rule: getRule('OT-03'), category: 'flag', chain_id: 'CHN-OT-03',
        agent_id: requestedAgentId ?? 'agent-orch',
        item_scope: { branch: 'All', freshness: 'live' },
        title: `${cwFailures} unmapped/unapproved handoff field(s) rejected`,
        statement: `Crosswalk fail-closed guard prevented unapproved or internal fields from crossing agent namespace boundaries.`,
        key_metric: `${cwFailures} rejected`,
        variables: { count: cwFailures },
        severity: 'medium', confidence: 0.98,
        evidence: [{ evidence_id: 'EVD-OT-03', label: 'Crosswalk rejection log', tool: 'ontology.crosswalk_translate', value: `${cwFailures} rejected`, source_ref: 'pilot_crosswalks.yaml', as_of: dataAsOf }],
        data_as_of: dataAsOf, language, store, domainMatch: true,
      }));
    }
    if (draftLocalLabels > 0) {
      push(makeItem({
        item_id: 'IFRR-OT-04-F', rule: getRule('OT-04'), category: 'flag', chain_id: 'CHN-OT-04',
        agent_id: requestedAgentId ?? 'agent-scam-intake',
        item_scope: { branch: 'All', freshness: 'periodic' },
        title: `${draftLocalLabels} local-language labels await native-speaker approval`,
        statement: `Amharic, Afaan Oromo, Tigrinya, and Somali labels are marked machine_draft and blocked from customer-facing templates until approved.`,
        key_metric: `${draftLocalLabels} drafts`,
        variables: { count: draftLocalLabels },
        severity: 'low', confidence: 0.99,
        evidence: [{ evidence_id: 'EVD-OT-04', label: 'Label review queue', tool: 'ontology.labels', value: `${draftLocalLabels} machine_draft`, source_ref: 'server/ontology/library/*/labels.yaml', as_of: dataAsOf }],
        data_as_of: dataAsOf, language, store, domainMatch: true,
      }));
    }
    if (proposedStandards > 0) {
      push(makeItem({
        item_id: 'IFRR-OT-06-F', rule: getRule('OT-06'), category: 'flag', chain_id: 'CHN-OT-06',
        agent_id: requestedAgentId ?? 'agent-orch',
        item_scope: { branch: 'All', freshness: 'periodic' },
        title: `${proposedStandards} BIAN/FIBO/ISO/NBE anchors awaiting SME verification`,
        statement: `All standards anchors stay strictly PROPOSED and excluded from customer-facing/regulatory output until a named SME records verified_by.`,
        key_metric: `${proposedStandards} proposed`,
        variables: { count: proposedStandards },
        severity: 'low', confidence: 0.99,
        evidence: [{ evidence_id: 'EVD-OT-06', label: 'Standards anchor registry', tool: 'ontology.standards', value: `${proposedStandards}/${allStandards.length} proposed`, source_ref: 'server/ontology/library/*/standards.yaml', as_of: dataAsOf }],
        data_as_of: dataAsOf, language, store, domainMatch: true,
      }));
    }
  } catch {
    // Keep IFRR responsive even if ontology YAML is being edited
  }

  // ── 12. INFRASTRUCTURE INTELLIGENCE & APP/DB INTELLIGENCE ──
  const collectors = getCollectorStatuses();
  const dataGaps = collectors.filter((c) => c.status === 'data_gap');
  const appDb = getAppDbOverview();

  push(makeItem({
    item_id: 'IFRR-INF-01-F', rule: getRule('INF-01'), category: 'flag', chain_id: 'CHN-INF-01',
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'EthSwitch primary uplink packet loss (37 downstream alarms collapsed)',
    statement: 'Topology correlator isolated root candidate WAN-ETHSWITCH-PRI-01 with 37 suppressed Card/ATM/POS symptoms (SYNTHETIC).',
    key_metric: '38 → 1 incident',
    variables: { raw_alarms: 38, branches_impacted: 42 },
    severity: 'critical', confidence: 0.89,
    evidence: [{ evidence_id: 'EVD-INF-01', label: 'Topology correlation', tool: 'det.topology_correlator', value: '14.2% packet loss', source_ref: 'INC-INFRA-2041', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-INF-01-R', rule: getRule('INF-01'), category: 'risk', chain_id: 'CHN-INF-01', parent_item_id: 'IFRR-INF-01-F',
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'Interbank Card/ATM/POS decline exposure (~ETB 3.15M/hr proxy)',
    statement: 'Estimated value-at-risk during peak hours (Medium confidence, SYNTHETIC). Verify secondary fiber readiness before manual switchover.',
    key_metric: 'ETB 3.15M/hr',
    variables: { var_etb: 3150000 },
    severity: 'critical', confidence: 0.74, likelihood_band: 'high',
    exposure: { amount: 3150000, unit: 'ETB', assumptions: 'Historical peak-hour fee & switch volume × 6.4% decline delta (SYNTHETIC).' },
    evidence: [{ evidence_id: 'EVD-INF-01R', label: 'Blast radius', tool: 'cmdb.blast_radius', value: '42 branches, 3 Tier-0/1 services', source_ref: 'SVC-CARD-AUTH', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-INF-01-REC', rule: getRule('INF-01'), category: 'recommendation', chain_id: 'CHN-INF-01', parent_item_id: 'IFRR-INF-01-R',
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'Run R0 EthSwitch secondary route health check',
    statement: 'Execute signed read-only probe rb-net-ethswitch-failover-prep to verify backup fiber latency before Network Ops cutover.',
    key_metric: 'R0 read-only',
    variables: { runbook_id: 'rb-net-ethswitch-failover-prep' },
    severity: 'high', confidence: 0.91,
    evidence: [{ evidence_id: 'EVD-INF-01REC', label: 'Signed Runbook', tool: 'execution.runbook', value: 'v2.1.0 signed', source_ref: 'rb-net-ethswitch-failover-prep', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'executive',
  }));
  if (dataGaps.length > 0) {
    push(makeItem({
      item_id: 'IFRR-INF-02-F', rule: getRule('INF-02'), category: 'flag', chain_id: 'CHN-INF-02',
      item_scope: { branch: 'All', freshness: 'live' },
      title: `${dataGaps.length} telemetry collectors in DATA GAP state`,
      statement: `${dataGaps.map((g) => g.name).join(' · ')}. Missing telemetry is flagged explicitly — never reported as healthy.`,
      key_metric: `${dataGaps.length} silent`,
      variables: { count: dataGaps.length },
      severity: 'high', confidence: 0.98, data_stale: true,
      stale_note: 'Silent collectors require explicit investigation before claiming healthy status.',
      evidence: [{ evidence_id: 'EVD-INF-GAP', label: 'Collector health watchdog', tool: 'telemetry.watchdog', value: `${dataGaps.length} gaps`, source_ref: 'COL-BR-UPS / COL-DB-DR-REDO', as_of: dataAsOf }],
      data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'appdb',
    }));
  }
  push(makeItem({
    item_id: 'IFRR-INF-03-I', rule: getRule('INF-03'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'live' },
    title: `ATM unmapped vendor codes at ${ATM_FLEET_SUMMARY.unmapped_error_code_rate_pct}% (${ATM_FLEET_SUMMARY.offline_power_loss} power vs ${ATM_FLEET_SUMMARY.offline_device_fault} device faults)`,
    statement: 'Vendor codes M-79X (NCR) and WC-402F (Wincor) queued for taxonomy mapping; power outages separated from hardware faults.',
    key_metric: `${ATM_FLEET_SUMMARY.unmapped_error_code_rate_pct}% unmapped`,
    variables: { unmapped_pct: ATM_FLEET_SUMMARY.unmapped_error_code_rate_pct },
    severity: 'medium', confidence: 0.92,
    evidence: [{ evidence_id: 'EVD-ATM-MAP', label: 'Vendor taxonomy mapper', tool: 'atm.taxonomy', value: '19/396 unmapped', source_ref: 'VENDOR_ERROR_TAXONOMY', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  // Restricted Cyber IFRR item (strictly filtered by canViewRule using SOC_RESTRICTED_ROLES + restricted clearance)
  push(makeItem({
    item_id: 'IFRR-INF-SEC-01-F', rule: getRule('INF-SEC-01'), category: 'flag', chain_id: 'CHN-INF-SEC',
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'SOC Restricted: Password spraying & ransomware precursor alerts',
    statement: '2 critical SYNTHETIC cases queued with PROPOSED MITRE ATT&CK labels. Manual-only containment enforced by P-SEC-01.',
    key_metric: '2 critical (manual)',
    variables: { cases: 2 },
    severity: 'critical', confidence: 0.85,
    evidence: [{ evidence_id: 'EVD-SOC-IFRR', label: 'SOC Workbench', tool: 'det.soc_correlator', value: 'SOC-2026-0891, SOC-2026-0894', source_ref: 'PROPOSED ATT&CK', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-INF-SEC-01-REC', rule: getRule('INF-SEC-01'), category: 'recommendation', chain_id: 'CHN-INF-SEC', parent_item_id: 'IFRR-INF-SEC-01-F',
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'SOC Analyst review manual containment checklist (no auto-execution)',
    statement: 'Open restricted Security Operations tab to inspect evidence, blast radius, rollback steps, and analyst commands. P-SEC-01 blocks automated execution.',
    key_metric: 'Manual-only (P-SEC-01)',
    variables: { mode: 'manual_only' },
    severity: 'critical', confidence: 0.94,
    evidence: [{ evidence_id: 'EVD-SOC-PSEC', label: 'Policy Engine', tool: 'policy.P-SEC-01', value: 'ENFORCED', source_ref: 'P-SEC-01', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure' || requestedDomain === 'executive',
  }));

  // App & Database IFRR items
  const mobApp = appDb.applications[0];
  push(makeItem({
    item_id: 'IFRR-ADB-01-F', rule: getRule('ADB-01'), category: 'flag', chain_id: 'CHN-ADB-01',
    item_scope: { branch: 'All', freshness: 'live' },
    title: `Mobile Banking SLO burning ${mobApp.burn_rate_1h}× (correlated to CHG-2026-1192)`,
    statement: `Error budget remaining ${mobApp.error_budget_remaining_pct}%, p95 latency ${mobApp.p95_latency_ms}ms post rollout.`,
    key_metric: `${mobApp.burn_rate_1h}× burn`,
    variables: { burn_rate: mobApp.burn_rate_1h },
    severity: 'high', confidence: 0.87,
    evidence: [{ evidence_id: 'EVD-ADB-01', label: 'Change correlator', tool: 'det.change_correlator', value: 'Score 0.87', source_ref: 'CHG-2026-1192', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb' || requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-ADB-02-F', rule: getRule('ADB-02'), category: 'flag', chain_id: 'CHN-ADB-02',
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'Core T24 DR lag 184s & active POSTING_QUEUE lock chain (19 waiting)',
    statement: 'Read-only diagnostic runbook allowed (R0); failover/index/kill actions require maker-checker + CAB under P-DB-01.',
    key_metric: '184s lag',
    variables: { lag_sec: 184 },
    severity: 'high', confidence: 0.92,
    evidence: [{ evidence_id: 'EVD-ADB-02', label: 'DB Lock-Chain Inspector', tool: 'db.readonly_inspector', value: 'SID 412 blocking 19', source_ref: 'DB-CORE-T24-PRI', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb' || requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-ADB-03-I', rule: getRule('ADB-03'), category: 'insight', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'EOD Interest Batch projected +38 min past 04:00 EAT SLA',
    statement: 'Downstream GL consolidation and NBE daily extract inherit critical-path slip unless DB lock wait clears.',
    key_metric: '+38m overrun',
    variables: { overrun_min: 38 },
    severity: 'high', confidence: 0.84,
    evidence: [{ evidence_id: 'EVD-ADB-03', label: 'Batch Critical Path', tool: 'det.batch_watcher', value: '18,420 queued', source_ref: 'BATCH-T24-EOD-INTEREST', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb',
  }));

  // Additional Part D Representative Live Items (RBAC-filtered before count/rank)
  push(makeItem({
    item_id: 'IFRR-INF-07-F', rule: getRule('INF-07'), category: 'flag', chain_id: null,
    item_scope: { branch: 'Addis Ababa', freshness: 'live' },
    title: '3 ATMs predicted to run out of cash within 12h (handoff → Cash Flow 7.3)',
    statement: 'ATM-AA-0142 (4.5h), ATM-AA-0311 (7.2h), and ATM-DD-0049 (11.0h) queued for replenishment scheduling.',
    key_metric: '3 ATMs / <=12h',
    variables: { count: 3 },
    severity: 'high', confidence: 0.86,
    evidence: [{ evidence_id: 'EVD-INF-07', label: 'ATM cash depletion model', tool: 'atm.cash_forecast', value: '3 urgent/high', source_ref: 'HANDOFF-7.3', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  push(makeItem({
    item_id: 'IFRR-INF-10-F', rule: getRule('INF-10'), category: 'flag', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: '2 services unproven/failed for recovery (restore proof overdue or checksum failed)',
    statement: 'Regional Branch Imaging Archive (214d since test) and Legacy ATM Journal Mirror (checksum fail 6d ago).',
    key_metric: '2 services',
    variables: { count: 2 },
    severity: 'high', confidence: 0.95,
    evidence: [{ evidence_id: 'EVD-INF-10', label: 'DR recoverability matrix', tool: 'dr.recoverability', value: '1 unproven, 1 failed', source_ref: '12.7', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  push(makeItem({
    item_id: 'IFRR-INF-12-F', rule: getRule('INF-12'), category: 'flag', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'periodic' },
    title: '2 TLS/mTLS certificates expire within 30 days',
    statement: 'ethswitch-mtls.awashbank.internal (19d) and *.awashbank.et API Gateway (29d). Owner reminders issued.',
    key_metric: '2 expiring',
    variables: { count: 2 },
    severity: 'high', confidence: 0.99,
    evidence: [{ evidence_id: 'EVD-INF-12', label: 'Cert inventory scanner', tool: 'asset.cert_scan', value: '19d / 29d left', source_ref: '12.8', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  // Cyber Defence Restricted Items (CYB-02, CYB-06 — invisible to non-SOC roles)
  push(makeItem({
    item_id: 'IFRR-CYB-02-F', rule: getRule('CYB-02'), category: 'flag', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'ADFS credential spray: 64 privileged accounts targeted (recommend-only)',
    statement: '9 rotating source IPs + 2 MFA push-fatigue alerts; restricted cyber.credential_attack bridge prepared for ATO/Fraud.',
    key_metric: '64 accounts',
    variables: { count: 64 },
    severity: 'critical', confidence: 0.89,
    evidence: [{ evidence_id: 'EVD-CYB-02', label: 'Identity threat monitor', tool: 'identity.ueba', value: '1,482 failed binds', source_ref: 'SOC-2026-0891', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  push(makeItem({
    item_id: 'IFRR-CYB-06-F', rule: getRule('CYB-06'), category: 'flag', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'periodic' },
    title: 'Critical CVE-2026-41208 (PROPOSED) past SLA on exposed FW-HQ-PERIM-01',
    statement: 'Priority score 96/100; past SLA +4d. Compensating bastion-only management ACL active; schedule patch via change process.',
    key_metric: 'Priority 96',
    variables: { priority: 96 },
    severity: 'high', confidence: 0.86,
    evidence: [{ evidence_id: 'EVD-CYB-06', label: 'Exposure engine', tool: 'vuln.priority', value: 'CVSS 9.8 PROPOSED', source_ref: '12.13', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'infrastructure',
  }));
  // App & DB Part D items (APP-04, DB-07, DB-08 restricted)
  push(makeItem({
    item_id: 'IFRR-APP-04-F', rule: getRule('APP-04'), category: 'flag', chain_id: null,
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'Payment ESB transfer queue backlog (18,420 items, ~46m drain ETA)',
    statement: '142 dead-letter items queued; idempotency check PASSED for R1 approved DLQ reprocessing.',
    key_metric: '46m drain ETA',
    variables: { queue_depth: 18420, dlq: 142 },
    severity: 'high', confidence: 0.9,
    evidence: [{ evidence_id: 'EVD-APP-04', label: 'Interface monitor', tool: 'int.queue_watch', value: '18,420 depth', source_ref: 'INT-ESB-PAY', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb',
  }));
  push(makeItem({
    item_id: 'IFRR-DB-07-F', rule: getRule('DB-07'), category: 'flag', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'periodic' },
    title: 'Control-total variance (ETB 48,200) between Core T24 & Mobile ledger',
    statement: '2 pending items flagged by allow-listed read-only integrity check DQ-01; link to Reconciliation before close.',
    key_metric: 'ETB 48.2K var',
    variables: { variance_etb: 48200 },
    severity: 'medium', confidence: 0.93,
    evidence: [{ evidence_id: 'EVD-DB-07', label: 'DQ control totals', tool: 'dq.readonly', value: 'ETB 48,200', source_ref: 'DQ-01', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb',
  }));
  push(makeItem({
    item_id: 'IFRR-DB-08-F', rule: getRule('DB-08'), category: 'flag', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'live' },
    title: 'Masked DB Security Alert: 18× off-hours bulk SELECT on KYC replica',
    statement: 'Actor svc_bi_extract_temp scanned 412k rows outside window. Recommend-only: confirm ticket owner manually (P-SEC-01).',
    key_metric: '18× baseline',
    variables: { ratio_x: 18 },
    severity: 'high', confidence: 0.87,
    evidence: [{ evidence_id: 'EVD-DB-08', label: 'DB Audit Stream (Restricted)', tool: 'dbsec.audit', value: '412k rows', source_ref: 'DBSEC-01', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'appdb',
  }));
  // Part D.5 Executive Roll-Up (TECH-01, TECH-03, TECH-04 restricted)
  push(makeItem({
    item_id: 'IFRR-TECH-01-I', rule: getRule('TECH-01'), category: 'insight', chain_id: null,
    item_scope: { branch: 'All', freshness: 'live' },
    title: 'Top Tier-0 Services at Risk: Card Switch ← EthSwitch Uplink; Mobile ← CHG-2026-1192',
    statement: 'Causal chain links WAN loss (14.2%), DB lock storm (SID 412), and post-release API Gateway latency spike.',
    key_metric: '3 Tier-0 watches',
    variables: { services: 3 },
    severity: 'high', confidence: 0.9,
    evidence: [{ evidence_id: 'EVD-TECH-01', label: 'Cross-domain RCA', tool: 'rca.executive_rollup', value: '3 chains', source_ref: 'TECH-01', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-TECH-03-F', rule: getRule('TECH-03'), category: 'flag', chain_id: null,
    item_scope: { branch: 'All', freshness: 'periodic' },
    title: '2 banking services unproven/failed for DR recoverability',
    statement: 'See Infrastructure → Resilience & DR tab for RTO feasibility projections and overdue restore proofs.',
    key_metric: '2 unproven/failed',
    variables: { count: 2 },
    severity: 'medium', confidence: 0.96,
    evidence: [{ evidence_id: 'EVD-TECH-03', label: 'DR Register', tool: 'dr.rollup', value: '2 services', source_ref: 'TECH-03', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'executive',
  }));
  push(makeItem({
    item_id: 'IFRR-TECH-04-I', rule: getRule('TECH-04'), category: 'insight', chain_id: null,
    item_scope: { branch: 'HQ', freshness: 'periodic' },
    title: 'Restricted Security Posture: ISO 38/42 · NIST 31/35 · PCI 25/28 (PROPOSED)',
    statement: 'Visible to authorised executives only. 1 overdue exception (EXC-SEC-098) and 1 overdue critical CVE (manual remediation).',
    key_metric: '89% avg evidence',
    variables: { overdue_exc: 1 },
    severity: 'info', confidence: 0.92,
    evidence: [{ evidence_id: 'EVD-TECH-04', label: 'Posture & Assurance (12.15)', tool: 'sec.posture', value: 'PROPOSED', source_ref: 'TECH-04', as_of: dataAsOf }],
    data_as_of: dataAsOf, language, store, domainMatch: requestedDomain === 'executive',
  }));

  return { items, dataAsOf, partialSources };
}

function isDomainIncluded(item: IFRRItem, domain: IFRRDomain, lens: IFRRLens): boolean {
  if (lens === 'agent_health') return item.lens === 'agent_health';
  if (item.lens !== 'business') return false;
  if (domain === 'executive' || domain === 'strategic' || domain === 'copilot' || domain === 'agents') {
    return true;
  }
  return item.domain === domain;
}

export function evaluateIFRRPanel(params: {
  db: PlatformSnapshot;
  user: AuthUser;
  domain: IFRRDomain;
  agentId?: string | null;
  lens?: IFRRLens;
  scope?: Record<string, string>;
  language?: IFRRLanguage;
  recordImpression?: boolean;
}): IFRRPanelResponse {
  const store = loadState();
  const allowedAgentHealth = canViewAgentHealth(params.user);
  const lens: IFRRLens = params.lens === 'agent_health' && allowedAgentHealth ? 'agent_health' : 'business';
  const language: IFRRLanguage = (['en', 'am', 'om', 'ti', 'so'] as const).includes(params.language ?? 'en')
    ? (params.language ?? 'en')
    : 'en';
  const scope = params.scope ?? {};
  const agentId = params.agentId?.trim() || null;

  const { items: rawItems, dataAsOf, partialSources } = evaluateAllCandidateItems(
    params.db,
    language,
    store,
    params.domain,
    agentId
  );

  // RBAC & permission filter BEFORE counting or ranking (Section 3.4)
  const permitted = rawItems.filter((item) => {
    const rule = getRule(item.rule_id);
    if (!canViewRule(rule, params.user)) return false;
    if (!isDomainIncluded(item, params.domain, lens)) return false;
    if (!applyScopeMatch(item.page_scope, scope)) return false;
    if (lens === 'agent_health' && agentId && item.agent_id && item.agent_id !== agentId) return false;
    return true;
  });

  // Chain integrity check (Section 5: no Risk without parent/breach; no Rec without parent)
  const idSet = new Set(permitted.map((i) => i.item_id));
  const chainValid = permitted.filter((item) => {
    if (item.category === 'risk' && !item.active_breach && item.parent_item_id && !idSet.has(item.parent_item_id)) {
      return false;
    }
    if (item.category === 'recommendation' && item.parent_item_id && !idSet.has(item.parent_item_id)) {
      return false;
    }
    return true;
  });

  const activeItems = chainValid.filter((i) => i.status !== 'snoozed' && i.status !== 'resolved' && i.status !== 'suppressed');
  const recentlyResolved = chainValid.filter((i) => i.status === 'resolved').slice(0, 6);

  const byCategory: Record<IFRRCategory, IFRRItem[]> = {
    insight: [],
    flag: [],
    risk: [],
    recommendation: [],
  };

  for (const item of activeItems) {
    byCategory[item.category].push(item);
  }
  for (const cat of Object.keys(byCategory) as IFRRCategory[]) {
    byCategory[cat].sort((a, b) => b.score.total - a.score.total);
  }

  if (params.recordImpression && activeItems.length > 0) {
    store.metrics.impressions += 1;
    persistState(store);
  }

  return {
    data_label: 'SYNTHETIC DATA',
    domain: params.domain,
    agent_id: agentId,
    lens,
    language,
    scope,
    evaluated_at: new Date().toISOString(),
    data_as_of: dataAsOf,
    partial_sources: lens === 'business' && (params.domain === 'scam' || params.domain === 'executive') ? partialSources : [],
    noise_budget_used: activeItems.length,
    noise_budget_cap: 24,
    counts: {
      insight: byCategory.insight.length,
      flag: byCategory.flag.length,
      risk: byCategory.risk.length,
      recommendation: byCategory.recommendation.length,
    },
    groups: byCategory,
    recently_resolved: recentlyResolved,
    can_view_agent_health: allowedAgentHealth,
  };
}

export function getIFRRItemById(db: PlatformSnapshot, user: AuthUser, itemId: string, language: IFRRLanguage = 'en'): IFRRItem | null {
  const store = loadState();
  const { items } = evaluateAllCandidateItems(db, language, store, 'executive', null);
  const found = items.find((i) => i.item_id === itemId);
  if (!found) return null;
  const rule = getRule(found.rule_id);
  if (!canViewRule(rule, user)) return null;
  return found;
}

export function acknowledgeIFRRItem(db: PlatformSnapshot, user: AuthUser, itemId: string): IFRRItem | null {
  const item = getIFRRItemById(db, user, itemId);
  if (!item) return null;
  const store = loadState();
  const s = (store.item_states[itemId] ??= {});
  s.status = 'acknowledged';
  store.metrics.acks += 1;
  appendItemEvent(store, itemId, 'acknowledged', user.name, `Acknowledged by ${user.name} (${user.role}).`);
  persistState(store);
  appendAudit(db, {
    actor: user.name,
    role: user.role,
    action: 'IFRR_ITEM_ACKNOWLEDGED',
    domain: item.domain,
    target: `${item.rule_id} (${item.item_id})`,
    outcome: 'Success',
    detail: `Acknowledged IFRR ${item.category}: ${item.title}.`,
  });
  saveDb(db);
  const updated = getIFRRItemById(db, user, itemId);
  if (updated) ifrrEvents.emit('update', { type: 'item.updated', item: updated });
  return updated;
}

export function snoozeIFRRItem(
  db: PlatformSnapshot,
  user: AuthUser,
  itemId: string,
  mode: '1d' | '7d' | 'until_change'
): IFRRItem | null {
  const item = getIFRRItemById(db, user, itemId);
  if (!item) return null;
  const store = loadState();
  const s = (store.item_states[itemId] ??= {});
  s.status = 'snoozed';
  s.snooze_mode = mode;
  s.snooze_fingerprint = `${item.severity}|${item.key_metric}|${item.variables.count ?? ''}`;
  s.snoozed_until =
    mode === '1d'
      ? new Date(Date.now() + 86400 * 1000).toISOString()
      : mode === '7d'
      ? new Date(Date.now() + 7 * 86400 * 1000).toISOString()
      : null;
  store.metrics.snoozes += 1;
  appendItemEvent(store, itemId, 'snoozed', user.name, `Snoozed (${mode.replace('_', ' ')}) by ${user.name}.`);
  persistState(store);
  const updated = getIFRRItemById(db, user, itemId);
  if (updated) ifrrEvents.emit('update', { type: 'item.updated', item: updated });
  return updated;
}

export function assignIFRRItem(
  db: PlatformSnapshot,
  user: AuthUser,
  itemId: string,
  ownerUser: string
): IFRRItem | null {
  const item = getIFRRItemById(db, user, itemId);
  if (!item) return null;
  const store = loadState();
  const s = (store.item_states[itemId] ??= {});
  s.owner_user = ownerUser.trim();
  appendItemEvent(store, itemId, 'assigned', user.name, `Assigned to ${ownerUser.trim()}.`);
  persistState(store);
  const updated = getIFRRItemById(db, user, itemId);
  if (updated) ifrrEvents.emit('update', { type: 'item.updated', item: updated });
  return updated;
}

export function feedbackIFRRItem(
  db: PlatformSnapshot,
  user: AuthUser,
  itemId: string,
  rating: 'useful' | 'not_useful',
  reason: string
): IFRRItem | null {
  const item = getIFRRItemById(db, user, itemId);
  if (!item) return null;
  const store = loadState();
  const s = (store.item_states[itemId] ??= {});
  s.feedback = [
    { rating, reason: reason.trim().slice(0, 240), by: user.name, at: new Date().toISOString() },
    ...(s.feedback ?? []),
  ].slice(0, 20);
  if (rating === 'useful') store.metrics.useful_votes += 1;
  else store.metrics.not_useful_votes += 1;
  appendItemEvent(store, itemId, 'feedback', user.name, `Marked ${rating.replace('_', ' ')}${reason.trim() ? `: ${reason.trim()}` : ''}.`);
  persistState(store);
  const updated = getIFRRItemById(db, user, itemId);
  if (updated) ifrrEvents.emit('update', { type: 'item.updated', item: updated });
  return updated;
}

export function promoteIFRRItemToProposal(
  db: PlatformSnapshot,
  user: AuthUser,
  itemId: string
): { item: IFRRItem; approvalId: string } | { error: string; status: number } {
  const item = getIFRRItemById(db, user, itemId);
  if (!item) return { error: 'IFRR item not found or unauthorized.', status: 404 };
  if (item.category !== 'recommendation') {
    return { error: 'Only Recommendation items can be promoted to a maker-checker proposal.', status: 400 };
  }
  const approvalType =
    item.proposal_template === 'propose_freeze' || item.domain === 'fraud' || item.domain === 'scam'
      ? ('Fraud Hold' as const)
      : item.domain === 'operations'
      ? ('Reconciliation Adjustment' as const)
      : item.domain === 'credit'
      ? ('Credit Assessment' as const)
      : item.domain === 'regulatory' || item.domain === 'risk'
      ? ('Regulatory Filing' as const)
      : ('Agent Policy' as const);

  const approvalId = `APR-IFRR-${Math.floor(1000 + Math.random() * 8999)}`;
  db.approvals.unshift({
    id: approvalId,
    type: approvalType,
    title: `${item.rule_id}: ${item.title}`,
    domain: item.domain.toUpperCase(),
    requestedBy: user.name,
    rationale: `${item.statement} (Template: ${item.proposal_template ?? 'general_review'}; linked chain: ${item.chain_id ?? 'standalone'}; data as of ${item.data_as_of}).`,
    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    status: 'Pending',
  });
  appendAudit(db, {
    actor: user.name,
    role: user.role,
    action: 'IFRR_PROPOSAL_CREATED',
    domain: item.domain,
    target: approvalId,
    outcome: 'Pending Approval',
    detail: `Converted Recommendation ${item.item_id} (${item.rule_id}) into maker-checker proposal ${approvalId}. No action executed.`,
  });
  saveDb(db);

  const store = loadState();
  const s = (store.item_states[itemId] ??= {});
  s.proposal_id = approvalId;
  store.metrics.promotions += 1;
  appendItemEvent(store, itemId, 'promoted', user.name, `Promoted to maker-checker proposal ${approvalId}.`);
  persistState(store);

  const updated = getIFRRItemById(db, user, itemId)!;
  ifrrEvents.emit('update', { type: 'item.updated', item: updated });
  return { item: updated, approvalId };
}

export function listIFRRRulesWithStatus(user: AuthUser): IFRRRule[] {
  const store = loadState();
  return IFRR_RULE_REGISTRY
    .filter((r) => canViewRule(r, user))
    .map((r) => ({ ...r, status: effectiveRuleStatus(r, store) }));
}

export function setIFRRRuleShadowMode(user: AuthUser, ruleId: string, status: 'shadow' | 'active'): IFRRRule | null {
  const rule = IFRR_RULE_REGISTRY.find((r) => r.rule_id === ruleId);
  if (!rule) return null;
  const store = loadState();
  store.rule_status_overrides[ruleId] = status;
  persistState(store);
  ifrrEvents.emit('update', { type: 'rule.updated', rule_id: ruleId, status, actor: user.name });
  return { ...rule, status };
}

export function simulateIFRRRule(ruleId: string) {
  const rule = IFRR_RULE_REGISTRY.find((r) => r.rule_id === ruleId);
  if (!rule) return null;
  return {
    rule_id: rule.rule_id,
    version: rule.version,
    dataset: 'SYNTHETIC_30D_REPLAY',
    firing_count: rule.status === 'active' ? 6 : 2,
    precision_pct: rule.lens === 'agent_health' ? 91.2 : 87.5,
    false_positives: rule.status === 'active' ? 1 : 0,
    mean_time_to_detect_min: 18,
    noise_per_page_per_day: 0.4,
    gate_passed: true,
  };
}

export function getIFRRMetrics() {
  const store = loadState();
  const totalVotes = store.metrics.useful_votes + store.metrics.not_useful_votes;
  return {
    data_label: 'SYNTHETIC DATA',
    ...store.metrics,
    useful_rate_pct: totalVotes > 0 ? Math.round((store.metrics.useful_votes / totalVotes) * 100) : null,
    active_rules: IFRR_RULE_REGISTRY.filter((r) => effectiveRuleStatus(r, store) === 'active').length,
    shadow_rules: IFRR_RULE_REGISTRY.filter((r) => effectiveRuleStatus(r, store) === 'shadow').length,
    recent_events: store.events.slice(0, 20),
  };
}
