import crypto from 'crypto';
import type { Classification } from './contracts.ts';

/**
 * IFRR Cross-Cutting Semantic Guardrails (G1–G8)
 * Derived directly from AGENTIC BANK IFRR Semantic Evaluation.
 */

// ── G3: Closed Enums (reject-on-unknown; NO silent default classes) ──
export const MATCH_STATES = ['matched_auto', 'matched_manual', 'proposed_match', 'unmatched', 'duplicate_quarantined', 'reversed_net_zero'] as const;
export type MatchState = (typeof MATCH_STATES)[number];

export const FAILURE_TAXONOMY = [
  'customer_error',
  'insufficient_funds',
  'limit_exceeded',
  'bank_system',
  'scheme_or_switch',
  'counterparty_bank',
  'telecom_network',
  'rules_or_compliance_hold',
  'fraud_hold',
  'timeout_unknown',
] as const;
export type FailureTaxonomyCode = (typeof FAILURE_TAXONOMY)[number];

export const SCAM_STATES = ['about_to_send', 'moving_now', 'sent_recent', 'sent_historic', 'credentials_exposed', 'suspicious_contact'] as const;
export type ScamState = (typeof SCAM_STATES)[number];

export const SCAM_CHECK_VERDICTS = ['official_confirmed', 'known_scam', 'high_risk_patterns', 'cannot_verify'] as const;
export type ScamCheckVerdict = (typeof SCAM_CHECK_VERDICTS)[number]; // "safe" intentionally prohibited

export const TRI_STATE = ['yes', 'no', 'unknown'] as const;
export type TriState = (typeof TRI_STATE)[number];

export const LIMIT_TYPES = ['regulatory_hard', 'board_approved', 'internal_buffer'] as const;
export type LimitType = (typeof LIMIT_TYPES)[number];

export const VARIANCE_BASIS = ['budget_original', 'budget_revised', 'prior_period', 'prior_year', 'forecast'] as const;
export type VarianceBasis = (typeof VARIANCE_BASIS)[number];

export const INTENT_CLASSES = ['live_data', 'document_policy', 'action_proposal', 'scam_report', 'mixed', 'clarify_needed'] as const;
export type IntentClass = (typeof INTENT_CLASSES)[number];

export function validateClosedEnum<T extends string>(
  value: string,
  allowed: readonly T[],
  fieldName: string
): { ok: true; value: T } | { ok: false; error: string } {
  if ((allowed as readonly string[]).includes(value)) {
    return { ok: true, value: value as T };
  }
  return {
    ok: false,
    error: `G3_ENUM_VIOLATION: Unknown value '${value}' for '${fieldName}'. Allowed: [${allowed.join(', ')}].`,
  };
}

// ── G1: Governed Banking Data Dictionary ──
export interface DictionaryEntry {
  term: string;
  canonical_definition: string;
  unit_or_enum: string;
  owner: string;
  version: string;
  multilingual_synonyms: { am?: string; om?: string; ti?: string; so?: string };
}

