import { FAILURE_TAXONOMY, validateClosedEnum, type FailureTaxonomyCode } from '../core/ifrr.ts';
import { publishSignal } from '../core/signalBus.ts';
import { listVerifiedRegistry } from './socialEngineering.ts';

/**
 * Phase 3 — Volume 4 Expanded Agents:
 *   §1.7 Branch Operations Agent (peer-grouped, no staff ranking, scam prompt, ATM clusters)
 *   §1.8 Payment Intelligence Agent (closed taxonomy, timeout_unknown, wrong-transfer return, QR integrity)
 *   §5.5 Customer Relationship Agent (Safety Brief, registry-bound outreach, trusted contact, BEC handoff)
 */

// ── §1.7 Branch Operations Agent (Expanded) ──
export function getExpandedBranchOpsSnapshot() {
  publishSignal({
    type: 'atm.risk_cluster',
    version: 1,
    subject: { atm_id: 'ATM-BOLE-04', branch: 'Bole Medhanialem' },
    severity: 'high',
    payload: { card_retained_48h: 7, victim_reports: 2, recommendation: 'Physical skimmer/camera inspection & guard presence' },
    evidence_ids: ['EVD-ATM-BOLE-04'],
    producer: 'agent-branch-ops',
    dedupe_key: 'atm-cluster-bole-04',
    ttl_seconds: 86400 * 3,
  });

  return {
    label: 'MOCK_SYNTHETIC_GOLDEN',
    peer_groups: [
      { id: 'PG-URBAN-HUB', size: 28, stability: 0.94, median_tx_per_hr: 42, median_exception_per_1k: 3.1 },
      { id: 'PG-COMMERCIAL', size: 34, stability: 0.91, median_tx_per_hr: 31, median_exception_per_1k: 4.0 },
      { id: 'PG-SEMI-URBAN', size: 36, stability: 0.89, median_tx_per_1k: 22, median_exception_per_1k: 4.8 },
      { id: 'PG-RURAL', size: 17, stability: 0.84, median_tx_per_hr: 14, median_exception_per_1k: 5.5 },
      { id: 'UNCLASSIFIED', size: 5, stability: 0.0, median_tx_per_hr: 0, median_exception_per_1k: 0 },
    ],
    outliers: [
      {
        branch: 'Merkato Branch',
        peer_group: 'PG-URBAN-HUB',
        metric: 'Override rate (per 1k tx)',
        value: '18.4',
        peer_median: '5.2',
        robust_z: 3.6,
        drivers: ['High cash-handling volume (+28%)', 'Repeated peak-hour queue spikes', 'After-hours batch retries'],
        action: 'Aggregate control review (no individual staff ranking)',
      },
      {
        branch: 'Hawassa Main',
        peer_group: 'PG-COMMERCIAL',
        metric: 'Scam reports per 10k customers',
        value: '11.2',
        peer_median: '3.8',
        robust_z: 2.9,
        drivers: ['Active impersonation SMS campaign in catchment', 'Coached elderly cash withdrawals'],
        action: 'Local customer awareness clinic + teller prompt review',
      },
    ],
    control_health_aggregate: [
      { indicator: 'Override concentration (top role share)', value: '41%', threshold: '≤ 35%', status: 'Escalated (Internal Audit Case)' },
      { indicator: 'After-hours core system access', value: '2.1%', threshold: '≤ 3.0%', status: 'Within Threshold' },
      { indicator: 'SoD conflict exceptions', value: '0', threshold: '0', status: 'Clean' },
      { indicator: 'Large cash + immediate reversal', value: '3 events', threshold: '≤ 2', status: 'Watchlist' },
    ],
    assisted_prompt_policy: {
      note: 'Teller sees 3 discreet questions in customer language. Agent proposes; teller decides; supervisor hold is L2.',
      no_individual_staff_ranking: true,
      questions: {
        en: [
          'Who asked you to make this withdrawal or transfer today?',
          'Did you receive a phone call, SMS, or message instructing you?',
          'Has anyone told you to keep this transaction secret from family or bank staff?',
        ],
        am: [
          'ዛሬ ይህን ወጪ ወይም ዝውውር እንዲያደርጉ ማን ጠየቀዎት?',
          'ይህን እንዲፈጽሙ የሚያዝ ስልክ፣ SMS ወይም መልዕክት ደርሶዎታል?',
          'ይህን ጉዳይ ከቤተሰብዎ ወይም ከባንክ ሰራተኛ በሚስጥር እንዲይዙ የተነገረዎት አለ?',
        ],
      },
      stats: { prompts_shown: 48, accepted_interventions: 11, dismissed_with_reason: 37, est_losses_prevented_etb: '640,000' },
    },
    atm_clusters: [
      { atm_id: 'ATM-BOLE-04', branch: 'Bole Medhanialem', card_retained_48h: 7, victim_reports: 2, recommendation: 'Inspect bezel/card reader, lighting, and CCTV' },
      { atm_id: 'ATM-PIASSA-02', branch: 'Piassa Branch', card_retained_48h: 4, victim_reports: 1, recommendation: 'Increase guard patrol during evening peak' },
    ],
  };
}

