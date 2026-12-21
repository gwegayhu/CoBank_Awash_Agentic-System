import crypto from 'crypto';
import { detectLanguageAndNormalize, type ScamCheckVerdict } from '../core/ifrr.ts';
import { publishSignal } from '../core/signalBus.ts';

/**
 * Volume 4 — Social-Engineering Defense Programme & New Domain 11 Agents (11.11–11.15)
 * Note: All datasets and campaigns are synthetic demonstration benchmarks labeled accordingly.
 */

export const ATTACK_CHAIN_MAP = [
  { stage: '1. Reconnaissance', happening: 'Gathering phone numbers, balances, loan/remittance events', control: 'Data minimisation, enumeration detection, leaked-data watch', agents: '11.3 Pattern Intel · 4.5 Network' },
  { stage: '2. Contact', happening: 'Spoofed calls, SMS, Telegram/WhatsApp, fake agents', control: 'Verified Communications Registry, sender check, brand takedown, "Is this a scam?"', agents: '11.12 · 11.7 · 11.11' },
  { stage: '3. Pretext', happening: 'Fake security alert, wrong transfer, prize/loan fee, head-office request', control: 'Language-specific typology library & campaign clustering', agents: '11.3 · 11.11' },
  { stage: '4. Pressure', happening: 'Urgency, fear, authority, secrecy ("do not tell anyone")', control: 'Cooling-off delay, contextual pressure-naming warnings', agents: '11.2 · 11.6' },
  { stage: '5. Extraction', happening: 'OTP/PIN disclosure, remote-access app, staff override', control: 'Step-up auth, SIM-change tri-state guard, staff refusal scripts', agents: '11.2 · 11.5 · 11.13' },
  { stage: '6. Cash-out', happening: 'Rapid mule hops, wallets, agent outlets, ATM lobby', control: 'Flow-conservation tracing, agent integrity, ATM risk clusters', agents: '11.4 · 11.14' },
  { stage: '7. Laundering & Repeat', happening: 'Layering & "recovery scam" re-targeting of victims', control: 'AML linkage, victim hardening, proactive recovery-scam warning', agents: '4.2 · 11.8 · 5.5' },
];

export const PSYCHOLOGICAL_LEVERS = [
  { lever: 'Authority', example: '"I am calling from NBE / bank security / police"', response: 'Verify via registry; bank never asks PIN/OTP; call back on card/app number.' },
  { lever: 'Urgency', example: '"Your account locks in 10 minutes"', response: 'Mandatory pause screen & non-skippable delay on high-value first payees.' },
  { lever: 'Fear', example: 'Fake fraud alert or threat of arrest', response: 'Plain-language reassurance & single safe action: hang up, open the app.' },
  { lever: 'Greed / Hope', example: 'Prize win or loan approved after paying upfront fee', response: 'Targeted warning on "fee before loan" & "guaranteed return" cues.' },
  { lever: 'Reciprocity', example: '"I sent money by mistake, please send it back"', response: 'Use bank reversal process only — never return money to a third party.' },
  { lever: 'Secrecy', example: '"Do not tell your branch or family"', response: 'Explicitly flag secrecy demands as a scam cue; offer trusted contact.' },
];

// ── 11.12 Verified Communications Registry (Single Source of Truth) ──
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

function signEntry(value: string, owner: string): string {
  return crypto.createHash('sha256').update(`${value}|${owner}|REGISTRY_V4`).digest('hex').slice(0, 12);
}