export const DATA_DICTIONARY_V1: DictionaryEntry[] = [
  {
    term: 'reference',
    canonical_definition: 'Unique channel/core transaction identifier (disambiguated as EthSwitch RRN, T24 FT ref, or RTGS UETR).',
    unit_or_enum: 'string (normalized ASCII alphanumeric)',
    owner: 'Operations & Core Banking',
    version: 'v1.2',
    multilingual_synonyms: { am: 'ማጣቀሻ ቁጥር', om: 'Lakkoofsa wabii', ti: 'መወከሲ ቁጽሪ', so: 'Lambarka tixraaca' },
  },
  {
    term: 'timeout_unknown',
    canonical_definition: 'Transaction dispatched with no definitive success/fail ack within CONFIG SLA window. Must NEVER default to customer_error or failed.',
    unit_or_enum: 'FailureTaxonomyCode',
    owner: 'Payment Intelligence',
    version: 'v1.1',
    multilingual_synonyms: { am: 'ያልታወቀ ጊዜ ማብቂያ', om: 'Yeroo darbe hin beekamne' },
  },
  {
    term: 'scam_verdict',
    canonical_definition: 'Graded verification outcome from Scam Check Assistant. "safe" is prohibited; absence of negative indicator yields cannot_verify.',
    unit_or_enum: 'official_confirmed | known_scam | high_risk_patterns | cannot_verify',
    owner: 'Customer Protection (Domain 11)',
    version: 'v2.0',
    multilingual_synonyms: { am: 'የማጭበርበር ውሳኔ', om: 'Murtii gowwoomsaa', ti: 'ውሳነ ምትላል', so: 'Go\'aanka khiyaanada' },
  },
  {
    term: 'sim_change',
    canonical_definition: 'Tri-state indicator of SIM swap within trailing 48h window. Missing telecom feed must be encoded as unknown, never no.',
    unit_or_enum: 'yes | no | unknown',
    owner: 'ATO & SIM-Swap Guard (11.5)',
    version: 'v1.0',
    multilingual_synonyms: { am: 'የሲም ካርድ ለውጥ', om: 'Jijjiirama SIM' },
  },
  {
    term: 'variance_basis',
    canonical_definition: 'Mandatory baseline against which financial deltas are signed (+ favourable / - unfavourable per account type).',
    unit_or_enum: 'budget_original | budget_revised | prior_period | prior_year | forecast',
    owner: 'Finance Controller',
    version: 'v1.0',
    multilingual_synonyms: { am: 'የልዩነት መሰረት' },
  },
  {
    term: 'branch_control_health',
    canonical_definition: 'Aggregate branch-level control metrics (overrides, after-hours access, SoD). Individual staff ranking is strictly prohibited.',
    unit_or_enum: 'aggregate ratio / z-score',
    owner: 'Branch Operations & Internal Audit',
    version: 'v2.0',
    multilingual_synonyms: { am: 'የቅርንጫፍ ቁጥጥር ጤና' },
  },
  {
    term: 'limit_type',
    canonical_definition: 'Distinguishes binding statutory floors from Board limits and internal early-warning buffers.',
    unit_or_enum: 'regulatory_hard | board_approved | internal_buffer',
    owner: 'Enterprise Risk & Compliance',
    version: 'v1.1',
    multilingual_synonyms: { am: 'የገደብ ዓይነት' },
  },
  {
    term: 'npl_ratio',
    canonical_definition: 'Non-performing loans (Stage 3 / >90 DPD) divided by gross loans and advances, exact BigInt percentage.',
    unit_or_enum: 'percentage (2 decimals)',
    owner: 'Credit Risk',
    version: 'v1.0',
    multilingual_synonyms: { am: 'ያልተከፈሉ ብድሮች ምጣኔ', om: 'Harka liqii hin kaffalamne' },
  },
  {
    term: 'ifrr_insight',
    canonical_definition: 'A verified, noteworthy finding about performance or behaviour (positive, neutral, or a learning) with metric, comparison basis, change size, and evidence. Must never speculate or claim "safe", "secure", or "no risk".',
    unit_or_enum: 'IFRRCategory = insight',
    owner: 'IFRR Governance',
    version: 'v1.0',
    multilingual_synonyms: { am: 'ግንዛቤ', om: 'Hubannoo', ti: 'ርድኢት', so: 'Aragti' },
  },
  {
    term: 'ifrr_flag',
    canonical_definition: 'A leading indicator or anomaly that has not yet caused a breach or loss, carrying metric, baseline, deviation, persistence, and data-quality note. Must not state impact as certain.',
    unit_or_enum: 'IFRRCategory = flag',
    owner: 'IFRR Governance',
    version: 'v1.0',
    multilingual_synonyms: { am: 'ማስጠንቀቂያ ምልክት', om: 'Mallattoo akeekkachiisaa', ti: 'ምልክት መጠንቀቕታ', so: 'Calaamad digniin' },
  },
  {
    term: 'ifrr_risk',
    canonical_definition: 'Quantified consequence if a Flag is not addressed (exposure, likelihood band, time to impact, obligation affected, and assumptions). Must not appear without a parent Flag or active breach.',
    unit_or_enum: 'IFRRCategory = risk',
    owner: 'Enterprise Risk & Compliance',
    version: 'v1.0',
    multilingual_synonyms: { am: 'ስጋት', om: 'Balaa', ti: 'ሓደጋ', so: 'Khatar' },
  },
  {
    term: 'ifrr_recommendation',
    canonical_definition: 'A ranked action with owner role, expected effect range, effort, urgency, and linked Flag/Risk or Insight. Must never execute without maker-checker approval.',
    unit_or_enum: 'IFRRCategory = recommendation',
    owner: 'IFRR Governance',
    version: 'v1.0',
    multilingual_synonyms: { am: 'ምክር', om: 'Gorsa', ti: 'ምኽሪ', so: 'Talo' },
  },
];

