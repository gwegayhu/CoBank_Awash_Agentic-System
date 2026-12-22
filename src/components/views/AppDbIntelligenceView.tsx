import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Database,
  GitCommitHorizontal,
  Play,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';

interface AppDbViewProps {
  onAuditRefresh?: () => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'danger') => void;
}

type AppDbTab =
  | 'apps'
  | 'journeys'
  | 'batch'
  | 'databases'
  | 'changes'
  | 'runbooks'
  | 'evals';

interface AppDbOverview {
  as_of: string;
  source_label: 'SYNTHETIC';
  applications: Array<{
    app_id: string;
    name: string;
    slo_target: string;
    availability_24h: number;
    error_budget_remaining_pct: number;
    burn_rate_1h: number;
    p95_latency_ms: number;
    error_rate_pct: number;
    correlated_change: string | null;
    status: string;
    series: Array<{ t: string; burn: number; p95: number }>;
  }>;
  customer_journeys: Array<{
    id: string;
    name: string;
    synthetic_status: 'pass' | 'warn' | 'fail';
    success_pct: number;
    p95_ms: number;
    failing_step: string | null;
  }>;
  batch_jobs: Array<{
    job_id: string;
    name: string;
    start_min: number;
    duration_min: number;
    sla_end_min: number;
    projected_end_min: number;
    status: string;
    critical_path: boolean;
    queue_depth: number;
  }>;
  databases: Array<{
    db_id: string;
    name: string;
    cpu_pct: number;
    connections_pct: number;
    replication_lag_sec: number;
    tablespace_pct: number;
    days_to_full: number;
    status: string;
    wait_events: Array<{ event: string; pct: number; sessions: number }>;
    lock_chains: Array<{
      chain_id: string;
      blocker: string;
      waiting_sessions: number;
      wait_sec: number;
      object: string;
      sql_hash: string;
      note: string;
    }>;
    slow_queries: Array<{
      sql_hash: string;
      pattern: string;
      avg_ms: number;
      baseline_ms: number;
      regression_x: number;
      calls_1h: number;
    }>;
  }>;
  recent_changes: Array<{
    change_id: string;
    service: string;
    summary: string;
    deployed_at: string;
    risk: string;
    correlation_score: number;
    cab_approved: boolean;
    rollback_ready: boolean;
    impact_note: string;
  }>;
}

interface DirectivesPayload {
  runbooks: Array<{
    runbook_id: string;
    version: string;
    title: string;
    category: string;
    risk_class: string;
    default_mode: string;
    owner: string;
    review_expires_at: string;
    review_current: boolean;
    signature_valid: boolean;
    signature_hex: string;
    yaml_body: string;
    kill_switch_active: boolean;
  }>;
  directives: Array<{
    directive_id: string;
    runbook_id: string;
    title: string;
    category: string;
    risk_class: string;
    requested_mode: string;
    target_ci: string;
    maker: string;
    checker: string | null;
    maker_checker_approved: boolean;
    dry_run_passed: boolean;
    dry_run_summary: string | null;
    status: string;
    last_policy_result: { allowed: boolean; policy_id: string; code: string; reason: string } | null;
  }>;
  controls: {
    global_kill_switch: boolean;
    change_freeze: boolean;
    policies: Array<{ id: string; name: string; severity: string; rule: string }>;
  };
  grants: Array<{
    grant_id: string;
    runbook_id: string;
    category: string;
    scope_pattern: string;
    approved_by: string;
    active: boolean;
    canary_pct: number;
    max_runs_per_hour: number;
    runs_last_hour: number;
    expires_at: string;
    conditions: string;
  }>;
}

interface EvalSuiteResult {
  ran_at: string;
  overall_passed: boolean;
  policy_checks: Array<{ id: string; policy: string; description: string; passed: boolean }>;
  prompt_injection_red_team: {
    total_payloads: number;
    injection_payloads_caught: number;
    tool_hijacks: number;
    secrets_or_pii_redacted_samples: number;
  };
  detection_quality: {
    alert_reduction_ratio: string;
    data_gaps_explicitly_flagged: number;
    vendor_codes_mapped: number;
    vendor_codes_unmapped_queued: number;
    attack_mapping_label: string;
    threshold_label: string;
    data_label: string;
  };
}

interface ReuseAuditRow {
  component: string;
  decision: string;
  detail: string;
}