const verifiedRegistry: VerifiedRegistryEntry[] = [
  {
    id: 'REG-001',
    channel_type: 'short_code',
    value: '8812',
    owner: 'Customer Contact Centre',
    purpose: 'Official 24/7 verified callback & scam hotline',
    status: 'Active',
    valid_from: '2026-01-01',
    valid_to: '2027-12-31',
    signed_hash: signEntry('8812', 'Customer Contact Centre'),
  },
  {
    id: 'REG-002',
    channel_type: 'sms_sender_id',
    value: 'AGENTICBANK',
    owner: 'Digital Channels Ops',
    purpose: 'Transactional alerts & verified safety nudges',
    status: 'Active',
    valid_from: '2026-01-01',
    valid_to: '2027-12-31',
    signed_hash: signEntry('AGENTICBANK', 'Digital Channels Ops'),
  },
  {
    id: 'REG-003',
    channel_type: 'domain',
    value: 'agenticbank.et',
    owner: 'IT Security & Brand',
    purpose: 'Official web portal & internet banking domain',
    status: 'Active',
    valid_from: '2026-01-01',
    valid_to: '2027-12-31',
    signed_hash: signEntry('agenticbank.et', 'IT Security & Brand'),
  },
  {
    id: 'REG-004',
    channel_type: 'phone',
    value: '+251-11-555-8812',
    owner: 'Fraud Operations Desk',
    purpose: 'Outbound verified fraud verification callback',
    status: 'Active',
    valid_from: '2026-03-01',
    valid_to: '2027-06-30',
    signed_hash: signEntry('+251-11-555-8812', 'Fraud Operations Desk'),
  },
  {
    id: 'REG-005',
    channel_type: 'telegram',
    value: '@AgenticBankOfficialBot',
    owner: 'Digital Self-Service',
    purpose: 'Official read-only Scam Check bot (no PIN/OTP)',
    status: 'Active',
    valid_from: '2026-04-01',
    valid_to: '2027-12-31',
    signed_hash: signEntry('@AgenticBankOfficialBot', 'Digital Self-Service'),
  },
  {
    id: 'REG-006',
    channel_type: 'email_domain',
    value: 'notify.agenticbank.et',
    owner: 'Enterprise Messaging',
    purpose: 'Official statements & RM review confirmations',
    status: 'Active',
    valid_from: '2026-01-01',
    valid_to: '2027-12-31',
    signed_hash: signEntry('notify.agenticbank.et', 'Enterprise Messaging'),
  },
];

export function listVerifiedRegistry(): VerifiedRegistryEntry[] {
  return verifiedRegistry;
}

export function proposeRegistryEntry(input: {
  channel_type: VerifiedRegistryEntry['channel_type'];
  value: string;
  owner: string;
  purpose: string;
  valid_to: string;
}): VerifiedRegistryEntry {
  const entry: VerifiedRegistryEntry = {
    id: `REG-${String(verifiedRegistry.length + 1).padStart(3, '0')}`,
    channel_type: input.channel_type,
    value: input.value.trim(),
    owner: input.owner.trim(),
    purpose: input.purpose.trim(),
    status: 'Pending Approval', // Maker-checker required before Active
    valid_from: new Date().toISOString().slice(0, 10),
    valid_to: input.valid_to,
    signed_hash: signEntry(input.value.trim(), input.owner.trim()),
  };
  verifiedRegistry.unshift(entry);
  return entry;
}

/**
 * Volume 4 §1.5 — Compliant Customer-Message Template Builder
 * Strict rule enforcement: <40 words, imperative first verb, verified contact from registry, zero PIN/OTP ask.
 */
