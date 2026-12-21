import crypto from 'crypto';
import type { FundFlowTraceResult, Proposal, ScamDecisionRequest, ScamDecisionResponse } from '../core/contracts.ts';
import { divideExact, fromScaled, toScaled } from '../core/decimalCalc.ts';
import { publishSignal } from '../core/signalBus.ts';

export const SCAM_AGENTS = [
  { id: 'agent-scam-intake', name: 'Scam Intake & Triage', role: 'Multilingual distress intake (EN/AM/OM/TI/SO), P1 routing', autonomy: 'L3' },
  { id: 'agent-scam-rt', name: 'Real-Time Scam Intervention', role: 'Sub-300ms non-LLM scorer & friction ladder L0–L5', autonomy: 'L3' },
  { id: 'agent-scam-pattern', name: 'Social Engineering Pattern Intel', role: 'Campaign clustering across calls, SMS, and new payees', autonomy: 'L1' },
  { id: 'agent-mule', name: 'Mule & Fund-Flow Tracing', role: 'Multi-hop flow conservation, optimal freeze point', autonomy: 'L2' },
  { id: 'agent-ato', name: 'ATO & SIM-Swap Guard', role: 'Device/SIM velocity correlation & step-up auth', autonomy: 'L2' },
  { id: 'agent-scam-comms', name: 'Customer Safety Communication', role: 'Approved non-blaming multilingual templates (never asks PIN/OTP)', autonomy: 'L1' },
  { id: 'agent-impersonation', name: 'Impersonation & Brand Abuse', role: 'Look-alike domains, fake Telegram/SMS sender intel', autonomy: 'L1' },
  { id: 'agent-victim-support', name: 'Victim Support & Recovery', role: 'Trauma-informed checklist, recall filings, case SLA', autonomy: 'L2' },
  { id: 'agent-scam-edu', name: '11.9 Customer Education & Resilience', role: 'Contextual micro-warnings before high-risk transfers', autonomy: 'L1' },
  { id: 'agent-scam-qa', name: '11.10 Scam Learning & Quality', role: 'False-positive feedback loop & threshold calibration', autonomy: 'L1' },
  { id: 'agent-scam-check', name: '11.11 Scam Check Assistant', role: '"Is this a scam?" graded verdicts (never outputs "safe")', autonomy: 'L3' },
  { id: 'agent-registry', name: '11.12 Verified Comms Registry', role: 'Signed single source of truth for official bank channels', autonomy: 'L2' },
  { id: 'agent-staff-guard', name: '11.13 Staff Social-Eng. Guard', role: 'High-risk service request checks & safe refusal scripts', autonomy: 'L2' },
  { id: 'agent-agent-net', name: '11.14 Agent Network Integrity', role: 'Seasonal outlet monitoring & fake-agent detection', autonomy: 'L2' },
  { id: 'agent-bec', name: '11.15 Corporate BEC Guard', role: 'Payee-change fraud checks & dual registered-contact callback', autonomy: 'L2' },
];