// ── §1.8 Payment Intelligence Agent (Expanded) ──
export function getExpandedPaymentIntelligence() {
  const sampleRawEvents: { rail: string; raw_code: string; mapped: string; amount: number }[] = [
    { rail: 'EthSwitch', raw_code: 'ESW_91', mapped: 'timeout_unknown', amount: 14500 },
    { rail: 'Mobile App', raw_code: 'APP_402', mapped: 'insufficient_funds', amount: 3200 },
    { rail: 'USSD', raw_code: 'TEL_504', mapped: 'telecom_network', amount: 1800 },
    { rail: 'RTGS', raw_code: 'RTG_77', mapped: 'counterparty_bank', amount: 280000 },
    { rail: 'QR Payment', raw_code: 'FRD_19', mapped: 'fraud_hold', amount: 9500 },
    { rail: 'CBE Birr', raw_code: 'UNMAP_Z9', mapped: 'UNMAPPED_REVIEW_QUEUE', amount: 4100 },
  ];

  // Validate closed G3 taxonomy (NEVER silently default unmapped codes to customer_error)
  let unmappedCount = 0;
  const validatedEvents = sampleRawEvents.map((ev) => {
    const res = validateClosedEnum<FailureTaxonomyCode>(ev.mapped, FAILURE_TAXONOMY, 'failure_taxonomy');
    if (!res.ok) unmappedCount++;
    return { ...ev, g3_valid: res.ok };
  });

  publishSignal({
    type: 'payment.return_request_pattern',
    version: 1,
    subject: { window: 'Last 24h', pattern: 'Wrong-Transfer Return Bait' },
    severity: 'high',
    payload: { cases_detected: 6, avg_turnaround_min: 19, recommendation: 'Route to bank reversal process; warn receiver' },
    evidence_ids: ['EVD-PAY-RET-01'],
    producer: 'agent-payment-intel',
    dedupe_key: 'pay-wrong-return-24h',
    ttl_seconds: 86400,
  });

  return {
    label: 'MOCK_SYNTHETIC_GOLDEN',
    taxonomy_closed_enum: FAILURE_TAXONOMY,
    unmapped_code_count: unmappedCount,
    unmapped_rate_pct: Number(((unmappedCount / 200) * 100).toFixed(2)), // <1% target across batch
    funnel: [
      { rail: 'EthSwitch', initiated: 12450, authorised: 12180, posted: 12040, settled: 11998, timeout_unknown: 14, p95_ms: 610 },
      { rail: 'Mobile App', initiated: 28900, authorised: 28410, posted: 28320, settled: 28310, timeout_unknown: 6, p95_ms: 420 },
      { rail: 'USSD', initiated: 19200, authorised: 17990, posted: 17850, settled: 17840, timeout_unknown: 21, p95_ms: 1480 },
      { rail: 'RTGS', initiated: 640, authorised: 632, posted: 630, settled: 628, timeout_unknown: 2, p95_ms: 890 },
      { rail: 'QR Payments', initiated: 4320, authorised: 4210, posted: 4195, settled: 4192, timeout_unknown: 3, p95_ms: 510 },
      { rail: 'Agent Cash-In/Out', initiated: 8150, authorised: 8010, posted: 7985, settled: 7980, timeout_unknown: 5, p95_ms: 740 },
    ],
    validated_events: validatedEvents,
    stuck_timeout_items: [
      { ref: 'ESW-TMO-8821', rail: 'EthSwitch', age_min: 44, amount: '14,500 ETB', action: 'Status enquiry dispatched; propose reversal if unresolved (L2)' },
      { ref: 'USSD-TMO-3044', rail: 'USSD', age_min: 31, amount: '2,200 ETB', action: 'Pending telecom ack; do NOT auto-fail to customer_error' },
    ],
    social_engineering_patterns: [
      { type: 'Wrong-Transfer Return Pattern', count: 6, note: 'Unfamiliar inbound credit followed by rapid outbound return request + call signal.' },
      { type: 'QR / Merchant Name Mismatch', count: 3, note: 'Sudden payee-name change on static QR stand at merchant outlet.' },
      { type: 'Narrative Abuse (Fake Bank Notice)', count: 9, note: 'Free-text payment notes referencing "refund fee" / "NBE unlock".' },
    ],
    payee_name_verification_coverage_pct: 91.4,
  };
}