// ── G2: Typed Handoff Envelope with Constraint-Echo Check ──
export interface HandoffEnvelope {
  task_id: string;
  sender_agent: string;
  receiver_agent: string;
  intent: IntentClass;
  constraints: string[];
  echoed_constraints: string[];
  entities: Record<string, string>;
  time_window: string;
  currency_or_units: string;
  data_as_of: string;
  evidence_ids: string[];
  open_questions: string[];
  confidence: number;
  classification: Classification;
  dictionary_version: string;
}

export function buildHandoffEnvelope(input: Omit<HandoffEnvelope, 'task_id' | 'echoed_constraints' | 'dictionary_version'>): HandoffEnvelope {
  return {
    task_id: `ENV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    ...input,
    echoed_constraints: [...input.constraints], // G2 constraint echo contract
    dictionary_version: 'G1-2026.12',
  };
}

export function verifyConstraintEcho(envelope: HandoffEnvelope): { ok: boolean; missing: string[] } {
  const echoed = new Set(envelope.echoed_constraints);
  const missing = envelope.constraints.filter((c) => !echoed.has(c));
  return { ok: missing.length === 0, missing };
}

// ── G4: Per-Agent Confidence & Abstention Thresholds ──
export const AGENT_ABSTENTION_THRESHOLDS: Record<string, { min_confidence: number; below_threshold_action: 'needs_human' | 'partial' }> = {
  'agent-recon': { min_confidence: 0.85, below_threshold_action: 'partial' },
  'agent-credit-score': { min_confidence: 0.80, below_threshold_action: 'needs_human' },
  'agent-rag': { min_confidence: 0.72, below_threshold_action: 'needs_human' },
  'agent-scam-check': { min_confidence: 0.75, below_threshold_action: 'partial' },
  'agent-mule': { min_confidence: 0.82, below_threshold_action: 'needs_human' },
  'agent-bec': { min_confidence: 0.85, below_threshold_action: 'needs_human' },
  'agent-orch': { min_confidence: 0.65, below_threshold_action: 'needs_human' },
};

// ── G5: Metadata Pre-Filter for Retrieval ──
export function applyRetrievalPreFilter<T extends { accessLevel: string; freshness?: string }>(
  docs: T[],
  userClearance: Classification,
  asOfDate?: string
): { allowedDocs: T[]; filteredOutCount: number; asOfApplied: string } {
  const allowConfidential = userClearance === 'confidential' || userClearance === 'restricted';
  const allowedDocs = docs.filter((doc) => {
    if (!allowConfidential && doc.accessLevel === 'Confidential') return false;
    if (doc.freshness === 'Superseded') return false;
    return true;
  });
  return {
    allowedDocs,
    filteredOutCount: docs.length - allowedDocs.length,
    asOfApplied: asOfDate ?? new Date().toISOString().slice(0, 10),
  };
}

// ── G6: Delegation Guard (Max Depth, Fan-out, Cycle Detection) ──
export interface DelegationContext {
  depth: number;
  max_depth: number;
  fanout: number;
  max_fanout: number;
  visited: string[]; // "agent_id:task_hash"
}

export function checkDelegationGuard(
  ctx: DelegationContext,
  nextAgent: string,
  taskPayload: string
): { allowed: boolean; reason: string; nextCtx?: DelegationContext } {
  if (ctx.depth >= ctx.max_depth) {
    return { allowed: false, reason: `G6_MAX_DEPTH_EXCEEDED: depth ${ctx.depth} >= ${ctx.max_depth}` };
  }
  if (ctx.fanout >= ctx.max_fanout) {
    return { allowed: false, reason: `G6_MAX_FANOUT_EXCEEDED: fanout ${ctx.fanout} >= ${ctx.max_fanout}` };
  }
  const taskHash = crypto.createHash('sha256').update(taskPayload.trim().toLowerCase()).digest('hex').slice(0, 10);
  const key = `${nextAgent}:${taskHash}`;
  if (ctx.visited.includes(key)) {
    return { allowed: false, reason: `G6_CYCLE_DETECTED: repeated delegation to ${key}` };
  }
  return {
    allowed: true,
    reason: 'ALLOWED_BY_DELEGATION_GUARD',
    nextCtx: {
      ...ctx,
      depth: ctx.depth + 1,
      fanout: ctx.fanout + 1,
      visited: [...ctx.visited, key],
    },
  };
}

// ── G8: Multilingual Normalisation & Transliteration Hints ──
export function detectLanguageAndNormalize(text: string): {
  detected_lang: 'en' | 'am' | 'om' | 'ti' | 'so' | 'mixed';
  normalized_ascii: string;
  ethiopic_ratio: number;
} {
  const trimmed = text.trim();
  const ethiopicChars = (trimmed.match(/[\u1200-\u137F]/g) || []).length;
  const totalChars = Math.max(1, trimmed.replace(/\s+/g, '').length);
  const ethiopic_ratio = Number((ethiopicChars / totalChars).toFixed(2));

  let detected_lang: 'en' | 'am' | 'om' | 'ti' | 'so' | 'mixed' = 'en';
  if (ethiopic_ratio > 0.65) {
    detected_lang = /ኣሎ|በጃኹም|ምትላል|ስልኪ/.test(trimmed) ? 'ti' : 'am';
  } else if (ethiopic_ratio > 0.15) {
    detected_lang = 'mixed';
  } else if (/\b(maallaqa|baankiin|gowwoomsaa|bilbila|kaffaltii|maaloo)\b/i.test(trimmed)) {
    detected_lang = 'om';
  } else if (/\b(lacagta|bankigu|khiyaano|taleefan|fadlan|xawaalad)\b/i.test(trimmed)) {
    detected_lang = 'so';
  }

  // Collapse repeated punctuation & whitespace while preserving Ethiopic script
  const normalized_ascii = trimmed
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/([!?.,])\1+/g, '$1');

  return { detected_lang, normalized_ascii, ethiopic_ratio };
}

export const IFRR_CROSS_AGENT_HANDOFFS = [
  { handoff: 'Reconciliation → Exception Investigation', loss_prevented: 'Carries match_state, pass_id, rule_version', guardrail: 'G1 + G3' },
  { handoff: 'Recon/Settlement → Treasury', loss_prevented: 'Expected settlement carries confidence interval', guardrail: 'G2' },
  { handoff: 'Payment Intel → Scam Defense', loss_prevented: 'Full pattern evidence_ids attached (not bare boolean)', guardrail: 'G2' },
  { handoff: 'Scam Intake → Intervention / Mule', loss_prevented: 'Closed urgency state + verified language preserved', guardrail: 'G3 + G8' },
  { handoff: 'Pattern Intel → Decision Service', loss_prevented: 'Only approved indicators enter live rules', guardrail: 'G3' },
  { handoff: 'Document Analysis → Credit Assessment', loss_prevented: 'Units, fiscal period, field confidence preserved', guardrail: 'G1 + G2' },
  { handoff: 'Domain Agents → Executive Intelligence', loss_prevented: 'As-of date alignment & canonical KPI catalogue', guardrail: 'G1 + G2' },
  { handoff: 'Router → Child Agents', loss_prevented: 'Constraint-echo verification + cycle detection', guardrail: 'G2 + G6' },
];