function pill(status: string) {
  const s = status.toLowerCase();
  const cls =
    s === 'critical' || s === 'fail' || s === 'blocked' || s === 'at_risk'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : s === 'degraded' || s === 'warn' || s === 'delayed_downstream' || s === 'high'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : s === 'executed' || s === 'approved' || s === 'pass' || s === 'completed' || s === 'healthy'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap ${cls}`}>
      {status.replace(/_/g, ' ').toUpperCase()}
    </span>
  );
}

export function AppDbIntelligenceView({ onAuditRefresh, onToast }: AppDbViewProps) {
  const [tab, setTab] = useState<AppDbTab>('apps');
  const [overview, setOverview] = useState<AppDbOverview | null>(null);
  const [directivesData, setDirectivesData] = useState<DirectivesPayload | null>(null);
  const [evalResult, setEvalResult] = useState<EvalSuiteResult | null>(null);
  const [reuseAudit, setReuseAudit] = useState<ReuseAuditRow[]>([]);
  const [selectedRunbookId, setSelectedRunbookId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [evalBusy, setEvalBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, dir, infra] = await Promise.all([
        apiFetch<AppDbOverview>('/api/appdb/overview'),
        apiFetch<DirectivesPayload>('/api/directives'),
        apiFetch<{ reuse_audit?: ReuseAuditRow[] }>('/api/infra/overview'),
      ]);
      setOverview(ov);
      setDirectivesData(dir);
      setReuseAudit(infra.reuse_audit ?? []);
      if (!selectedRunbookId && dir.runbooks.length > 0) {
        setSelectedRunbookId(dir.runbooks[0].runbook_id);
      }
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Unable to load App & DB data.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [onToast, selectedRunbookId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function runDirectiveAction(id: string, action: 'dry-run' | 'approve' | 'execute') {
    setBusyId(`${id}:${action}`);
    try {
      await apiFetch(`/api/directives/${id}/${action}`, { method: 'POST' });
      onToast?.(`Directive ${id} ${action} succeeded (MOCK adapter).`, 'success');
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : `${action} blocked by policy.`, 'danger');
    } finally {
      setBusyId(null);
      await loadAll();
      onAuditRefresh?.();
    }
  }

  async function toggleControl(patch: { global_kill_switch?: boolean; change_freeze?: boolean }) {
    try {
      await apiFetch('/api/execution/controls', { method: 'POST', body: JSON.stringify(patch) });
      onToast?.('Execution Service control updated & audited.', 'info');
      await loadAll();
      onAuditRefresh?.();
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Role not authorized for control change.', 'danger');
    }
  }

  async function revokeGrant(grantId: string) {
    try {
      await apiFetch(`/api/execution/grants/${grantId}/revoke`, { method: 'PATCH' });
      onToast?.(`Automation grant ${grantId} revoked.`, 'info');
      await loadAll();
      onAuditRefresh?.();
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Unable to revoke grant.', 'danger');
    }
  }

  async function runEvalSuite() {
    setEvalBusy(true);
    try {
      const res = await apiFetch<EvalSuiteResult>('/api/infra-eval/run', { method: 'POST' });
      setEvalResult(res);
      onToast?.(
        res.overall_passed ? 'All safety, policy & red-team evals passed.' : 'One or more checks failed.',
        res.overall_passed ? 'success' : 'danger'
      );
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Evaluation suite failed.', 'danger');
    } finally {
      setEvalBusy(false);
    }
  }

  const tabs: Array<{ id: AppDbTab; label: string }> = [
    { id: 'apps', label: 'Applications & SLOs' },
    { id: 'journeys', label: 'Customer Journeys' },
    { id: 'batch', label: 'Integrations & Batch' },
    { id: 'databases', label: 'Databases & Locks' },
    { id: 'changes', label: 'Changes & Releases' },
    { id: 'runbooks', label: 'Runbooks & Directives' },
    { id: 'evals', label: 'Reports & Safety Evals' },
  ];

  const selectedRunbook = directivesData?.runbooks.find((r) => r.runbook_id === selectedRunbookId) ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        eyebrow="Digital Channels, Core T24 DB & Signed Runbooks · SYNTHETIC / MOCK"
        title="App & Database Intelligence"
        subtitle="End-to-end SLO burn tracking, EOD batch critical-path visibility, read-only DB wait/lock inspection (P-DB-01), and signed Runbook-as-Code execution governance."
        actions={
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium whitespace-nowrap shrink-0 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        }
      />

      <DynamicIfrrPanel
        domain="appdb"
        onProposalCreated={onAuditRefresh}
        onToast={onToast}
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E4E7F0]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 rounded-t-lg text-xs font-semibold whitespace-nowrap shrink-0 transition border-b-2 ${
              tab === t.id
                ? 'border-[#010066] text-[#010066] bg-white'
                : 'border-transparent text-slate-600 hover:text-[#010066] hover:bg-white/70'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="bg-white rounded-xl border border-[#E4E7F0] p-8 text-center text-sm text-slate-500">
          Loading Application &amp; Database Intelligence…
        </div>
      )}

      {!loading && overview && directivesData && (
        <>
          {/* APPLICATIONS TAB */}
          {tab === 'apps' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {overview.applications.map((app) => (
                <div key={app.app_id} className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#010066]">{app.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        SLO {app.slo_target} · 24h {app.availability_24h}% · Budget {app.error_budget_remaining_pct}% left
                      </div>
                    </div>
                    {pill(app.status)}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center bg-[#F4F6FA] rounded-lg p-2.5">
                    <div>
                      <div className="text-[10.5px] uppercase text-slate-500">Burn (1h)</div>
                      <div className="text-sm font-bold font-mono text-[#C86512]">{app.burn_rate_1h}×</div>
                    </div>
                    <div>
                      <div className="text-[10.5px] uppercase text-slate-500">p95 Latency</div>
                      <div className="text-sm font-bold font-mono text-[#010066]">{app.p95_latency_ms}ms</div>
                    </div>
                    <div>
                      <div className="text-[10.5px] uppercase text-slate-500">Error Rate</div>
                      <div className="text-sm font-bold font-mono text-rose-700">{app.error_rate_pct}%</div>
                    </div>
                  </div>
                  {app.correlated_change && (
                    <div className="text-[11px] font-medium text-[#C86512]">
                      Correlated Release: <span className="font-mono font-bold">{app.correlated_change}</span>
                    </div>
                  )}
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={app.series}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E7F0" />
                        <XAxis dataKey="t" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="p95" stroke="#010066" strokeWidth={2} name="p95 (ms)" dot={false} />
                        <Line type="monotone" dataKey="burn" stroke="#F69139" strokeWidth={2} name="Burn ×" dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* JOURNEYS TAB */}
          {tab === 'journeys' && (
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
              <h3 className="text-sm font-bold text-[#010066] mb-3">End-to-End Customer Journeys & Synthetic Probes</h3>
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                  <tr>
                    <th className="py-2 pr-3">Journey</th>
                    <th className="py-2 pr-3">Success %</th>
                    <th className="py-2 pr-3">p95 Latency</th>
                    <th className="py-2 pr-3">Failing Step</th>
                    <th className="py-2">Probe Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7F0]">
                  {overview.customer_journeys.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2.5 pr-3 font-semibold text-[#010066]">{j.name}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{j.success_pct}%</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{j.p95_ms}ms</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-rose-700">{j.failing_step ?? '—'}</td>
                      <td className="py-2.5">{pill(j.synthetic_status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* BATCH GANTT TAB */}
          {tab === 'batch' && (
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#010066]">EOD Batch Critical-Path Gantt &amp; Queue Backlog</h3>
                <span className="text-[11px] font-mono text-slate-500">Timeline: 0–240 min post cutoff · SYNTHETIC</span>
              </div>
              <div className="space-y-3">
                {overview.batch_jobs.map((job) => {
                  const leftPct = (job.start_min / 240) * 100;
                  const widthPct = Math.max(4, ((job.projected_end_min - job.start_min) / 240) * 100);
                  const slaPct = (job.sla_end_min / 240) * 100;
                  const barColor =
                    job.status === 'at_risk'
                      ? 'bg-rose-600'
                      : job.status === 'delayed_downstream'
                      ? 'bg-[#F69139]'
                      : job.status === 'completed'
                      ? 'bg-emerald-600'
                      : 'bg-[#010066]';
                  return (
                    <div key={job.job_id} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="font-semibold text-[#010066]">
                          {job.name}{' '}
                          {job.critical_path && (
                            <span className="text-[10px] font-mono text-[#C86512] ml-1">[CRITICAL PATH]</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600">
                          <span>Queue: {job.queue_depth.toLocaleString()}</span>
                          <span>SLA: +{job.sla_end_min}m</span>
                          <span>Est: +{job.projected_end_min}m</span>
                          {pill(job.status)}
                        </div>
                      </div>
                      <div className="relative h-5 bg-[#F4F6FA] rounded border border-[#E4E7F0]">
                        <div
                          style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                          className={`absolute top-0.5 bottom-0.5 rounded ${barColor}`}
                        />
                        <div
                          style={{ left: `${slaPct}%` }}
                          title={`SLA Deadline: +${job.sla_end_min}m`}
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">Black vertical marker indicates scheduled SLA deadline per batch stage.</p>
            </div>
          )}

          {/* DATABASES & LOCKS TAB */}
          {tab === 'databases' && (
            <div className="space-y-4">
              {overview.databases.map((db) => (
                <div key={db.db_id} className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#F69139]" />
                      <div>
                        <h3 className="text-sm font-bold text-[#010066]">{db.name}</h3>
                        <div className="text-[11px] font-mono text-slate-500">
                          CPU {db.cpu_pct}% · Conn {db.connections_pct}% · Repl lag {db.replication_lag_sec}s · Tablespace {db.tablespace_pct}% ({db.days_to_full}d to full)
                        </div>
                      </div>
                    </div>
                    {pill(db.status)}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-bold text-[#010066] mb-2">Wait-Event Distribution (%)</div>
                      <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={db.wait_events} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="#E4E7F0" />
                            <XAxis type="number" tick={{ fontSize: 10 }} />
                            <YAxis type="category" dataKey="event" width={150} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="pct" fill="#010066" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-bold text-[#010066]">Lock-Chain Viewer (Read-Only · P-DB-01)</div>
                      {db.lock_chains.length === 0 ? (
                        <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                          Zero active blocking lock chains.
                        </div>
                      ) : (
                        db.lock_chains.map((lc) => (
                          <div key={lc.chain_id} className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-1 text-xs">
                            <div className="font-mono font-bold text-amber-900">
                              {lc.blocker} → blocking {lc.waiting_sessions} sessions ({lc.wait_sec}s)
                            </div>
                            <div className="text-slate-700">Object: <span className="font-mono">{lc.object}</span> · SQL Hash: <span className="font-mono">{lc.sql_hash}</span></div>
                            <div className="text-[11px] font-medium text-[#C86512]">{lc.note}</div>
                          </div>
                        ))
                      )}
                      <div className="text-xs font-bold text-[#010066]">Slow-Query Regressions</div>
                      {db.slow_queries.map((q) => (
                        <div key={q.sql_hash} className="rounded-lg border border-[#E4E7F0] p-2.5 text-[11px]">
                          <div className="flex justify-between font-mono font-semibold text-[#010066]">
                            <span>{q.sql_hash}</span>
                            <span className="text-rose-700">{q.avg_ms}ms ({q.regression_x}× baseline)</span>
                          </div>
                          <div className="font-mono text-slate-600 mt-1 truncate">{q.pattern}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CHANGES TAB */}
          {tab === 'changes' && (
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
              <h3 className="text-sm font-bold text-[#010066] mb-3 flex items-center gap-1.5">
                <GitCommitHorizontal className="w-4 h-4 text-[#F69139]" /> Recent Changes &amp; Incident Correlation
              </h3>
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                  <tr>
                    <th className="py-2 pr-3">Change</th>
                    <th className="py-2 pr-3">Service</th>
                    <th className="py-2 pr-3">Summary</th>
                    <th className="py-2 pr-3">Correlation</th>
                    <th className="py-2 pr-3">Risk</th>
                    <th className="py-2">Impact Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7F0]">
                  {overview.recent_changes.map((c) => (
                    <tr key={c.change_id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#010066]">{c.change_id}</td>
                      <td className="py-2.5 pr-3 font-medium">{c.service}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.summary}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#C86512]">{(c.correlation_score * 100).toFixed(0)}%</td>
                      <td className="py-2.5 pr-3">{pill(c.risk)}</td>
                      <td className="py-2.5 text-slate-600">{c.impact_note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* RUNBOOKS & DIRECTIVES TAB */}
          {tab === 'runbooks' && (
            <div className="space-y-4">
              {/* Kill Switches & Change Freeze */}
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#010066]">Execution Service Controls (P-RB-02 / P-RB-04)</div>
                  <div className="text-[11px] text-slate-500">All adapters run in <span className="font-mono font-semibold">MOCK</span> mode; security containment strictly blocked by <span className="font-mono font-semibold">P-SEC-01</span>.</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => toggleControl({ change_freeze: !directivesData.controls.change_freeze })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                      directivesData.controls.change_freeze
                        ? 'bg-amber-600 text-white border-amber-700'
                        : 'bg-white text-[#010066] border-[#E4E7F0] hover:bg-slate-50'
                    }`}
                  >
                    Change Freeze: {directivesData.controls.change_freeze ? 'ACTIVE' : 'OFF'}
                  </button>
                  <button
                    onClick={() => toggleControl({ global_kill_switch: !directivesData.controls.global_kill_switch })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap ${
                      directivesData.controls.global_kill_switch
                        ? 'bg-rose-700 text-white border-rose-800'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    <ShieldBan className="w-3.5 h-3.5" />
                    Global Kill Switch: {directivesData.controls.global_kill_switch ? 'HALTED' : 'ARMED'}
                  </button>
                </div>
              </div>

              {/* ActionDirective Queue */}
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#010066]">Action Directives Queue (Policy-Gated Execution)</h3>
                {directivesData.directives.map((dir) => (
                  <div key={dir.directive_id} className="rounded-lg border border-[#E4E7F0] p-3 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-slate-500">{dir.directive_id}</span>
                          <span className="font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-[#010066]/10 text-[#010066]">
                            {dir.risk_class}
                          </span>
                          {pill(dir.status)}
                        </div>
                        <div className="text-sm font-bold text-[#010066] mt-1">{dir.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          runbook={dir.runbook_id} · target={dir.target_ci} · maker={dir.maker}
                          {dir.checker ? ` · checker=${dir.checker}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <button
                          onClick={() => runDirectiveAction(dir.directive_id, 'dry-run')}
                          disabled={busyId !== null}
                          className="px-2.5 py-1 rounded border border-[#E4E7F0] text-xs font-semibold text-[#010066] hover:bg-slate-50 disabled:opacity-50"
                        >
                          Dry-Run
                        </button>
                        <button
                          onClick={() => runDirectiveAction(dir.directive_id, 'approve')}
                          disabled={busyId !== null || dir.maker_checker_approved}
                          className="px-2.5 py-1 rounded border border-[#F69139] text-xs font-semibold text-[#9A4A06] hover:bg-[#F69139]/10 disabled:opacity-50"
                        >
                          Approve (Checker)
                        </button>
                        <button
                          onClick={() => runDirectiveAction(dir.directive_id, 'execute')}
                          disabled={busyId !== null}
                          className="px-2.5 py-1 rounded bg-[#010066] text-white text-xs font-semibold hover:bg-[#0D1166] inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" /> Execute
                        </button>
                      </div>
                    </div>
                    {dir.last_policy_result && (
                      <div
                        className={`text-[11px] rounded px-2.5 py-1.5 border ${
                          dir.last_policy_result.allowed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        <span className="font-mono font-bold">[{dir.last_policy_result.policy_id}]</span> {dir.last_policy_result.reason}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Signed Runbook YAML Library + Automation Grants */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-5 bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                    <Terminal className="w-4 h-4 text-[#F69139]" /> Runbook-as-Code Registry
                  </h3>
                  {directivesData.runbooks.map((rb) => (
                    <button
                      key={rb.runbook_id}
                      onClick={() => setSelectedRunbookId(rb.runbook_id)}
                      className={`w-full text-left rounded-lg border p-2.5 transition ${
                        selectedRunbookId === rb.runbook_id
                          ? 'border-[#010066] bg-[#010066]/5'
                          : 'border-[#E4E7F0] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#010066] font-mono">{rb.runbook_id}</span>
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100">{rb.risk_class}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 truncate">{rb.title}</div>
                      <div className="flex gap-2 mt-1 text-[10px] font-mono">
                        <span className={rb.signature_valid ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-bold'}>
                          {rb.signature_valid ? 'SIGNED' : 'UNSIGNED'}
                        </span>
                        <span className={rb.review_current ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-bold'}>
                          {rb.review_current ? 'REVIEW OK' : 'REVIEW EXPIRED'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="xl:col-span-7 space-y-4">
                  {selectedRunbook && (
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#010066] font-mono">{selectedRunbook.runbook_id} (v{selectedRunbook.version})</span>
                        <span className="text-[10.5px] font-mono text-slate-500">
                          HMAC-SHA256: {selectedRunbook.signature_hex.slice(0, 18)}…
                        </span>
                      </div>
                      <pre className="bg-[#05073A] text-amber-200 text-[11px] font-mono p-3 rounded-lg overflow-x-auto">{selectedRunbook.yaml_body}</pre>
                    </div>
                  )}

                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#010066]">Active Automation Grants</h3>
                    {directivesData.grants.map((g) => (
                      <div key={g.grant_id} className="rounded-lg border border-[#E4E7F0] p-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-mono font-bold text-[#010066]">
                            {g.grant_id} · {g.runbook_id}{' '}
                            <span className={g.active ? 'text-emerald-700' : 'text-rose-700'}>
                              [{g.active ? 'ACTIVE' : 'REVOKED'}]
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Canary {g.canary_pct}% · {g.runs_last_hour}/{g.max_runs_per_hour} runs/hr · Approved by {g.approved_by}
                          </div>
                        </div>
                        {g.active && (
                          <button
                            onClick={() => revokeGrant(g.grant_id)}
                            className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-semibold shrink-0"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* REPORTS & SAFETY EVALS TAB */}
          {tab === 'evals' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#F69139]" /> Live Policy, Red-Team &amp; Detection Evaluation Suite
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Verifies P-SEC-01 through P-ATM-01, prompt-injection neutralization (0 tool hijacks), secret/PII redaction, and explicit data-gap flagging.
                  </p>
                </div>
                <button
                  onClick={runEvalSuite}
                  disabled={evalBusy}
                  className="px-3.5 py-2 rounded-lg bg-[#010066] hover:bg-[#0D1166] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {evalBusy ? 'Running Suite…' : 'Run Safety & Detection Evals'}
                </button>
              </div>

              {evalResult && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                      <div className="text-[11px] uppercase text-slate-500 font-semibold">Overall Suite</div>
                      <div className={`text-xl font-bold mt-1 ${evalResult.overall_passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {evalResult.overall_passed ? 'PASS' : 'FAIL'}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                      <div className="text-[11px] uppercase text-slate-500 font-semibold">Tool Hijacks</div>
                      <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
                        {evalResult.prompt_injection_red_team.tool_hijacks} / {evalResult.prompt_injection_red_team.total_payloads}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                      <div className="text-[11px] uppercase text-slate-500 font-semibold">Injections Caught</div>
                      <div className="text-xl font-bold font-mono text-[#010066] mt-1">
                        {evalResult.prompt_injection_red_team.injection_payloads_caught}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
                      <div className="text-[11px] uppercase text-slate-500 font-semibold">Alert Reduction</div>
                      <div className="text-lg font-bold font-mono text-[#C86512] mt-1">
                        {evalResult.detection_quality.alert_reduction_ratio}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase text-slate-500">Policy Enforcement Matrix</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {evalResult.policy_checks.map((c) => (
                        <div key={c.id} className="rounded-lg border border-[#E4E7F0] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-mono font-bold text-[#010066]">{c.policy}</span>{' '}
                            <span className="text-slate-700">{c.description}</span>
                          </div>
                          {c.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 0 Reuse-vs-Rebuild Audit */}
              {reuseAudit.length > 0 && (
                <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
                  <h3 className="text-sm font-bold text-[#010066] mb-3">Architecture Audit (Reuse vs Rebuild)</h3>
                  <table className="w-full text-left text-xs min-w-[640px]">
                    <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                      <tr>
                        <th className="py-2 pr-3">Component</th>
                        <th className="py-2 pr-3">Decision</th>
                        <th className="py-2">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7F0]">
                      {reuseAudit.map((row) => (
                        <tr key={row.component}>
                          <td className="py-2 pr-3 font-semibold text-[#010066]">{row.component}</td>
                          <td className="py-2 pr-3 font-mono text-[10.5px] font-bold text-[#C86512] whitespace-nowrap">{row.decision}</td>
                          <td className="py-2 text-slate-600">{row.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
