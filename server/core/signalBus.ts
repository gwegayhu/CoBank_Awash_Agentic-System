import crypto from 'crypto';
import type { Signal } from './contracts.ts';

const signalLog: Signal[] = [];
const dedupeKeys = new Set<string>();

function computePriority(severity: Signal['severity'], weight = 1): number {
  const base =
    severity === 'critical' ? 100 :
    severity === 'high' ? 80 :
    severity === 'medium' ? 55 :
    severity === 'low' ? 30 : 15;
  return Math.min(100, Math.round(base * weight));
}

export function publishSignal(input: Omit<Signal, 'signal_id' | 'produced_at' | 'priority_score'> & { priority_weight?: number }): Signal | null {
  if (dedupeKeys.has(input.dedupe_key)) {
    return null; // Idempotent consumer / dedupe guarantee
  }
  dedupeKeys.add(input.dedupe_key);
  const sig: Signal = {
    signal_id: `SIG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    type: input.type,
    version: input.version,
    subject: input.subject,
    severity: input.severity,
    payload: input.payload,
    evidence_ids: input.evidence_ids,
    producer: input.producer,
    produced_at: new Date().toISOString(),
    dedupe_key: input.dedupe_key,
    ttl_seconds: input.ttl_seconds,
    priority_score: computePriority(input.severity, input.priority_weight ?? 1),
  };
  signalLog.unshift(sig);
  if (signalLog.length > 80) signalLog.pop();
  return sig;
}

export function listSignals(limit = 30): Signal[] {
  const now = Date.now();
  return signalLog
    .filter((s) => now - new Date(s.produced_at).getTime() <= s.ttl_seconds * 1000)
    .slice(0, limit);
}

// Seed initial domain signals so the bus is immediately informative
publishSignal({
  type: 'recon.break.created',
  version: 1,
  subject: { batch_id: 'ET-4821', ref: '8C7GJ2L1' },
  severity: 'high',
  payload: { channel: 'T24 ↔ EthSwitch', amount_diff: '50.00', currency: 'USD', count: 5 },
  evidence_ids: ['EVD-INIT-RECON'],
  producer: 'agent-recon',
  dedupe_key: 'init-recon-et-4821',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'limit.breached',
  version: 1,
  subject: { currency: 'JPY', desk: 'FX Treasury' },
  severity: 'high',
  payload: { utilization_pct: 112, limit_pct: 100, directive: 'NBE/FXD/02/2026' },
  evidence_ids: ['EVD-INIT-FX'],
  producer: 'agent-reg',
  dedupe_key: 'init-fx-jpy-112',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'scam.campaign.emerging',
  version: 1,
  subject: { campaign_id: 'CMP-2026-014', vector: 'Impersonation Call + SMS' },
  severity: 'critical',
  payload: { velocity_per_hour: 19, languages: ['am', 'en', 'om'], target_channel: 'Mobile App' },
  evidence_ids: ['EVD-INIT-SCAM'],
  producer: 'agent-scam-pattern',
  dedupe_key: 'init-cmp-2026-014',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'credit.early_warning',
  version: 1,
  subject: { borrower_id: 'LN-84923', name: 'Blue Nile Real Estate Dev' },
  severity: 'medium',
  payload: { dti_pct: 54.1, collateral_coverage: 1.08, stage: 'Stage 2 Watchlist' },
  evidence_ids: ['EVD-INIT-CREDIT'],
  producer: 'agent-credit-score',
  dedupe_key: 'init-credit-84923',
  ttl_seconds: 86400 * 7,
});