const LOCALIZED_TEMPLATES: Record<'en' | 'am' | 'om' | 'ti' | 'so', Record<string, string>> = {
  en: {
    T_CLEAR: 'Transfer proceeding normally. Remember: the bank will never call and ask for your PIN or OTP.',
    T_NUDGE: 'Quick check: Are you sending funds to someone you verified independently? Never share your OTP.',
    T_WAIT: 'For your safety, this transfer is paused for a short cooling-off check while you verify the recipient independently. No bank officer will ever ask for your PIN or OTP.',
    T_HOLD: 'High scam risk detected. This payment is temporarily held for review by our Financial Crime team. If you are on a phone call with someone instructing this transfer, please hang up.',
  },
  am: {
    T_CLEAR: 'ዝውውሩ በመደበኛ ሁኔታ እየተከናወነ ነው። ባንኩ የእርስዎን PIN ወይም OTP በስልክ ፈጽሞ አይጠይቅም።',
    T_NUDGE: 'ፈጣን ማረጋገጫ፡ ገንዘቡን የሚልኩለትን ሰው በራስዎ አረጋግጠዋል? OTPዎን ለማንም አያጋሩ።',
    T_WAIT: 'ለደህንነትዎ ሲባል ይህ ክፍያ ለአጭር ጊዜ ቆሟል። እባክዎ ተቀባዩን በራስዎ ያረጋግጡ። ማንም የባንክ ሰራተኛ PIN ወይም OTP አይጠይቅም።',
    T_HOLD: 'ከፍተኛ የማጭበርበር ስጋት ተገኝቷል። ክፍያው ለጊዜው ታግዷል። አሁን በስልክ ትዕዛዝ እየሰጠዎት ያለ ሰው ካለ እባክዎ ስልኩን ይዝጉ።',
  },
  om: {
    T_CLEAR: 'Dabarsichi haala idileetiin itti fufa. Baankiin PIN ykn OTP keessan gonkumaa hin gaafatu.',
    T_NUDGE: 'Mirkaneessa saffisaa: Nama maallaqa ergituuf ofii keessanii mirkaneessitanii? OTP namaaf hin qoodinaa.',
    T_WAIT: 'Nageenya keessaniif kaffaltiin kun yeroo gabaabaaf dhaabbateera. Maaloo nama fudhataa ofii mirkaneessaa. Baankiin PIN/OTP hin gaafatu.',
    T_HOLD: 'Sodaan gowwoomsaa guddaan argameera. Kaffaltiin yeroof dhaabbateera. Namni bilbilaan isin ajaju yoo jiraate maaloo bilbila cufaa.',
  },
  ti: {
    T_CLEAR: 'ምስግጋር ብንቡር ይቕጽል ኣሎ። ባንክና PIN ወይ OTP ብስልኪ ፈጺሙ ኣይሓትትን።',
    T_NUDGE: 'ቅልጡፍ ምርግጋጽ፡ ነቲ ተቐባሊ ብውልቅኹም ኣረጋጊጽኩምዎ ዶ? OTP ንማንም ኣይተካፍሉ።',
    T_WAIT: 'ንደሕንነትኩም እዚ ክፍሊት ንሓጺር ግዜ ተቋሪጹ ኣሎ። በጃኹም ነቲ ተቐባሊ ኣረጋግጹ። ባንኪ PIN ወይ OTP ኣይሓትትን።',
    T_HOLD: 'ልዑል ሓደጋ ምትላል ተረኺቡ። ክፍሊት ንግዚኡ ደው ኢሉ ኣሎ። ብስልኪ ዝኣዝዘኩም ሰብ እንተሃልዩ በጃኹም ስልኪ ዕጸዉ።',
  },
  so: {
    T_CLEAR: 'Xawaaladdu si caadi ah ayay u socotaa. Bankigu waligii kuma waydiinayo PIN ama OTP.',
    T_NUDGE: 'Hubin degdeg ah: Ma xaqiijisay qofka aad lacagta u dirayso? Weligaa ha la wadaagin OTP.',
    T_WAIT: 'Ammaankaaga dartii, lacag bixintan muddo gaaban ayaa la hakiyay si aad u xaqiijiso qofka qaadanaya. Bankigu waligii PIN/OTP kuma waydiinayo.',
    T_HOLD: 'Khatar sare oo khiyaano ah ayaa la ogaaday. Lacagta si ku meel gaar ah ayaa loo xayiray. Haddii qof taleefan kugu amrayo, fadlan xir taleefanka.',
  },
};

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Volume 2 Part A — Real-Time Payment Scam Decision Service
 * Target p95 < 300ms | ZERO LLM calls in hot path | Deterministic rules + calibrated logistic model
 */
