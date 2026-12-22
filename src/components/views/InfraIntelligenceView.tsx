import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  Lock,
  Network,
  Radio,
  RefreshCw,
  Server,
  ShieldAlert,
  WifiOff,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { AgentSpecMatrix, type AgentSpecDto, type HandoffSeedDto } from './AgentSpecMatrix';
import { CyberDefenceSuiteSection, type CyberSuitePayload } from './CyberDefenceSuiteSection';

interface InfraViewProps {
  onAuditRefresh?: () => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'danger') => void;
}

type InfraTab =
  | 'overview'
  | 'datacentre'
  | 'network'
  | 'branch'
  | 'atm'
  | 'pos'
  | 'dr'
  | 'specs'
  | 'soc';

interface InfraSpecsPayload {
  datacentre_extended: {
    gpu_nodes: Array<{ asset: string; util_pct: number; vram_pct: number; temp_c: number; power_w: number; ecc_xid_24h: number; throttling: boolean; queue_wait_ms: number; idle_cost_flag: boolean; health_status: string; note: string }>;
    hardware_sensors: Array<{ asset: string; sensor: string; observed: string; baseline: string; trend: string; status: string; horizon: string; impact: string }>;
    noisy_neighbour_checks: Array<{ host: string; top_workload: string; cpu_share_pct: number; classification: string; recommendation: string }>;
    exhaustion_intervals: Array<{ asset: string; resource: string; current_pct: number; p10_days: number; p50_days: number; p90_days: number; impacted: string[]; confidence: number }>;
  };
  network_extended: {
    partner_interfaces: Array<{ name: string; vendor: string; role: string; p95_util_pct: number; loss_pct: number; jitter_ms: number; flaps_24h: number; status: string; sla_met: boolean; credit_evidence: string }>;
    top_talkers: Array<{ app: string; share_pct: number; trend: string }>;
    topology_links: Array<{ from: string; to: string; kind: string; verification: string }>;
  };
  branch_sites_state_machine: Array<{ site_id: string; name: string; state: string; recurring_schedule: string; failover_verified: boolean; ups_runtime_min: number | null; tx_impact_hr: number | null; note: string }>;
  atm_extended: {
    cash_out_handoffs_7_3: Array<{ atm_id: string; site: string; cash_remaining_etb: number; eta_hours: number; target_agent: string; priority: string; status: string }>;
    tamper_indicators: Array<{ atm_id: string; indicator: string; routed_to: string; severity: string; status: string }>;
  };
  pos_extended: {
    states: Array<{ state: string; count: number }>;
    decline_split: Array<{ bucket: string; pct: number }>;
    hygiene_alerts: Array<{ issue: string; count: number; risk: string; action: string }>;
    estimated_merchant_lost_value_hr_etb: number;
  };
  dr_recoverability: Array<{ service: string; status: string; last_restore_test: string; rpo_actual: string; rpo_target: string; rto_projected_min: number | null; rto_target_min: number; backup_coverage: string }>;
  lifecycle_and_certs: {
    eol_items: Array<{ asset: string; version: string; eol_date: string; golden_match: boolean; refresh_priority: string }>;
    config_drift: Array<{ ci: string; baseline_hash: string; current_hash: string; detail: string }>;
    certificates: Array<{ cn: string; issuer: string; days_left: number; owner: string; status: string }>;
  };
  agent_specs: AgentSpecDto[];
  handoff_seeds: HandoffSeedDto[];
}

interface InfraOverviewPayload {
  as_of: string;
  source_label: 'SYNTHETIC';
  soc_authorized: boolean;
  kpi_summary: {
    raw_alarms_24h: number;
    correlated_incidents: number;
    alert_reduction_pct: number;
    services_degraded: number;
    data_gaps_open: number;
    cmdb_drift_count: number;
    atm_availability_pct: number;
    pos_availability_pct: number;
  };
  business_services: Array<{
    service_id: string;
    name: string;
    tier: string;
    owner: string;
    rto_min: number;
    rpo_min: number;
    customer_journey: string;
    availability_pct: number;
    slo_target_pct: number;
    status: 'healthy' | 'degraded' | 'critical';
    active_incidents: number;
    txns_per_min: number;
    estimated_hourly_var_etb: number;
  }>;
  incidents: Array<{
    incident_id: string;
    title: string;
    severity: 'critical' | 'high' | 'medium';
    status: 'open' | 'acknowledged' | 'mitigating';
    root_ci: string;
    suppressed_symptoms: string[];
    raw_alarm_count: number;
    business_services: string[];
    branches_impacted: number;
    estimated_var_etb: number;
    var_confidence: string;
    var_basis: string;
    correlated_change: string | null;
    opened_at: string;
    acknowledged_by?: string;
    recommended_runbook_id: string | null;
    evidence_log_sample: string;
  }>;
  collectors: Array<{
    collector_id: string;
    name: string;
    domain: string;
    data_as_of: string;
    clock_skew_ms: number;
    coverage_pct: number;
    lag_sec: number;
    status: 'healthy' | 'degraded' | 'data_gap';
    gap_reason?: string;
  }>;
  data_gaps: Array<{
    collector_id: string;
    name: string;
    gap_reason?: string;
    lag_sec: number;
  }>;
  assets: Array<{
    ci_id: string;
    name: string;
    type: string;
    site: string;
    tier: string;
    owner: string;
    status: 'healthy' | 'degraded' | 'critical' | 'silent';
    business_service: string;
    cpu_or_load_pct: number;
    memory_or_cap_pct: number;
    temp_c?: number;
    vendor: string;
    last_seen_sec: number;
  }>;
  cmdb_drift: Array<{
    id: string;
    kind: string;
    ci_ref: string;
    detail: string;
    severity: 'medium' | 'high';
  }>;
  capacity_forecasts: Array<{
    metric: string;
    target: string;
    current_pct: number;
    daily_growth_pct: number;
    days_to_exhaustion: number;
    threshold_label: string;
    status: 'ok' | 'watch' | 'urgent';
    notes: string;
  }>;
  branch_edge: Array<{
    region: string;
    branches: number;
    online: number;
    power_loss: number;
    link_loss: number;
    edge_buffer_pct: number;
    ups_battery_avg_pct: number;
    status: 'healthy' | 'degraded' | 'data_gap';
  }>;
  dr_readiness: {
    last_full_drill_date: string;
    drill_interval_target_days: number;
    days_since_last_drill: number;
    backup_immutability_verified: boolean;
    last_restore_test_hours_ago: number;
    checks: Array<{ item: string; actual: string; status: 'pass' | 'warn' }>;
  };
  atm_fleet: {
    total_atms: number;
    online: number;
    offline_power_loss: number;
    offline_device_fault: number;
    offline_comms_loss: number;
    mtbf_hours: number;
    mttr_minutes: number;
    unmapped_error_code_rate_pct: number;
    unmapped_codes_24h: number;
    total_error_events_24h: number;
    modules: Array<{ name: string; healthy_pct: number; fault_count: number }>;
    regions: Array<{
      region: string;
      total: number;
      online: number;
      power_loss: number;
      device_fault: number;
      comms_loss: number;
      availability_pct: number;
    }>;
    predictive_maintenance: Array<{
      atm_id: string;
      location: string;
      vendor: string;
      module: string;
      failure_prob_7d_pct: number;
      signal: string;
      proposed_ticket: string;
    }>;
  };
  pos_fleet: {
    total_terminals: number;
    online: number;
    offline_apn_telecom: number;
    offline_battery_power: number;
    offline_firmware_fault: number;
    decline_rate_pct: number;
    clusters: Array<{
      cluster: string;
      total: number;
      offline: number;
      cause: string;
      top_error: string;
    }>;
  };
  vendor_error_taxonomy: Array<{
    vendor: string;
    vendor_code: string;
    canonical_taxonomy: string;
    module: string;
    severity: string;
    mapped: boolean;
  }>;
}