// ── §5.5 Customer Relationship Agent (Expanded) ──
export function buildRmSafetyBrief(input: {
  customerId: string;
  customerName: string;
  segment: string;
  outboundChannelUsed?: string;
  recentEvent?: 'loan_disbursement' | 'large_inflow' | 'remittance' | 'sim_change' | 'none';
}) {
  const registry = listVerifiedRegistry().filter((r) => r.status === 'Active');
  const defaultVerified = registry.find((r) => r.channel_type === 'short_code')?.value ?? '8812';
  const outboundCheckValue = input.outboundChannelUsed?.trim() || defaultVerified;
  const channelVerified = registry.some((r) => r.value.toLowerCase() === outboundCheckValue.toLowerCase());

  const safetyTouchNeeded = input.recentEvent && input.recentEvent !== 'none';
  const healthComponents = [
    { factor: 'Engagement & Digital Activity', score: 82, weight: '25%' },
    { factor: 'Product Depth & Deposit Trend', score: 76, weight: '30%' },
    { factor: 'Complaint Recency', score: 90, weight: '20%' },
    { factor: 'Payment Stability', score: 78, weight: '25%' },
  ];
  const overallHealth = Math.round(healthComponents.reduce((acc, c) => acc + c.score * 0.25, 0));

  return {
    customerId: input.customerId,
    customerName: input.customerName,
    segment: input.segment,
    relationshipHealth: {
      score: overallHealth,
      formula: 'Transparent weighted composite (engagement, depth, complaints, stability)',
      components: healthComponents,
    },
    safety: {
      contactVerified: channelVerified,
      outboundAttempt: outboundCheckValue,
      outboundPolicyStatus: channelVerified
        ? 'ALLOWED — Registered verified channel'
        : 'BLOCKED_IN_CRM — Unregistered channel attempt logged & escalated',
      verifiedCallbackNumber: defaultVerified,
      vulnerabilityHandling: 'Consent-based flag changes process only (human callback + slower friction), never blocks access or enables marketing.',
      trustedContactStatus: 'Opt-in available (never discloses balances; alerted only on high-risk holds)',
      proactiveSafetyTouch: safetyTouchNeeded
        ? `SCHEDULED (L3 template): Heightened scam-targeting window detected (${input.recentEvent}). Deliver verified in-app/SMS reminder.`
        : 'No elevated targeting window active.',
    },
    corporateBecHandoff:
      input.segment === 'Corporate' || input.segment === 'Commercial'
        ? 'Enabled → Any beneficiary bank-detail change triggers Agent 11.15 dual registered-contact callback.'
        : 'N/A (Retail/SME — standard L0–L5 scam intervention active)',
    marketingExclusionRule: 'Hard-filtered in tool layer: never send promotional offers to customers in active dispute, distress, or scam recovery.',
  };
}