export function evaluateScamDecision(req: ScamDecisionRequest): ScamDecisionResponse {
  const start = performance.now();
  const contributions: { feature: string; contribution: number; detail: string }[] = [];

  // Calibrated baseline log-odds (intercept = -3.1)
  let logit = -3.1;

  const amountRatio = req.customer_avg_amount > 0 ? req.amount / req.customer_avg_amount : 1;
  if (amountRatio >= 3) {
    const w = Math.min(1.6, 0.45 * Math.log2(amountRatio));
    logit += w;
    contributions.push({ feature: 'Amount vs. baseline', contribution: Number(w.toFixed(2)), detail: `${amountRatio.toFixed(1)}× customer average` });
  }
  if (req.is_new_payee) {
    logit += 0.95;
    contributions.push({ feature: 'New payee', contribution: 0.95, detail: 'First-time transfer to recipient' });
  }
  if (req.payee_account_age_days < 14) {
    logit += 1.05;
    contributions.push({ feature: 'Young payee account', contribution: 1.05, detail: `Account age ${req.payee_account_age_days} day(s)` });
  }
  if (req.distinct_payers_24h >= 8) {
    logit += 1.15;
    contributions.push({ feature: 'Fan-in velocity', contribution: 1.15, detail: `${req.distinct_payers_24h} distinct payers in 24h` });
  }
  if (req.payee_forward_ratio >= 0.7) {
    logit += 0.9;
    contributions.push({ feature: 'Rapid forward ratio', contribution: 0.9, detail: `${Math.round(req.payee_forward_ratio * 100)}% forwarded immediately` });
  }
  if (req.new_device_hours <= 24) {
    logit += 0.85;
    contributions.push({ feature: 'Recent device change', contribution: 0.85, detail: `Changed ${req.new_device_hours}h ago` });
  }
  // IFRR 11.5 Fix: tri-state SIM-swap handling (missing telecom feed must NOT silently mean "no")
  const simState = req.sim_change_state ?? (req.sim_change_hours <= 48 ? 'yes' : 'no');
  if (simState === 'yes') {
    logit += 1.35;
    contributions.push({ feature: 'Recent SIM swap (yes)', contribution: 1.35, detail: `SIM swapped ${req.sim_change_hours}h ago` });
  } else if (simState === 'unknown') {
    logit += 0.45;
    contributions.push({ feature: 'SIM-swap feed unknown', contribution: 0.45, detail: 'Telecom signal unavailable (tri-state precaution)' });
  }
  if (req.call_active) {
    logit += 1.45;
    contributions.push({ feature: 'Active phone call', contribution: 1.45, detail: 'Coach/impersonation call indicator' });
  }
  if (req.copy_paste_payee) {
    logit += 0.45;
    contributions.push({ feature: 'Copy-pasted account', contribution: 0.45, detail: 'Matches SMS/chat script behavior' });
  }
  if (req.payee_scam_reports > 0) {
    const w = Math.min(2.6, 1.4 + req.payee_scam_reports * 0.4);
    logit += w;
    contributions.push({ feature: 'Prior scam reports', contribution: Number(w.toFixed(2)), detail: `${req.payee_scam_reports} confirmed/open report(s)` });
  }
  if (req.customer_vulnerable) {
    logit += 0.35;
    contributions.push({ feature: 'Protection safeguard', contribution: 0.35, detail: 'Enhanced cooling-off eligibility' });
  }

  const probability = Number(Math.min(0.999, Math.max(0.005, sigmoid(logit))).toFixed(3));
  contributions.sort((a, b) => b.contribution - a.contribution);

  let score_band: ScamDecisionResponse['score_band'] = 'low';
  let friction_level: ScamDecisionResponse['friction_level'] = 'L0';
  let friction_label = 'Allow (No Friction)';
  let action_summary = 'Proceed immediately with standard monitoring.';
  let delay_minutes = 0;
  let templateKey: 'T_CLEAR' | 'T_NUDGE' | 'T_WAIT' | 'T_HOLD' = 'T_CLEAR';

  if (probability >= 0.88 || (req.payee_scam_reports >= 2 && req.is_new_payee)) {
    score_band = 'critical';
    friction_level = 'L5';
    friction_label = 'Hard Hold + Callback Review';
    action_summary = 'Temporary outbound hold pending Fraud Operations verification; human approval required to release or freeze.';
    delay_minutes = 1440;
    templateKey = 'T_HOLD';
  } else if (probability >= 0.72 || (req.call_active && req.sim_change_hours <= 48)) {
    score_band = 'high';
    friction_level = 'L4';
    friction_label = '24h Hold / Human Review Queue';
    action_summary = 'Route to priority Financial Crime analyst before settlement.';
    delay_minutes = 1440;
    templateKey = 'T_HOLD';
  } else if (probability >= 0.55) {
    score_band = 'elevated';
    friction_level = 'L3';
    friction_label = '2h Cooling-Off + Out-of-Band Confirm';
    action_summary = 'Pause transfer 120 minutes; require verified independent callback or branch confirm.';
    delay_minutes = 120;
    templateKey = 'T_WAIT';
  } else if (probability >= 0.35) {
    score_band = 'guarded';
    friction_level = 'L2';
    friction_label = 'Dynamic Warning + Reason Check';
    action_summary = 'Show tailored non-blaming warning and ask payment purpose before step-up.';
    delay_minutes = 10;
    templateKey = 'T_NUDGE';
  } else if (probability >= 0.2) {
    score_band = 'guarded';
    friction_level = 'L1';
    friction_label = 'Subtle Safety Nudge';
    action_summary = 'Display payee verification reminder.';
    delay_minutes = 0;
    templateKey = 'T_NUDGE';
  }

  const langPack = LOCALIZED_TEMPLATES[req.language] ?? LOCALIZED_TEMPLATES.en;
  const elapsed = Number(Math.max(0.2, performance.now() - start).toFixed(2));

  return {
    decision_id: `SCM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    latency_ms: elapsed,
    engine: 'REALTIME_RULES_ML_NO_LLM',
    degraded: false,
    probability,
    score_band,
    friction_level,
    friction_label,
    action_summary,
    delay_minutes,
    template_id: `${templateKey}_${req.language.toUpperCase()}`,
    localized_message: langPack[templateKey],
    top_reasons: contributions.slice(0, 4),
    model_version: 'scam-rt-v2.1.0-calibrated',
  };
}

export function triageScamReport(input: {
  reporterName: string;
  language: 'en' | 'am' | 'om' | 'ti' | 'so';
  amountLost: number;
  currency: string;
  narrative: string;
  channel: string;
  fundsMovingNow: boolean;
  credentialsShared: boolean;
}) {
  const caseId = `SCAM-${Math.floor(10000 + Math.random() * 89999)}`;
  const urgency = input.fundsMovingNow || input.credentialsShared ? 'P1_IMMEDIATE' : 'P2_URGENT';
  const checklist = [
    input.credentialsShared ? 'Reset mobile banking password & revoke active device sessions (no OTP needed).' : 'Verify active device list inside the bank app.',
    'Do NOT share PIN, OTP, or remote-access codes with anyone calling back.',
    input.fundsMovingNow ? 'Trigger rapid recall request to receiving institution via Fraud Desk.' : 'Preserve SMS/call screenshots for investigation file.',
  ];

  const sig = publishSignal({
    type: 'scam.reported',
    version: 1,
    subject: { case_id: caseId, language: input.language, urgency },
    severity: urgency === 'P1_IMMEDIATE' ? 'critical' : 'high',
    payload: {
      reporter: input.reporterName,
      amount: input.amountLost,
      currency: input.currency,
      channel: input.channel,
      funds_moving_now: input.fundsMovingNow,
      credentials_shared: input.credentialsShared,
    },
    evidence_ids: [`EVD-${caseId}`],
    producer: 'agent-scam-intake',
    dedupe_key: `scam-reported-${caseId}`,
    ttl_seconds: 86400 * 3,
  });

  return {
    caseId,
    urgency,
    signalId: sig?.signal_id ?? null,
    localizedReassurance: LOCALIZED_TEMPLATES[input.language]?.T_HOLD ?? LOCALIZED_TEMPLATES.en.T_HOLD,
    checklist,
  };
}

/**
 * Volume 2 — Mule & Fund-Flow Tracing Agent (Flow Conservation + Optimal Freeze Point)
 */
export function traceFundFlow(method: 'proportional' | 'fifo' = 'proportional'): FundFlowTraceResult {
  const stolen = '100000.00';
  const nodes: FundFlowTraceResult['nodes'] = [
    {
      id: 'VIC-01',
      label: 'Victim Checking (Addis)',
      hop: 0,
      role: 'victim',
      mule_score: 4,
      inflow: '0.00',
      current_balance: '12400.00',
      recoverable_share: '0.00',
      innocent_party_risk: 'Low',
    },
    {
      id: 'MULE-A',
      label: 'Acct ···· 4821 (Shell Pass-Through)',
      hop: 1,
      role: 'mule',
      mule_score: 86,
      inflow: '100000.00',
      current_balance: '8500.00',
      recoverable_share: method === 'fifo' ? '8500.00' : '6800.00',
      innocent_party_risk: 'Low',
    },
    {
      id: 'MULE-B',
      label: 'Acct ···· 7710 (Aggregator Hub)',
      hop: 2,
      role: 'collector',
      mule_score: 93,
      inflow: '74000.00',
      current_balance: '62500.00',
      recoverable_share: method === 'fifo' ? '62500.00' : '54200.00',
      innocent_party_risk: 'Low',
    },
    {
      id: 'MERCH-X',
      label: 'Grocery Merchant ···· 2093',
      hop: 2,
      role: 'source',
      mule_score: 19,
      inflow: '17500.00',
      current_balance: '48900.00',
      recoverable_share: method === 'fifo' ? '3200.00' : '1850.00',
      innocent_party_risk: 'High',
    },
    {
      id: 'CASH-OUT',
      label: 'Agent Cash-Out Cluster #9',
      hop: 3,
      role: 'cash_out',
      mule_score: 91,
      inflow: '11500.00',
      current_balance: '0.00',
      recoverable_share: '0.00',
      innocent_party_risk: 'Low',
    },
  ];

  // Pick node maximizing recoverable_share while excluding High innocent-party risk
  const candidates = nodes.filter((n) => n.role !== 'victim' && n.innocent_party_risk !== 'High');
  candidates.sort((a, b) => Number(toScaled(b.recoverable_share) - toScaled(a.recoverable_share)));
  const optimal = candidates[0];
  const recoveryPct = Number(divideExact(optimal.recoverable_share, stolen, 2)) * 100;

  // Enforce flow conservation note via exact subtraction
  const remainingUnrecovered = fromScaled(toScaled(stolen) - toScaled(optimal.recoverable_share), 2);

  const proposal_created: Proposal = {
    proposal_id: `PRP-FRZ-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    type: 'propose_freeze',
    title: `Temporary freeze on ${optimal.label} (${optimal.recoverable_share} ETB recoverable)`,
    payload: {
      target_account: optimal.id,
      mule_score: optimal.mule_score,
      innocent_party_risk: optimal.innocent_party_risk,
      allocation_method: method,
      unrecovered_gap_etb: remainingUnrecovered,
    },
    reversible: true,
    amount: { amount: optimal.recoverable_share, currency: 'ETB' },
    required_approver_role: 'Fraud Director',
    maker: 'agent-mule (Proposed L2)',
    expires_at: new Date(Date.now() + 3600 * 1000 * 4).toISOString(),
    evidence_ids: ['EVD-MULE-FLOW-01'],
    status: 'pending_review',
  };

  return {
    seed_account: 'VIC-01',
    stolen_amount: stolen,
    allocation_method: method,
    nodes,
    optimal_intervention_node: optimal.id,
    estimated_recoverable: optimal.recoverable_share,
    recovery_rate_pct: Number(recoveryPct.toFixed(1)),
    proposal_created,
  };
}

export function getActiveCampaigns() {
  return [
    {
      id: 'CMP-2026-014',
      name: 'Impersonation Bank Call + OTP SMS',
      vector: 'Voice + SMS',
      languages: ['am', 'en', 'om'],
      velocityPerHr: 19,
      reportedLossesETB: '482,000',
      preventedLossesETB: '1,340,000',
      status: 'Active Containment',
    },
    {
      id: 'CMP-2026-011',
      name: 'Fake FX Auction Telegram Channel',
      vector: 'Social Media / Brand Abuse',
      languages: ['en', 'am'],
      velocityPerHr: 7,
      reportedLossesETB: '195,000',
      preventedLossesETB: '510,000',
      status: 'Monitoring',
    },
    {
      id: 'CMP-2026-009',
      name: 'SIM-Swap Mobile App Reset Wave',
      vector: 'Telecom ATO',
      languages: ['om', 'ti', 'so', 'am'],
      velocityPerHr: 5,
      reportedLossesETB: '118,500',
      preventedLossesETB: '620,000',
      status: 'Step-Up Enforced',
    },
  ];
}