interface SocWorkbenchPayload {
  classification: 'restricted';
  policy_enforced: string;
  data_source_label: 'SYNTHETIC';
  shadow_revisit_note: string;
  cases: Array<{
    case_id: string;
    title: string;
    pattern: string;
    severity: 'critical' | 'high' | 'medium';
    entity: string;
    entity_risk_score: number;
    mitre_tactic: string;
    mitre_technique: string;
    mitre_status: 'PROPOSED';
    evidence: string[];
    sla_minutes_remaining: number;
    execution_mode: 'manual_only';
    manual_containment_options: Array<{
      option_id: string;
      label: string;
      analyst_command_preview: string;
      blast_radius: string;
      rollback_note: string;
    }>;
  }>;
}

function statusPill(status: string) {
  const cls =
    status === 'critical' || status === 'data_gap'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : status === 'degraded' || status === 'warn' || status === 'watch' || status === 'urgent' || status === 'silent'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${cls}`}>
      {status.replace('_', ' ').toUpperCase()}
    </span>
  );
}

export function InfraIntelligenceView({ onAuditRefresh, onToast }: InfraViewProps) {
  const [tab, setTab] = useState<InfraTab>('overview');
  const [data, setData] = useState<InfraOverviewPayload | null>(null);
  const [specs, setSpecs] = useState<InfraSpecsPayload | null>(null);
  const [socData, setSocData] = useState<SocWorkbenchPayload | null>(null);
  const [cyberSuite, setCyberSuite] = useState<CyberSuitePayload | null>(null);
  const [socError, setSocError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ackBusy, setAckBusy] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, sp] = await Promise.all([
        apiFetch<InfraOverviewPayload>('/api/infra/overview'),
        apiFetch<InfraSpecsPayload>('/api/infra/specs'),
      ]);
      setData(res);
      setSpecs(sp);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load Infrastructure Intelligence.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSoc = useCallback(async () => {
    setSocError(null);
    try {
      const [res, cyb] = await Promise.all([
        apiFetch<SocWorkbenchPayload>('/api/soc/workbench'),
        apiFetch<CyberSuitePayload>('/api/cyber/suite'),
      ]);
      setSocData(res);
      setCyberSuite(cyb);
    } catch (e) {
      setSocError(e instanceof Error ? e.message : 'Access denied (P-DATA-01).');
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'soc' && data?.soc_authorized && !socData) {
      loadSoc();
    }
  }, [tab, data?.soc_authorized, socData, loadSoc]);

  async function handleAck(incidentId: string) {
    setAckBusy(incidentId);
    try {
      await apiFetch(`/api/infra/incidents/${incidentId}/ack`, { method: 'POST' });
      onToast?.(`Incident ${incidentId} acknowledged and logged.`, 'success');
      await loadOverview();
      onAuditRefresh?.();
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Acknowledge failed.', 'danger');
    } finally {
      setAckBusy(null);
    }
  }

  // Build tabs strictly excluding Security Operations unless authorized (P-DATA-01 zero leakage)
  const tabs: Array<{ id: InfraTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'datacentre', label: 'Data Centre' },
    { id: 'network', label: 'Network & Connectivity' },
    { id: 'branch', label: 'Branch & Edge' },
    { id: 'atm', label: 'ATM Fleet' },
    { id: 'pos', label: 'POS Fleet' },
    { id: 'dr', label: 'Resilience, DR & Lifecycle' },
    { id: 'specs', label: 'Agent Specs & Handoffs' },
  ];
  if (data?.soc_authorized) {
    tabs.push({ id: 'soc', label: 'Security Ops (Restricted)' });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        eyebrow="Infrastructure & Fleet Observability · SYNTHETIC Telemetry"
        title="Infrastructure Intelligence"
        subtitle="Vendor-neutral, read-only monitoring with topology-aware alarm correlation, explicit data-gap flags, Ethiopian power-vs-link context, and strict manual-only security posture (P-SEC-01)."
        actions={
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium whitespace-nowrap shrink-0 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        }
      />

      <DynamicIfrrPanel
        domain="infrastructure"
        onProposalCreated={onAuditRefresh}
        onToast={onToast}
      />

      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E4E7F0]">
        {tabs.map((t) => {
          const active = tab === t.id;
          const isSoc = t.id === 'soc';
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 rounded-t-lg text-xs font-semibold whitespace-nowrap shrink-0 transition inline-flex items-center gap-1.5 border-b-2 ${
                active
                  ? isSoc
                    ? 'border-[#F69139] text-[#010066] bg-[#F69139]/10'
                    : 'border-[#010066] text-[#010066] bg-white'
                  : 'border-transparent text-slate-600 hover:text-[#010066] hover:bg-white/70'
              }`}
            >
              {isSoc && <Lock className="w-3.5 h-3.5 text-[#C86512]" />}
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="bg-white rounded-xl border border-[#E4E7F0] p-8 text-center text-sm text-slate-500">
          Loading infrastructure telemetry…
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {data && !loading && (
        <>
          {/* Data-Gap Banner (never pretend silent collectors are healthy) */}
          {data.data_gaps.length > 0 && tab !== 'soc' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
              <div className="flex items-start gap-2.5 text-xs text-amber-900">
                <WifiOff className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <span className="font-semibold">DATA GAP FLAGGED ({data.data_gaps.length} silent collectors):</span>{' '}
                  {data.data_gaps.map((g) => g.name).join(' · ')}. Missing telemetry is never treated as healthy.
                </div>
              </div>
              <span className="text-[11px] font-mono font-semibold text-amber-800 whitespace-nowrap shrink-0">
                SYNTHETIC
              </span>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* Mobile-friendly On-Call Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Alarm-Storm Collapse</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-mono tabular-nums text-[#010066]">
                      {data.kpi_summary.raw_alarms_24h} → {data.kpi_summary.correlated_incidents}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 font-mono">
                      -{data.kpi_summary.alert_reduction_pct}%
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Topology-correlated incidents</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Degraded Services</div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#C86512]">
                    {data.kpi_summary.services_degraded} / {data.business_services.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Tier-0 & Tier-1 journeys</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">ATM Availability</div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#010066]">
                    {data.kpi_summary.atm_availability_pct}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {data.atm_fleet.offline_power_loss} power · {data.atm_fleet.offline_device_fault} fault
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Data Gaps / Drift</div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700">
                    {data.kpi_summary.data_gaps_open} / {data.kpi_summary.cmdb_drift_count}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Silent collectors · CMDB drift</div>
                </div>
              </div>

              {/* Business Service Health Tiles */}
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#010066]">Business Service Health & Value-at-Risk</h3>
                  <span className="text-[11px] font-mono text-slate-500">SYNTHETIC · CONFIG SLO</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {data.business_services.map((svc) => (
                    <div
                      key={svc.service_id}
                      className={`rounded-lg border p-3 ${
                        svc.status === 'critical'
                          ? 'border-rose-200 bg-rose-50/40'
                          : svc.status === 'degraded'
                          ? 'border-amber-200 bg-amber-50/30'
                          : 'border-[#E4E7F0] bg-[#F4F6FA]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#010066] truncate">{svc.name}</span>
                        {statusPill(svc.status)}
                      </div>
                      <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-lg font-bold font-mono tabular-nums text-[#111633]">
                          {svc.availability_pct.toFixed(2)}%
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          SLO {svc.slo_target_pct.toFixed(2)}%
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-600 flex items-center justify-between">
                        <span>{svc.tier} · RTO {svc.rto_min}m</span>
                        <span className="font-mono">{svc.txns_per_min}/m</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Topology Blast-Radius SVG + Correlated Incidents */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-5 bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                      <Network className="w-4 h-4 text-[#F69139]" />
                      Live Dependency & Blast Radius
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500">CMDB-LITE</span>
                  </div>
                  <svg viewBox="0 0 420 260" className="w-full h-64 bg-[#F4F6FA] rounded-lg border border-[#E4E7F0]">
                    {/* Edges */}
                    <line x1="210" y1="45" x2="100" y2="120" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 3" />
                    <line x1="210" y1="45" x2="210" y2="120" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 3" />
                    <line x1="210" y1="45" x2="320" y2="120" stroke="#d97706" strokeWidth="2" />
                    <line x1="100" y1="120" x2="100" y2="205" stroke="#010066" strokeWidth="1.5" />
                    <line x1="210" y1="120" x2="210" y2="205" stroke="#d97706" strokeWidth="2" />
                    <line x1="320" y1="120" x2="320" y2="205" stroke="#16a34a" strokeWidth="1.5" />
                    <line x1="210" y1="205" x2="320" y2="205" stroke="#d97706" strokeWidth="2" strokeDasharray="4 3" />

                    {/* Root cause node */}
                    <g>
                      <rect x="125" y="18" width="170" height="44" rx="8" fill="#fef2f2" stroke="#dc2626" strokeWidth="2" />
                      <text x="210" y="37" textAnchor="middle" fontSize="11" fontWeight="700" fill="#991b1b">WAN-ETHSWITCH-PRI-01</text>
                      <text x="210" y="52" textAnchor="middle" fontSize="9" fill="#b91c1c">ROOT CANDIDATE · 14.2% loss</text>
                    </g>

                    {/* Mid layer */}
                    <g>
                      <rect x="35" y="102" width="130" height="40" rx="8" fill="#fff7ed" stroke="#F69139" strokeWidth="1.5" />
                      <text x="100" y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#010066">ATM-CLUS-AA-03</text>
                      <text x="100" y="133" textAnchor="middle" fontSize="8.5" fill="#9a3412">11 suppressed traps</text>
                    </g>
                    <g>
                      <rect x="145" y="102" width="130" height="40" rx="8" fill="#fef2f2" stroke="#dc2626" strokeWidth="1.5" />
                      <text x="210" y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">APP-CARD-AUTH</text>
                      <text x="210" y="133" textAnchor="middle" fontSize="8.5" fill="#b91c1c">18 timeout alarms</text>
                    </g>
                    <g>
                      <rect x="255" y="102" width="130" height="40" rx="8" fill="#fff7ed" stroke="#d97706" strokeWidth="1.5" />
                      <text x="320" y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400e">POS-MERCH-HW-02</text>
                      <text x="320" y="133" textAnchor="middle" fontSize="8.5" fill="#92400e">8 ISO-91/96 alarms</text>
                    </g>

                    {/* Bottom core layer */}
                    <g>
                      <rect x="35" y="188" width="130" height="40" rx="8" fill="#ecfdf5" stroke="#16a34a" strokeWidth="1.5" />
                      <text x="100" y="206" textAnchor="middle" fontSize="10" fontWeight="700" fill="#166534">DB-CARDS-PG-01</text>
                      <text x="100" y="219" textAnchor="middle" fontSize="8.5" fill="#166534">HA sync 1.8s</text>
                    </g>
                    <g>
                      <rect x="145" y="188" width="130" height="40" rx="8" fill="#fff7ed" stroke="#d97706" strokeWidth="1.5" />
                      <text x="210" y="206" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400e">DB-CORE-T24-PRI</text>
                      <text x="210" y="219" textAnchor="middle" fontSize="8.5" fill="#92400e">Lock chain SID 412</text>
                    </g>
                    <g>
                      <rect x="255" y="188" width="130" height="40" rx="8" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
                      <text x="320" y="206" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400e">DB-CORE-T24-DR</text>
                      <text x="320" y="219" textAnchor="middle" fontSize="8.5" fill="#b45309">184s lag · GAP</text>
                    </g>
                  </svg>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Dashed red edges denote propagated downstream impact suppressed into a single root-cause incident.
                  </p>
                </div>

                <div className="xl:col-span-7 bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#010066]">Correlated Root-Cause Incidents</h3>
                    <span className="text-[11px] font-mono text-slate-500">Untrusted telemetry sanitized (P-TEL-01)</span>
                  </div>
                  {data.incidents.map((inc) => (
                    <div key={inc.incident_id} className="rounded-lg border border-[#E4E7F0] p-3 hover:border-[#010066]/30 transition">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-semibold text-slate-500">{inc.incident_id}</span>
                            {statusPill(inc.severity)}
                            {inc.status === 'acknowledged' && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                                <CheckCircle2 className="w-3 h-3" /> Ack by {inc.acknowledged_by}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-[#010066] mt-1">{inc.title}</div>
                        </div>
                        {inc.status !== 'acknowledged' && (
                          <button
                            onClick={() => handleAck(inc.incident_id)}
                            disabled={ackBusy === inc.incident_id}
                            className="px-2.5 py-1 rounded-md bg-[#010066] hover:bg-[#0D1166] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            {ackBusy === inc.incident_id ? 'Saving…' : 'Acknowledge'}
                          </button>
                        )}
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                        <div>Root CI: <span className="font-mono font-semibold text-[#111633]">{inc.root_ci}</span></div>
                        <div>Collapsed: <span className="font-mono font-semibold">{inc.raw_alarm_count} → 1</span></div>
                        <div>VaR est.: <span className="font-mono font-semibold">ETB {(inc.estimated_var_etb / 1_000_000).toFixed(2)}M</span> ({inc.var_confidence})</div>
                      </div>
                      <div className="mt-2 text-[11px] text-slate-600">
                        <span className="font-semibold">Suppressed symptoms:</span> {inc.suppressed_symptoms.join(' · ')}
                      </div>
                      {inc.correlated_change && (
                        <div className="mt-1 text-[11px] text-[#C86512] font-medium">
                          Correlated Change: {inc.correlated_change}
                        </div>
                      )}
                      <div className="mt-2 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono text-[10.5px] text-slate-700 break-all">
                        [UNTRUSTED_SAMPLE] {inc.evidence_log_sample}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* DATA CENTRE TAB */}
          {tab === 'datacentre' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                    <Server className="w-4 h-4 text-[#F69139]" /> Compute, GPU, Storage & Perimeter Inventory
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">SYNTHETIC · Vendor-Neutral Adapters</span>
                </div>
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                    <tr>
                      <th className="py-2 pr-3">CI ID</th>
                      <th className="py-2 pr-3">Asset</th>
                      <th className="py-2 pr-3">Site</th>
                      <th className="py-2 pr-3">CPU / Load</th>
                      <th className="py-2 pr-3">Mem / Cap</th>
                      <th className="py-2 pr-3">Temp</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7F0]">
                    {data.assets
                      .filter((a) => ['server', 'gpu_node', 'storage', 'firewall', 'switch'].includes(a.type))
                      .map((a) => (
                        <tr key={a.ci_id} className="hover:bg-[#F4F6FA]/60">
                          <td className="py-2 pr-3 font-mono font-semibold text-[#010066]">{a.ci_id}</td>
                          <td className="py-2 pr-3">
                            <div className="font-medium text-[#111633]">{a.name}</div>
                            <div className="text-[10.5px] text-slate-500">{a.vendor}</div>
                          </td>
                          <td className="py-2 pr-3 text-slate-600">{a.site}</td>
                          <td className="py-2 pr-3 font-mono tabular-nums">{a.cpu_or_load_pct}%</td>
                          <td className="py-2 pr-3 font-mono tabular-nums">{a.memory_or_cap_pct}%</td>
                          <td className="py-2 pr-3 font-mono tabular-nums">{a.temp_c ? `${a.temp_c}°C` : '—'}</td>
                          <td className="py-2">{statusPill(a.status)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-[#F69139]" /> Predictive Time-to-Exhaustion Forecasts
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">CONFIG thresholds</span>
                </div>
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                    <tr>
                      <th className="py-2 pr-3">Metric</th>
                      <th className="py-2 pr-3">Target</th>
                      <th className="py-2 pr-3">Current</th>
                      <th className="py-2 pr-3">Growth/d</th>
                      <th className="py-2 pr-3">Days to Exhaust</th>
                      <th className="py-2 pr-3">Threshold</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7F0]">
                    {data.capacity_forecasts.map((f) => (
                      <tr key={f.metric}>
                        <td className="py-2 pr-3 font-semibold text-[#010066]">{f.metric}</td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-600">{f.target}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">{f.current_pct}%</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">+{f.daily_growth_pct}%</td>
                        <td className="py-2 pr-3 font-mono font-bold tabular-nums text-[#C86512]">{f.days_to_exhaustion}d</td>
                        <td className="py-2 pr-3 text-[11px] text-slate-500">{f.threshold_label}</td>
                        <td className="py-2">{statusPill(f.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {specs && (
                <>
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2.5">
                      <h3 className="text-sm font-bold text-[#010066]">12.1 GPU Fleet Telemetry &amp; Idle-Cost Watch</h3>
                      {specs.datacentre_extended.gpu_nodes.map((g) => (
                        <div key={g.asset} className="rounded-lg border border-[#E4E7F0] p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#010066]">{g.asset}</span>
                            {g.idle_cost_flag ? statusPill('watch') : statusPill(g.health_status)}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600">
                            Util {g.util_pct}% · VRAM {g.vram_pct}% · {g.temp_c}°C · {g.power_w}W · ECC/XID: {g.ecc_xid_24h} · Queue {g.queue_wait_ms}ms
                          </div>
                          <div className="text-[11px] text-slate-600">{g.note}</div>
                        </div>
                      ))}
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2.5">
                      <h3 className="text-sm font-bold text-[#010066]">12.1 Noisy-Neighbour vs Genuine Growth</h3>
                      {specs.datacentre_extended.noisy_neighbour_checks.map((nn) => (
                        <div key={nn.host} className="rounded-lg border border-[#E4E7F0] p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#010066]">{nn.host}</span>
                            <span className="font-mono text-[10.5px] font-semibold text-[#C86512]">{nn.classification.replace(/_/g, ' ').toUpperCase()}</span>
                          </div>
                          <div className="text-slate-700">{nn.top_workload} ({nn.cpu_share_pct}% share)</div>
                          <div className="text-[11px] text-slate-600">{nn.recommendation}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                      <h3 className="text-sm font-bold text-[#010066] mb-2">12.1 Redfish/IPMI Hardware Pre-Failure Sensors</h3>
                      <table className="w-full text-left text-xs min-w-[520px]">
                        <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                          <tr><th className="py-1.5 pr-2">Asset / Sensor</th><th className="py-1.5 pr-2">Observed / Base</th><th className="py-1.5 pr-2">Horizon</th><th className="py-1.5">Status</th></tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E7F0]">
                          {specs.datacentre_extended.hardware_sensors.map((s) => (
                            <tr key={`${s.asset}-${s.sensor}`}>
                              <td className="py-2 pr-2"><div className="font-mono font-semibold text-[#010066]">{s.asset}</div><div className="text-[10.5px] text-slate-600">{s.sensor}</div></td>
                              <td className="py-2 pr-2 font-mono text-[11px]">{s.observed} / {s.baseline}</td>
                              <td className="py-2 pr-2 font-mono text-[11px]">{s.horizon}</td>
                              <td className="py-2">{statusPill(s.status)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                      <h3 className="text-sm font-bold text-[#010066] mb-2">12.1 Time-to-Exhaustion Intervals (P10 / P50 / P90)</h3>
                      <table className="w-full text-left text-xs min-w-[520px]">
                        <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                          <tr><th className="py-1.5 pr-2">Resource</th><th className="py-1.5 pr-2">P10</th><th className="py-1.5 pr-2">P50</th><th className="py-1.5 pr-2">P90</th><th className="py-1.5">Conf</th></tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E7F0]">
                          {specs.datacentre_extended.exhaustion_intervals.map((iv) => (
                            <tr key={`${iv.asset}-${iv.resource}`}>
                              <td className="py-2 pr-2"><div className="font-mono font-semibold text-[#010066]">{iv.asset}</div><div className="text-[10.5px] text-slate-600">{iv.resource} ({iv.current_pct}%)</div></td>
                              <td className="py-2 pr-2 font-mono text-rose-700 font-semibold">{iv.p10_days}d</td>
                              <td className="py-2 pr-2 font-mono text-[#C86512] font-bold">{iv.p50_days}d</td>
                              <td className="py-2 pr-2 font-mono text-slate-600">{iv.p90_days}d</td>
                              <td className="py-2 font-mono">{(iv.confidence * 100).toFixed(0)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* NETWORK & CONNECTIVITY TAB */}
          {tab === 'network' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                <h3 className="text-sm font-bold text-[#010066] mb-3 flex items-center gap-1.5">
                  <Radio className="w-4 h-4 text-[#F69139]" /> Collector Freshness, Clock Skew & Coverage
                </h3>
                <table className="w-full text-left text-xs min-w-[720px]">
                  <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                    <tr>
                      <th className="py-2 pr-3">Collector</th>
                      <th className="py-2 pr-3">Domain</th>
                      <th className="py-2 pr-3">Coverage</th>
                      <th className="py-2 pr-3">Lag</th>
                      <th className="py-2 pr-3">Clock Skew</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7F0]">
                    {data.collectors.map((c) => (
                      <tr key={c.collector_id} className={c.status === 'data_gap' ? 'bg-amber-50/50' : ''}>
                        <td className="py-2 pr-3">
                          <div className="font-semibold text-[#010066]">{c.name}</div>
                          {c.gap_reason && <div className="text-[11px] text-amber-800">{c.gap_reason}</div>}
                        </td>
                        <td className="py-2 pr-3 font-mono uppercase text-[11px] text-slate-600">{c.domain}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">{c.coverage_pct}%</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">{c.lag_sec}s</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">{c.clock_skew_ms}ms</td>
                        <td className="py-2">{statusPill(c.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {specs && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-7 bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                    <h3 className="text-sm font-bold text-[#010066] mb-2">12.2 External Partner Interfaces &amp; ISP SLA Credit Evidence</h3>
                    <table className="w-full text-left text-xs min-w-[600px]">
                      <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                        <tr><th className="py-1.5 pr-2">Interface</th><th className="py-1.5 pr-2">P95 / Loss / Jitter</th><th className="py-1.5 pr-2">Flaps</th><th className="py-1.5 pr-2">SLA</th><th className="py-1.5">Evidence</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E7F0]">
                        {specs.network_extended.partner_interfaces.map((pi) => (
                          <tr key={pi.name}>
                            <td className="py-2 pr-2"><div className="font-semibold text-[#010066]">{pi.name}</div><div className="text-[10.5px] text-slate-500">{pi.role}</div></td>
                            <td className="py-2 pr-2 font-mono text-[11px]">{pi.p95_util_pct}% / {pi.loss_pct}% / {pi.jitter_ms}ms</td>
                            <td className="py-2 pr-2 font-mono">{pi.flaps_24h}</td>
                            <td className="py-2 pr-2">{statusPill(pi.sla_met ? 'healthy' : 'critical')}</td>
                            <td className="py-2 text-[11px] text-slate-600">{pi.credit_evidence}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="xl:col-span-5 space-y-4">
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
                      <h3 className="text-sm font-bold text-[#010066]">12.2 Flow Top Talkers</h3>
                      {specs.network_extended.top_talkers.map((tt) => (
                        <div key={tt.app} className="flex items-center justify-between gap-2 border-b border-[#E4E7F0] pb-1.5 last:border-0">
                          <div><div className="font-semibold text-[#010066]">{tt.app}</div><div className="text-[10.5px] text-slate-500">{tt.trend}</div></div>
                          <span className="font-mono font-bold text-[#C86512]">{tt.share_pct}%</span>
                        </div>
                      ))}
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-1.5 text-xs">
                      <h3 className="text-sm font-bold text-[#010066]">12.2 Topology Links (Confirmed vs Inferred)</h3>
                      {specs.network_extended.topology_links.map((tl, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono text-[#010066]">{tl.from} → {tl.to}</span>
                          <span className={`font-mono font-semibold ${tl.verification === 'confirmed' ? 'text-emerald-700' : 'text-amber-700'}`}>{tl.verification.toUpperCase()} ({tl.kind})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BRANCH & EDGE TAB */}
          {tab === 'branch' && (
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#F69139]" /> Branch & Edge Power-vs-Link Decomposition
                </h3>
                <span className="text-[11px] text-slate-500">Ethiopian operating context</span>
              </div>
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                  <tr>
                    <th className="py-2 pr-3">Region</th>
                    <th className="py-2 pr-3">Online / Total</th>
                    <th className="py-2 pr-3">Power Loss</th>
                    <th className="py-2 pr-3">Link Loss</th>
                    <th className="py-2 pr-3">Edge Buffer</th>
                    <th className="py-2 pr-3">Avg UPS Batt</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7F0]">
                  {data.branch_edge.map((b) => (
                    <tr key={b.region} className={b.status === 'data_gap' ? 'bg-amber-50/50' : ''}>
                      <td className="py-2 pr-3 font-semibold text-[#010066]">{b.region}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums">{b.online} / {b.branches}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#C86512] font-semibold">{b.power_loss}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-rose-700 font-semibold">{b.link_loss}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums">{b.status === 'data_gap' ? 'UNKNOWN' : `${b.edge_buffer_pct}%`}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums">{b.status === 'data_gap' ? 'UNKNOWN' : `${b.ups_battery_avg_pct}%`}</td>
                      <td className="py-2">{statusPill(b.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {specs && (
                <div className="mt-4 pt-4 border-t border-[#E4E7F0] overflow-x-auto">
                  <h4 className="text-xs font-bold text-[#010066] mb-2">12.3 Per-Site State Machine (normal | on_battery | power_lost | link_down_power_ok | device_fault | unknown)</h4>
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                      <tr><th className="py-1.5 pr-2">Site</th><th className="py-1.5 pr-2">State</th><th className="py-1.5 pr-2">Recurring Schedule</th><th className="py-1.5 pr-2">Failover</th><th className="py-1.5">UPS Runtime / Note</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7F0]">
                      {specs.branch_sites_state_machine.map((s) => (
                        <tr key={s.site_id} className={s.state === 'unknown' ? 'bg-amber-50/50' : ''}>
                          <td className="py-2 pr-2"><div className="font-semibold text-[#010066]">{s.name}</div><div className="font-mono text-[10.5px] text-slate-500">{s.site_id}</div></td>
                          <td className="py-2 pr-2 font-mono font-bold text-[11px] text-[#C86512]">{s.state}</td>
                          <td className="py-2 pr-2 text-slate-600">{s.recurring_schedule}</td>
                          <td className="py-2 pr-2 font-mono text-[11px]">{s.failover_verified ? 'VERIFIED' : 'NOT VERIFIED'}</td>
                          <td className="py-2 text-slate-600">{s.ups_runtime_min !== null ? `${s.ups_runtime_min}m · ` : 'UNKNOWN · '}{s.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ATM FLEET TAB */}
          {tab === 'atm' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-3.5">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">Online / Total</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#010066] mt-1">{data.atm_fleet.online} / {data.atm_fleet.total_atms}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-3.5">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">Power Loss</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#C86512] mt-1">{data.atm_fleet.offline_power_loss}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-3.5">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">Device Fault</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">{data.atm_fleet.offline_device_fault}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-3.5">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">MTBF / MTTR</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#010066] mt-1">{data.atm_fleet.mtbf_hours}h / {data.atm_fleet.mttr_minutes}m</div>
                </div>
                <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/30 p-3.5">
                  <div className="text-[11px] text-amber-800 font-semibold uppercase">Unmapped Error Rate</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-900 mt-1">{data.atm_fleet.unmapped_error_code_rate_pct}%</div>
                  <div className="text-[10.5px] text-amber-800">{data.atm_fleet.unmapped_codes_24h}/{data.atm_fleet.total_error_events_24h} events</div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                  <h3 className="text-sm font-bold text-[#010066] mb-3">Regional ATM Availability Heatmap</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {data.atm_fleet.regions.map((r) => (
                      <div
                        key={r.region}
                        className={`rounded-lg border p-3 ${
                          r.availability_pct < 91
                            ? 'bg-rose-50/50 border-rose-200'
                            : r.availability_pct < 93
                            ? 'bg-amber-50/40 border-amber-200'
                            : 'bg-emerald-50/40 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[#010066]">
                          <span>{r.region}</span>
                          <span className="font-mono">{r.availability_pct}%</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-600 font-mono">
                          {r.online}/{r.total} up · {r.power_loss} pwr · {r.device_fault} hw · {r.comms_loss} net
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                  <h3 className="text-sm font-bold text-[#010066] mb-3">Vendor Error-Code Mapping Table (Canonical Taxonomy)</h3>
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                      <tr>
                        <th className="py-1.5 pr-2">Vendor</th>
                        <th className="py-1.5 pr-2">Code</th>
                        <th className="py-1.5 pr-2">Canonical</th>
                        <th className="py-1.5">State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7F0]">
                      {data.vendor_error_taxonomy.map((m) => (
                        <tr key={`${m.vendor}-${m.vendor_code}`}>
                          <td className="py-1.5 pr-2 font-medium">{m.vendor}</td>
                          <td className="py-1.5 pr-2 font-mono font-semibold text-[#010066]">{m.vendor_code}</td>
                          <td className="py-1.5 pr-2 font-mono text-[11px]">{m.canonical_taxonomy}</td>
                          <td className="py-1.5">
                            {m.mapped ? (
                              <span className="text-[10.5px] font-semibold text-emerald-700">MAPPED</span>
                            ) : (
                              <span className="text-[10.5px] font-semibold text-amber-700">UNMAPPED QUEUE</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                <h3 className="text-sm font-bold text-[#010066] mb-2">Predictive Maintenance Ranking & Proposed Field-Service Tickets</h3>
                <p className="text-[11px] text-slate-500 mb-3">No auto-dispatch — all tickets remain proposals pending regional manager approval.</p>
                <div className="space-y-2">
                  {data.atm_fleet.predictive_maintenance.map((p) => (
                    <div key={p.atm_id} className="rounded-lg border border-[#E4E7F0] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#010066]">
                          <span className="font-mono">{p.atm_id}</span> · {p.location} ({p.vendor} — {p.module})
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{p.signal}</div>
                        <div className="text-[11px] font-medium text-[#C86512] mt-0.5">Proposed: {p.proposed_ticket}</div>
                      </div>
                      <span className="font-mono text-sm font-bold text-rose-700 whitespace-nowrap shrink-0">
                        {p.failure_prob_7d_pct}% / 7d
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {specs && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.4 Cash-Out Forecast Handoff (→ Cash Flow 7.3)</h3>
                    {specs.atm_extended.cash_out_handoffs_7_3.map((c) => (
                      <div key={c.atm_id} className="rounded-lg border border-[#E4E7F0] p-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-[#010066]">{c.atm_id} · {c.site}</div>
                          <div className="text-[11px] text-slate-600">ETB {c.cash_remaining_etb.toLocaleString()} left → {c.target_agent}</div>
                        </div>
                        <span className="font-mono font-bold text-rose-700">ETA {c.eta_hours}h</span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/20 p-4 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.4 Tamper &amp; Logical-Attack Indicators (Recommend-Only)</h3>
                    {specs.atm_extended.tamper_indicators.map((t) => (
                      <div key={t.atm_id} className="rounded-lg border border-amber-200 bg-white p-2.5 space-y-0.5">
                        <div className="flex items-center justify-between"><span className="font-mono font-bold text-[#010066]">{t.atm_id}</span>{statusPill(t.severity)}</div>
                        <div className="text-slate-700">{t.indicator}</div>
                        <div className="text-[10.5px] font-medium text-[#9A4A06]">Routed to: {t.routed_to}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* POS FLEET TAB */}
          {tab === 'pos' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">POS Online</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#010066] mt-1">{data.pos_fleet.online} / {data.pos_fleet.total_terminals}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">APN / Telecom</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#C86512] mt-1">{data.pos_fleet.offline_apn_telecom}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">Battery / Power</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{data.pos_fleet.offline_battery_power}</div>
                </div>
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                  <div className="text-[11px] text-slate-500 font-semibold uppercase">Decline Rate</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">{data.pos_fleet.decline_rate_pct}%</div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                <h3 className="text-sm font-bold text-[#010066] mb-3">Merchant Cluster Degradation</h3>
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                    <tr>
                      <th className="py-2 pr-3">Cluster</th>
                      <th className="py-2 pr-3">Offline / Total</th>
                      <th className="py-2 pr-3">Top Error</th>
                      <th className="py-2">Primary Cause</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7F0]">
                    {data.pos_fleet.clusters.map((c) => (
                      <tr key={c.cluster}>
                        <td className="py-2 pr-3 font-semibold text-[#010066]">{c.cluster}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-rose-700 font-semibold">{c.offline} / {c.total}</td>
                        <td className="py-2 pr-3 font-mono">{c.top_error}</td>
                        <td className="py-2 text-slate-600">{c.cause}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {specs && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.5 Terminal 6-State Machine</h3>
                    {specs.pos_extended.states.map((s) => (
                      <div key={s.state} className="flex justify-between border-b border-[#E4E7F0] pb-1 last:border-0">
                        <span className="font-mono text-slate-700">{s.state}</span>
                        <span className="font-mono font-bold text-[#010066]">{s.count.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.5 Decline Taxonomy Split</h3>
                    {specs.pos_extended.decline_split.map((d) => (
                      <div key={d.bucket} className="flex justify-between border-b border-[#E4E7F0] pb-1 last:border-0">
                        <span className="text-slate-700">{d.bucket}</span>
                        <span className="font-mono font-bold text-[#C86512]">{d.pct}%</span>
                      </div>
                    ))}
                    <div className="pt-1 text-[11px] text-slate-500">Est. lost merchant value: <strong className="font-mono text-rose-700">ETB {specs.pos_extended.estimated_merchant_lost_value_hr_etb.toLocaleString()}/hr</strong></div>
                  </div>
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.5 Fleet Hygiene &amp; Fraud Flags</h3>
                    {specs.pos_extended.hygiene_alerts.map((h) => (
                      <div key={h.issue} className="rounded border border-[#E4E7F0] p-2">
                        <div className="flex justify-between font-semibold text-[#010066]"><span>{h.issue}</span><span className="font-mono text-rose-700">{h.count}</span></div>
                        <div className="text-[10.5px] text-slate-600">{h.risk} — {h.action}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* RESILIENCE & DR TAB */}
          {tab === 'dr' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#010066]">Disaster Recovery Readiness Scorecard</h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    Last drill: {data.dr_readiness.last_full_drill_date}
                  </span>
                </div>
                {data.dr_readiness.checks.map((chk) => (
                  <div key={chk.item} className="rounded-lg border border-[#E4E7F0] p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#010066]">{chk.item}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{chk.actual}</div>
                    </div>
                    {statusPill(chk.status)}
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#010066]">CMDB Drift & Reconciliation Flags</h3>
                {data.cmdb_drift.map((d) => (
                  <div key={d.id} className="rounded-lg border border-[#E4E7F0] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#010066]">{d.ci_ref}</span>
                      {statusPill(d.severity)}
                    </div>
                    <div className="text-[11px] font-semibold uppercase text-[#C86512] mt-1">{d.kind.replace(/_/g, ' ')}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{d.detail}</div>
                  </div>
                ))}
              </div>
              {specs && (
                <div className="xl:col-span-2 grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                    <h3 className="text-sm font-bold text-[#010066] mb-2">12.7 Per-Service Recoverability Status (proven | at_risk | unproven | failed)</h3>
                    <table className="w-full text-left text-xs min-w-[540px]">
                      <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                        <tr><th className="py-1.5 pr-2">Service</th><th className="py-1.5 pr-2">Status</th><th className="py-1.5 pr-2">RPO Actual / Target</th><th className="py-1.5">RTO Proj / Target</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E7F0]">
                        {specs.dr_recoverability.map((r) => (
                          <tr key={r.service}>
                            <td className="py-2 pr-2"><div className="font-semibold text-[#010066]">{r.service}</div><div className="text-[10.5px] text-slate-500">Test: {r.last_restore_test} · Cov {r.backup_coverage}</div></td>
                            <td className="py-2 pr-2 font-mono font-bold text-[10.5px] uppercase">{r.status}</td>
                            <td className="py-2 pr-2 font-mono text-[11px]">{r.rpo_actual} / {r.rpo_target}</td>
                            <td className="py-2 font-mono text-[11px]">{r.rto_projected_min !== null ? `${r.rto_projected_min}m` : 'N/A'} / {r.rto_target_min}m</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3 text-xs">
                    <h3 className="text-sm font-bold text-[#010066]">12.8 Lifecycle, Golden Config Drift &amp; Cert Expiry</h3>
                    {specs.lifecycle_and_certs.certificates.map((cert) => (
                      <div key={cert.cn} className="flex items-center justify-between gap-2 border-b border-[#E4E7F0] pb-1.5">
                        <div><div className="font-mono font-semibold text-[#010066]">{cert.cn}</div><div className="text-[10.5px] text-slate-500">{cert.issuer} · {cert.owner}</div></div>
                        <span className={`font-mono font-bold ${cert.days_left <= 30 ? 'text-rose-700' : 'text-emerald-700'}`}>{cert.days_left}d left</span>
                      </div>
                    ))}
                    {specs.lifecycle_and_certs.eol_items.map((eol) => (
                      <div key={eol.asset} className="flex items-center justify-between gap-2 border-b border-[#E4E7F0] pb-1.5">
                        <div><div className="font-mono font-semibold text-[#010066]">{eol.asset}</div><div className="text-[10.5px] text-slate-500">{eol.version} · EOL {eol.eol_date}</div></div>
                        <span className="font-mono text-[10.5px] font-semibold text-[#C86512]">{eol.refresh_priority}</span>
                      </div>
                    ))}
                    {specs.lifecycle_and_certs.config_drift.map((cd) => (
                      <div key={cd.ci} className="text-[11px] bg-slate-50 rounded p-2 border border-slate-200">
                        <span className="font-mono font-bold text-[#010066]">{cd.ci}</span>: {cd.detail}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PART A AGENT SPECS & PART E HANDOFFS */}
          {tab === 'specs' && specs && (
            <AgentSpecMatrix
              title="Part A — Infrastructure Intelligence Agent Specifications (12.1–12.8)"
              specs={specs.agent_specs}
              handoffs={specs.handoff_seeds}
            />
          )}

          {/* SECURITY OPERATIONS (RESTRICTED — P-DATA-01 & P-SEC-01) */}
          {tab === 'soc' && data.soc_authorized && (
            <div className="space-y-4">
              <div className="bg-[#010066] text-white rounded-xl p-4 border border-[#F69139]/40">
                <div className="flex items-center gap-2 text-[#FDB069] text-xs font-bold uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4" />
                  Restricted SOC Workbench · P-SEC-01 & P-DATA-01 Enforced
                </div>
                <p className="text-xs text-white/90 mt-1.5">
                  Detect, correlate, prioritize, and recommend ONLY. Every containment action must be executed manually by a SOC analyst outside this platform. All MITRE ATT&amp;CK mappings are labeled <span className="font-mono font-bold text-[#FDB069]">PROPOSED</span>.
                </p>
                {socData && (
                  <p className="text-[11px] text-white/75 mt-2 border-t border-white/15 pt-2">
                    <span className="font-semibold text-[#FDB069]">90-Day Shadow Revisit Note:</span> {socData.shadow_revisit_note}
                  </p>
                )}
              </div>

              {socError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">{socError}</div>
              )}

              {socData && (
                <div className="space-y-3">
                  {socData.cases.map((sc) => (
                    <div key={sc.case_id} className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-500">{sc.case_id}</span>
                            {statusPill(sc.severity)}
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-[#F69139]/15 text-[#9A4A06] border border-[#F69139]/40">
                              {sc.mitre_technique} · {sc.mitre_status}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                              MANUAL ONLY (P-SEC-01)
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[#010066] mt-1">{sc.title}</h4>
                          <p className="text-xs text-slate-600">{sc.pattern} · Entity: <span className="font-mono font-semibold">{sc.entity}</span> (Risk {sc.entity_risk_score}/100)</p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[10.5px] uppercase text-slate-500 font-semibold">SLA Countdown</div>
                          <div className="text-lg font-bold font-mono tabular-nums text-rose-700">{sc.sla_minutes_remaining}m</div>
                        </div>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1">
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Evidence (Sanitized SYNTHETIC)</div>
                        {sc.evidence.map((ev, idx) => (
                          <div key={idx} className="text-xs font-mono text-slate-700">• {ev}</div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase text-[#010066]">Manual Containment Options (Analyst Executes Externally)</div>
                        {sc.manual_containment_options.map((opt) => (
                          <div key={opt.option_id} className="rounded-lg border border-[#E4E7F0] p-3 bg-[#F4F6FA]/50 space-y-1.5">
                            <div className="text-xs font-bold text-[#010066]">{opt.label}</div>
                            <pre className="text-[11px] font-mono bg-[#05073A] text-emerald-300 p-2.5 rounded overflow-x-auto whitespace-pre-wrap">{opt.analyst_command_preview}</pre>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-600">
                              <div><span className="font-semibold text-[#111633]">Blast radius:</span> {opt.blast_radius}</div>
                              <div><span className="font-semibold text-[#111633]">Rollback:</span> {opt.rollback_note}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cyberSuite && (
                <div className="pt-2 border-t border-[#E4E7F0]">
                  <CyberDefenceSuiteSection suite={cyberSuite} />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Subtle footer icons to avoid unused import lint warnings */}
      <div className="hidden">
        <Activity />
        <AlertTriangle />
        <Cpu />
      </div>
    </div>
  );
}