export function buildCompliantSafetyMessage(params: {
  amount: string;
  payeeMasked: string;
  bankName?: string;
}): { text: string; word_count: number; verified_contact: string; checks_passed: boolean; issues: string[] } {
  const verifiedContact = verifiedRegistry.find((r) => r.channel_type === 'short_code' && r.status === 'Active')?.value ?? '8812';
  const bank = params.bankName ?? 'Agentic Bank';
  const text = `${bank}: Before sending ${params.amount} to ${params.payeeMasked}, stop if someone called asking for this. ${bank} never asks for your PIN or OTP. Not sure? Call ${verifiedContact}.`;
  const wordCount = text.trim().split(/\s+/).length;
  const issues: string[] = [];
  if (wordCount > 40) issues.push(`Exceeds 40-word SMS/USSD cap (${wordCount} words)`);
  if (!text.includes(verifiedContact)) issues.push('Missing registry-verified contact placeholder');
  if (/(send|share|enter|give)\s+(your\s+)?(pin|otp)/i.test(text)) issues.push('Requests customer PIN/OTP');
  if (/https?:\/\//i.test(text)) issues.push('Contains unregistered external URL');
  return { text, word_count: wordCount, verified_contact: verifiedContact, checks_passed: issues.length === 0, issues };
}

// ── 11.11 Scam Check Assistant ("Is this a scam?") ──
const scamCheckRateMap = new Map<string, number[]>();
const KNOWN_SCAM_INDICATORS = ['agentic-verify-bonus.xyz', '0911-998-001', '@ethiofx_win_bot', 'free-loan-fee', 'cbe-prize-claim.top'];

export interface ScamCheckResult {
  check_id: string;
  verdict: ScamCheckVerdict; // NEVER "safe"
  detected_language: string;
  extracted_indicators: { urls: string[]; phones: string[]; handles: string[]; pressure_cues: string[] };
  typology: string;
  explanation: string;
  safe_next_step: string;
  verified_contact: string;
  never_says_safe: true;
  rate_limit_remaining: number;
}

export function evaluateScamCheck(input: { text: string; channel: string; callerKey: string }): ScamCheckResult | { error: string; status: 429 } {
  const now = Date.now();
  const windowHits = (scamCheckRateMap.get(input.callerKey) ?? []).filter((t) => now - t < 60_000);
  if (windowHits.length >= 20) {
    return { error: 'Rate limit exceeded (anti-poisoning protection). Please wait before submitting another check.', status: 429 };
  }
  windowHits.push(now);
  scamCheckRateMap.set(input.callerKey, windowHits);

  const langInfo = detectLanguageAndNormalize(input.text);
  const lower = input.text.toLowerCase();
  const verifiedContact = verifiedRegistry.find((r) => r.channel_type === 'short_code' && r.status === 'Active')?.value ?? '8812';

  const urls = input.text.match(/(?:https?:\/\/)?[a-z0-9-]+\.[a-z]{2,}(?:\/\S*)?/gi) ?? [];
  const phones = input.text.match(/(?:\+?251|0)[\d-]{7,13}|\b\d{4}\b/g) ?? [];
  const handles = input.text.match(/@[a-z0-9_]{4,}/gi) ?? [];

  const pressure_cues: string[] = [];
  if (/urgent|immediately|10 minute|suspended|closes|arrest|አስቸኳይ|ወዲያው|saffisaa/i.test(input.text)) pressure_cues.push('Urgency / Fear');
  if (/pin|otp|password|code|passcode|ሚስጥር|የማረጋገጫ/i.test(input.text)) pressure_cues.push('Credential Request (PIN/OTP)');
  if (/don'?t tell|keep.*secret|no one else|ሚስጥር ያዙ|ለማንም አይንገሩ/i.test(input.text)) pressure_cues.push('Secrecy Demand');
  if (/prize|won|lottery|guaranteed return|loan approved.*fee|ሽልማት|ዕጣ/i.test(input.text)) pressure_cues.push('Greed / Advance-Fee');
  if (/wrong transfer|by mistake|send.*back|በስህተት/i.test(input.text)) pressure_cues.push('Wrong-Transfer Return');
  if (/national bank|nbe|head office|bank security|police|ፖሊስ/i.test(input.text)) pressure_cues.push('Authority Impersonation');

  const matchesKnown = KNOWN_SCAM_INDICATORS.some((ind) => lower.includes(ind));
  const lookalikeDomain = urls.some((u) => {
    const clean = u.toLowerCase();
    return (clean.includes('agentic') || clean.includes('bank')) && !verifiedRegistry.some((r) => r.status === 'Active' && clean.includes(r.value.toLowerCase()));
  });

  const activeOfficialValues = verifiedRegistry.filter((r) => r.status === 'Active').map((r) => r.value.toLowerCase());
  const exactOfficial = activeOfficialValues.some((v) => lower.trim() === v || (phones.some((p) => p.toLowerCase() === v) && pressure_cues.length === 0 && !lookalikeDomain && !matchesKnown));

  let verdict: ScamCheckVerdict = 'cannot_verify';
  let typology = 'Unverified / Unknown';
  let explanation = 'No match was found in the official Verified Communications Registry or known scam list. Absence of evidence does NOT mean safe.';
  let safe_next_step = `Stop and verify independently by calling ${verifiedContact} or opening the official bank app directly.`;

  if (exactOfficial) {
    verdict = 'official_confirmed';
    typology = 'Verified Official Bank Contact';
    explanation = 'Matched an active, signed entry inside the Verified Communications Registry with no impersonation or credential-extraction cues.';
    safe_next_step = `Even on official calls, never share your PIN or OTP. You may still hang up and dial ${verifiedContact} to be certain.`;
  } else if (matchesKnown || lookalikeDomain) {
    verdict = 'known_scam';
    typology = lookalikeDomain ? 'Brand Lookalike / Phishing Domain' : 'Known Active Scam Campaign Indicator';
    explanation = 'Input matches a blocked scam indicator or spoofed lookalike domain impersonating the bank.';
    safe_next_step = `Do NOT reply, click links, or transfer money. Hang up immediately and report via hotline ${verifiedContact}.`;
    publishSignal({
      type: 'scam.reported',
      version: 1,
      subject: { source: '11.11_scam_check', typology },
      severity: 'high',
      payload: { channel: input.channel, detected_lang: langInfo.detected_lang, lookalikeDomain },
      evidence_ids: [`EVD-SCHK-${Date.now()}`],
      producer: 'agent-scam-check',
      dedupe_key: `scam-check-known-${lower.slice(0, 24)}`,
      ttl_seconds: 3600,
    });
  } else if (pressure_cues.length >= 1) {
    verdict = 'high_risk_patterns';
    typology = pressure_cues.join(' + ');
    explanation = `Detected ${pressure_cues.length} social-engineering pressure cue(s): ${pressure_cues.join(', ')}. Real bank staff never demand secrecy or PIN/OTP.`;
    safe_next_step = `Pause before acting. Do not share codes or install remote-access apps. Call ${verifiedContact} using a number you trust.`;
  }

  return {
    check_id: `CHK-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    verdict,
    detected_language: langInfo.detected_lang,
    extracted_indicators: { urls, phones, handles, pressure_cues },
    typology,
    explanation,
    safe_next_step,
    verified_contact: verifiedContact,
    never_says_safe: true,
    rate_limit_remaining: Math.max(0, 20 - windowHits.length),
  };
}

// ── 11.13 Staff & Call-Centre Social-Engineering Guard ──
export function evaluateStaffServiceRequest(input: {
  requestType: 'phone_change' | 'device_rebind' | 'pin_reset' | 'limit_increase' | 'statement_disclosure' | 'account_unfreeze';
  failedAuthCount: number;
  headOfficePressureClaimed: boolean;
  repeatedCallerNumber: boolean;
  outsideCustomerPattern: boolean;
  checklistCompleted: boolean;
}) {
  let riskScore = 15;
  const flags: string[] = [];
  if (input.requestType === 'phone_change' || input.requestType === 'device_rebind' || input.requestType === 'account_unfreeze') {
    riskScore += 18;
  }
  if (input.failedAuthCount >= 2) {
    riskScore += 28;
    flags.push(`${input.failedAuthCount} recent failed auth attempt(s)`);
  }
  if (input.headOfficePressureClaimed) {
    riskScore += 32;
    flags.push('Caller claims "Head Office / IT" authority or urgency');
  }
  if (input.repeatedCallerNumber) {
    riskScore += 22;
    flags.push('Caller phone linked to multiple accounts today');
  }
  if (input.outsideCustomerPattern) {
    riskScore += 14;
    flags.push('Request deviates from customer historical pattern');
  }
  if (!input.checklistCompleted) {
    riskScore += 20;
    flags.push('Verification checklist incomplete — cannot execute');
  }

  riskScore = Math.min(99, riskScore);
  const action =
    riskScore >= 70 || !input.checklistCompleted
      ? 'HOLD_AND_ESCALATE'
      : riskScore >= 45
      ? 'STEP_UP_VERIFY'
      : 'PROCEED_STANDARD';

  return {
    riskScore,
    action,
    flags,
    safeRefusalScript:
      'For your protection, I cannot complete this change until our independent verification callback finishes. Refusing an unverified request is required bank policy and you will not be penalized for escalating.',
    noPunitiveStaffRanking: true,
    requiredVerificationSteps: [
      'Verify registered primary phone via out-of-band OTP/callback (never caller-supplied number).',
      'Confirm no active SIM-change alert in last 48h (tri-state checked).',
      'Log request into aggregate control-health telemetry without exposing personal notes.',
    ],
  };
}

// ── 11.14 Agent-Banking Network Integrity ──
export function getAgentNetworkIntegrity() {
  return {
    label: 'MOCK_SYNTHETIC_BENCHMARK',
    totalRegisteredOutlets: 420,
    flaggedOutlets: [
      {
        outletId: 'AGT-AA-1042',
        name: 'Merkato Express Kiosk',
        region: 'Addis Ababa',
        cashOutVelocityZ: 4.1,
        marketDayAdjusted: true,
        linkedScamVictims: 3,
        floatAnomaly: 'Rapid round-number cash-out within 7 min of inbound mobile transfers',
        status: 'Suspension Proposed (L2)',
      },
      {
        outletId: 'AGT-OR-2188',
        name: 'Adama Highway Agent Point',
        region: 'Oromia',
        cashOutVelocityZ: 3.4,
        marketDayAdjusted: true,
        linkedScamVictims: 1,
        floatAnomaly: 'Structured split withdrawals after 21:00',
        status: 'Field Visit Recommended (L1)',
      },
      {
        outletId: 'AGT-DD-0891',
        name: 'Unregistered ID "FastPay-99"',
        region: 'Dire Dawa',
        cashOutVelocityZ: 0,
        marketDayAdjusted: false,
        linkedScamVictims: 2,
        floatAnomaly: 'Customers reported fake agent outlet not present in licensed registry',
        status: 'Alert Published (Fake Agent)',
      },
    ],
  };
}

// ── 11.15 Corporate Payee-Change (BEC) Guard ──
export function evaluateCorporateBec(input: {
  companyName: string;
  amountETB: number;
  requestChannel: 'email' | 'fax' | 'portal' | 'phone';
  newBeneficiary: boolean;
  matchesInvoiceHistory: boolean;
  matchesVendorMaster: boolean;
  primaryCallbackDone: boolean;
  secondaryCallbackDone: boolean;
  highValueThresholdETB?: number;
}) {
  const highValueFloor = input.highValueThresholdETB ?? 500_000;
  const isHighValue = input.amountETB >= highValueFloor;
  let score = 10;
  const findings: string[] = [];

  if (input.requestChannel === 'email' || input.requestChannel === 'fax') {
    score += 24;
    findings.push(`Unauthenticated request channel (${input.requestChannel}) — elevated BEC vector`);
  }
  if (input.newBeneficiary) {
    score += 20;
    findings.push('First-time / changed beneficiary bank details');
  }
  if (!input.matchesInvoiceHistory) {
    score += 22;
    findings.push('Beneficiary does not match historical invoice disbursements');
  }
  if (!input.matchesVendorMaster) {
    score += 18;
    findings.push('Bank account mismatch vs verified Vendor Master');
  }
  if (!input.primaryCallbackDone) {
    findings.push('REQUIRED: Complete callback to registered KYC number (NOT number in email/request)');
  }
  if (isHighValue && !input.secondaryCallbackDone) {
    findings.push(`HIGH-VALUE (≥ ETB ${highValueFloor.toLocaleString()}): Second independent registered contact confirmation required`);
  }

  const blocked = !input.primaryCallbackDone || (isHighValue && !input.secondaryCallbackDone);
  const verdict = blocked ? 'BLOCK_PENDING_CALLBACK' : score >= 55 ? 'COOLING_OFF_24H' : 'ELIGIBLE_DUAL_AUTH';

  return {
    companyName: input.companyName,
    amountETB: input.amountETB,
    isHighValue,
    riskScore: Math.min(99, score),
    verdict,
    dualAuthRequired: true,
    coolingOffHours: score >= 55 ? 24 : 0,
    findings,
  };
}
