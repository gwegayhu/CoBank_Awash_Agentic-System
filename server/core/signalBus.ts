import crypto from 'crypto';
import type { Classification, Signal } from './contracts.ts';

const CLEARANCE_RANK: Record<Classification, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
  restricted: 3,
};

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
    classification: input.classification ?? (input.type.startsWith('cyber.') ? 'restricted' : 'internal'),
    payload: input.payload,
    evidence_ids: input.evidence_ids,
    producer: input.producer,
    produced_at: new Date().toISOString(),
    dedupe_key: input.dedupe_key,
    ttl_seconds: input.ttl_seconds,
    priority_score: computePriority(input.severity, input.priority_weight ?? 1),
  };
  signalLog.unshift(sig);
  if (signalLog.length > 120) signalLog.pop();
  return sig;
}

export function listSignals(limit = 30, maxClearance: Classification = 'internal'): Signal[] {
  const now = Date.now();
  const maxRank = CLEARANCE_RANK[maxClearance];
  return signalLog
    .filter((s) => {
      const alive = now - new Date(s.produced_at).getTime() <= s.ttl_seconds * 1000;
      const cls = s.classification ?? (s.type.startsWith('cyber.') ? 'restricted' : 'internal');
      return alive && CLEARANCE_RANK[cls] <= maxRank;
    })
    .slice(0, limit);
}

// Seed initial domain signals so the bus is immediately informative (all SYNTHETIC demo telemetry)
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

// SYNTHETIC Infrastructure & App/DB Signals
publishSignal({
  type: 'infra.incident.opened',
  version: 1,
  subject: { incident_id: 'INC-INFRA-2041', ci: 'WAN-ETHSWITCH-PRI-01' },
  severity: 'critical',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', root_cause: 'Packet loss burst on EthSwitch primary uplink', suppressed_alarms: 37, branches_impacted: 42 },
  evidence_ids: ['EVD-INFRA-2041'],
  producer: 'det-topology-correlator',
  dedupe_key: 'init-infra-2041',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'service.degraded',
  version: 1,
  subject: { service_id: 'SVC-CARD-AUTH', tier: 'Tier-0' },
  severity: 'high',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', auth_decline_rate_pct: 6.4, latency_p95_ms: 1420, cause: 'Upstream WAN jitter' },
  evidence_ids: ['EVD-SVC-CARDAUTH'],
  producer: 'det-slo-monitor',
  dedupe_key: 'init-svc-card-auth',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'atm.fleet.degraded',
  version: 1,
  subject: { region: 'Addis Ababa — Bole / Kirkos', cluster: 'ATM-CLUS-AA-03' },
  severity: 'high',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', offline_count: 14, power_loss_count: 8, device_fault_count: 6 },
  evidence_ids: ['EVD-ATM-CLUS-03'],
  producer: 'det-atm-fleet',
  dedupe_key: 'init-atm-clus-03',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'pos.terminal.cluster_offline',
  version: 1,
  subject: { cluster: 'POS-MERCH-HAWASSA-02', merchant_tier: 'Retail Key' },
  severity: 'medium',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', offline_terminals: 29, cause: 'Telecom APN cell tower congestion' },
  evidence_ids: ['EVD-POS-HW-02'],
  producer: 'det-pos-fleet',
  dedupe_key: 'init-pos-hw-02',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'batch.sla.at_risk',
  version: 1,
  subject: { job_id: 'BATCH-T24-EOD-INTEREST', sla_deadline: '04:00 EAT' },
  severity: 'high',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', projected_finish: '04:38 EAT', overrun_minutes: 38, bottleneck: 'DB lock wait on POSTING_QUEUE' },
  evidence_ids: ['EVD-BATCH-EOD'],
  producer: 'det-batch-watcher',
  dedupe_key: 'init-batch-eod-01',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'db.health.warning',
  version: 1,
  subject: { db_id: 'DB-CORE-T24-DR', metric: 'replication_lag_seconds' },
  severity: 'high',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', lag_seconds: 184, threshold_seconds: 30, tablespace_days_to_full: 19 },
  evidence_ids: ['EVD-DB-DR-LAG'],
  producer: 'det-db-health',
  dedupe_key: 'init-db-dr-lag',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'app.slo.burn',
  version: 1,
  subject: { app_id: 'APP-MOBILE-BANKING', slo: '99.90% availability' },
  severity: 'high',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', burn_rate_1h: 4.8, error_budget_remaining_pct: 28, correlated_change: 'CHG-2026-1192' },
  evidence_ids: ['EVD-APP-MOB-BURN'],
  producer: 'det-slo-monitor',
  dedupe_key: 'init-app-mob-burn',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'change.high_risk',
  version: 1,
  subject: { change_id: 'CHG-2026-1192', service: 'Mobile Banking API Gateway' },
  severity: 'medium',
  classification: 'internal',
  payload: { source: 'SYNTHETIC', window: 'Peak Payroll Transfer', correlation_score: 0.87, rollback_ready: true },
  evidence_ids: ['EVD-CHG-1192'],
  producer: 'det-change-correlator',
  dedupe_key: 'init-chg-1192',
  ttl_seconds: 86400 * 7,
});
// Restricted Security Signals (P-DATA-01: NEVER exposed to non-SOC roles)
publishSignal({
  type: 'cyber.credential_attack',
  version: 1,
  subject: { case_id: 'SOC-2026-0891', target: 'ADFS Staff SSO Gateway' },
  severity: 'critical',
  classification: 'restricted',
  payload: { source: 'SYNTHETIC', pattern: 'Password spraying across 64 privileged accounts', mitre_status: 'PROPOSED', tactic: 'T1110.003' },
  evidence_ids: ['EVD-SOC-0891'],
  producer: 'det-soc-correlator',
  dedupe_key: 'init-soc-0891',
  ttl_seconds: 86400 * 7,
});
publishSignal({
  type: 'cyber.incident.suspected',
  version: 1,
  subject: { case_id: 'SOC-2026-0894', target: 'CORE-BATCH-WIN-04' },
  severity: 'high',
  classification: 'restricted',
  payload: { source: 'SYNTHETIC', pattern: 'Ransomware precursor: unusual shadow copy & SMB burst', mitre_status: 'PROPOSED', tactic: 'T1490' },
  evidence_ids: ['EVD-SOC-0894'],
  producer: 'det-soc-correlator',
  dedupe_key: 'init-soc-0894',
  ttl_seconds: 86400 * 7,
});
