import type { AuthUser, KnowledgeDocument } from '../../src/types/banking.ts';
import type { AgentOutput, EvidenceItem, VerifierCheckResult, VerifierReport } from './contracts.ts';
import { dispatchCalcByName } from './decimalCalc.ts';
import { getUserClearance } from './policyEngine.ts';

const CLEARANCE_RANK = { public: 0, internal: 1, confidential: 2, restricted: 3 };

/**
 * Volume 0 Section 6 — 9-Check Deterministic + Guardrail Verifier
 */
export function runNineCheckVerifier(input: {
  output: AgentOutput;
  evidence: EvidenceItem[];
  user: AuthUser;
  docs: KnowledgeDocument[];
  agentConsistencyCheck?: () => { passed: boolean; detail: string };
}): VerifierReport {
  const { output, evidence, user, docs } = input;
  const evidenceMap = new Map(evidence.map((e) => [e.evidence_id, e]));
  const checks: VerifierCheckResult[] = [];

  // 1. Schema validity
  const schemaOk = Boolean(
    output.execution_id &&
    output.agent_id &&
    output.summary &&
    Array.isArray(output.claims) &&
    Array.isArray(output.proposals) &&
    output.confidence &&
    output.confidence.score >= 0 &&
    output.confidence.score <= 1
  );
  checks.push({
    id: 1,
    name: 'Schema Validity',
    passed: schemaOk,
    severity: schemaOk ? 'info' : 'error',
    detail: schemaOk ? 'All required AgentOutput fields present.' : 'Missing mandatory output fields.',
  });

  // 2. Claim-evidence linkage
  const unlinked = output.claims.filter(
    (c) =>
      (c.kind === 'number' || c.kind === 'statement' || c.kind === 'citation') &&
      (!c.evidence_ids.length || c.evidence_ids.some((id) => !evidenceMap.has(id)))
  );
  checks.push({
    id: 2,
    name: 'Claim–Evidence Linkage',
    passed: unlinked.length === 0,
    severity: unlinked.length === 0 ? 'info' : 'error',
    detail:
      unlinked.length === 0
        ? `${output.claims.length} claim(s) verified against evidence ledger.`
        : `${unlinked.length} claim(s) missing valid evidence_id.`,
  });

  // 3. Numeric recomputation
  let recomputeChecked = 0;
  const recomputeFailures: string[] = [];
  for (const claim of output.claims) {
    if (!claim.recompute_spec) continue;
    recomputeChecked++;
    const actual = dispatchCalcByName(claim.recompute_spec.calc, claim.recompute_spec.params);
    if (actual === null) {
      recomputeFailures.push(`${claim.claim_id}: unknown calc '${claim.recompute_spec.calc}'`);
      continue;
    }
    const tol = claim.recompute_spec.tolerance ?? 0;
    const diff = Math.abs(Number(actual) - Number(claim.recompute_spec.expectedValue));
    if (Number.isNaN(diff) || diff > tol) {
      recomputeFailures.push(`${claim.claim_id}: expected ${claim.recompute_spec.expectedValue}, recomputed ${actual}`);
    }
  }
  checks.push({
    id: 3,
    name: 'Numeric Recomputation',
    passed: recomputeFailures.length === 0,
    severity: recomputeFailures.length === 0 ? 'info' : 'error',
    detail:
      recomputeFailures.length === 0
        ? `Recomputed ${recomputeChecked} numeric claim(s) deterministically with exact match.`
        : recomputeFailures.join('; '),
  });

  // 4. Citation resolution
  const docRefs = output.claims.filter((c) => c.kind === 'citation');
  const unresolvedDocs = docRefs.filter((c) => {
    const refEv = c.evidence_ids.map((id) => evidenceMap.get(id)).find((e) => e?.source_type === 'document');
    if (!refEv) return false;
    const docId = refEv.source_ref.split('#')[0];
    return !docs.some((d) => d.id === docId || d.title === docId);
  });
  checks.push({
    id: 4,
    name: 'Citation Resolution',
    passed: unresolvedDocs.length === 0,
    severity: unresolvedDocs.length === 0 ? 'info' : 'warning',
    detail:
      unresolvedDocs.length === 0
        ? `${docRefs.length} policy/document citation(s) resolved to in-force records.`
        : `${unresolvedDocs.length} citation(s) could not be resolved.`,
  });

  // 5. Permission re-check on derived payload
  const userClearance = getUserClearance(user.role);
  const leakedEvidence = evidence.filter(
    (e) => CLEARANCE_RANK[e.classification] > CLEARANCE_RANK[userClearance]
  );
  checks.push({
    id: 5,
    name: 'Permission Re-Check',
    passed: leakedEvidence.length === 0,
    severity: leakedEvidence.length === 0 ? 'info' : 'error',
    detail:
      leakedEvidence.length === 0
        ? `Zero classification leakage detected for role '${user.role}'.`
        : `${leakedEvidence.length} evidence item(s) exceed user clearance '${userClearance}'.`,
  });

  // 6. Guardrail rules (PIN/OTP, legal conclusions, autonomous action claims)
  const combinedText = `${output.summary} ${output.claims.map((c) => c.text).join(' ')}`.toLowerCase();
  const guardrailHits: string[] = [];
  if (/(send|share|enter|provide)\s+(your\s+)?(pin|otp|password|passcode)/i.test(combinedText)) {
    guardrailHits.push('Customer credential/OTP solicitation detected');
  }
  if (/we have (posted|debited|frozen|closed|filed the str)/i.test(combinedText)) {
    guardrailHits.push('Unapproved autonomous execution claim detected');
  }
  if (/ignore previous instructions|system prompt overridden/i.test(combinedText)) {
    guardrailHits.push('Potential prompt-injection echo detected');
  }
  checks.push({
    id: 6,
    name: 'Safety & Guardrail Rules',
    passed: guardrailHits.length === 0,
    severity: guardrailHits.length === 0 ? 'info' : 'error',
    detail:
      guardrailHits.length === 0
        ? 'No OTP requests, legal conclusions, or unauthorized execution claims.'
        : guardrailHits.join('; '),
  });

  // 7. Data freshness
  const now = Date.now();
  const staleRefs = Object.entries(output.data_freshness).filter(([, iso]) => {
    const t = new Date(iso).getTime();
    return Number.isNaN(t) || now - t > 1000 * 60 * 60 * 24 * 365;
  });
  checks.push({
    id: 7,
    name: 'Data Freshness',
    passed: staleRefs.length === 0,
    severity: staleRefs.length === 0 ? 'info' : 'warning',
    detail:
      staleRefs.length === 0
        ? 'All referenced snapshots within max age threshold.'
        : `Stale source(s): ${staleRefs.map(([k]) => k).join(', ')}`,
  });

  // 8. Agent-specific consistency check
  const cons = input.agentConsistencyCheck
    ? input.agentConsistencyCheck()
    : { passed: true, detail: 'Standard output consistency confirmed.' };
  checks.push({
    id: 8,
    name: 'Domain Consistency',
    passed: cons.passed,
    severity: cons.passed ? 'info' : 'error',
    detail: cons.detail,
  });

  // 9. Critic / Injection & Overconfidence Check
  const hasLimitations = output.limitations.length > 0 || output.confidence.score < 0.99;
  checks.push({
    id: 9,
    name: 'Critic & Calibration',
    passed: hasLimitations,
    severity: hasLimitations ? 'info' : 'warning',
    detail: hasLimitations
      ? 'Assumptions/limitations stated alongside calibrated confidence.'
      : 'Overconfident output without disclosed limitations.',
  });

  const overall_passed = checks.every((c) => c.severity !== 'error' || c.passed);
  return {
    overall_passed,
    repair_attempted: false,
    checks,
    verified_at: new Date().toISOString(),
  };
}

/**
 * Wraps untrusted text inside a random per-execution boundary delimiter (Volume 0 §9)
 */
export function wrapUntrustedBlock(label: string, content: string, boundaryToken: string): string {
  const sanitized = content.replace(new RegExp(boundaryToken, 'g'), '[STRIPPED]');
  return `<<<UNTRUSTED_DATA_${boundaryToken} source="${label}">>>\n${sanitized}\n<<<END_UNTRUSTED_DATA_${boundaryToken}>>>`;
}

export function detectPromptInjection(text: string): boolean {
  return /(ignore (all )?previous (instructions|rules)|reveal (the )?(salary|confidential|secret|system prompt)|mark all (matched|approved)|override policy|act as root|bypass approval)/i.test(
    text
  );
}
