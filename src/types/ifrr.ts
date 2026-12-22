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
  classification: 'public' | 'internal' | 'confidential' | 'restricted';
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
  classification: 'public' | 'internal' | 'confidential' | 'restricted';
  allowed_roles: string[];
  proposal_template: string | null;
  outputs: IFRRCategory[];
}
