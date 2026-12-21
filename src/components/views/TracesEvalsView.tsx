import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  OctagonAlert,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';
import type {
  AuditChainStatus,
  AuditLogEntry,
  AutonomyGrantRecord,
  EvalSuiteResponse,
  ExecutionTraceRecord,
  IfrrResponse,
  SignalRecord,
} from '../../types/banking';

interface Props {
  onAuditUpdate: (auditLogs: AuditLogEntry[]) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type ConsoleTab = 'traces' | 'signals' | 'evals' | 'governance' | 'ifrr';

export function TracesEvalsView({ onAuditUpdate, onToast }: Props) {
  const [tab, setTab] = useState<ConsoleTab>('evals');
  const [traces, setTraces] = useState<ExecutionTraceRecord[]>([]);
  const [selectedTrace, setSelectedTrace] = useState<ExecutionTraceRecord | null>(null);
  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [evalReport, setEvalReport] = useState<EvalSuiteResponse | null>(null);
  const [runningEvals, setRunningEvals] = useState(false);

  const [globalKillSwitch, setGlobalKillSwitch] = useState(false);
  const [grants, setGrants] = useState<AutonomyGrantRecord[]>([]);
  const [auditChain, setAuditChain] = useState<AuditChainStatus | null>(null);
  const [ifrr, setIfrr] = useState<IfrrResponse | null>(null);
  const [loadingGov, setLoadingGov] = useState(false);

  const loadAll = async () => {
    try {
      const [tRes, sRes, gRes, iRes] = await Promise.all([
        apiFetch<{ traces: ExecutionTraceRecord[] }>('/api/framework/traces'),
        apiFetch<{ signals: SignalRecord[] }>('/api/framework/signals'),
        apiFetch<{
          globalKillSwitch: boolean;
          autonomyGrants: AutonomyGrantRecord[];
          auditChain: AuditChainStatus;
        }>('/api/framework/governance'),
        apiFetch<IfrrResponse>('/api/framework/ifrr'),
      ]);
      setTraces(tRes.traces);
      if (tRes.traces.length && !selectedTrace) setSelectedTrace(tRes.traces[0]);
      setSignals(sRes.signals);
      setGlobalKillSwitch(gRes.globalKillSwitch);
      setGrants(gRes.autonomyGrants);
      setAuditChain(gRes.auditChain);
      setIfrr(iRes);
    } catch {
      // silent initial load
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runEvals = async () => {
    setRunningEvals(true);
    try {
      const res = await apiFetch<{ report: EvalSuiteResponse; auditLogs: AuditLogEntry[] }>('/api/evals/run', {
        method: 'POST',
      });
      setEvalReport(res.report);
      onAuditUpdate(res.auditLogs);
      onToast(
        `Acceptance suite: ${res.report.passed_count}/${res.report.total_count} passed`,
        res.report.all_passed ? 'success' : 'danger'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to run acceptance tests', 'danger');
    } finally {
      setRunningEvals(false);
    }
  };

  const toggleGlobalKillSwitch = async () => {
    setLoadingGov(true);
    try {
      const next = !globalKillSwitch;
      const res = await apiFetch<{
        globalKillSwitch: boolean;
        autonomyGrants: AutonomyGrantRecord[];
        auditLogs: AuditLogEntry[];
      }>('/api/framework/kill-switch', {
        method: 'POST',
        body: JSON.stringify({ scope: 'global', halted: next }),
      });
      setGlobalKillSwitch(res.globalKillSwitch);
      setGrants(res.autonomyGrants);
      onAuditUpdate(res.auditLogs);
      onToast(next ? 'GLOBAL KILL SWITCH ENGAGED — agents halted' : 'Global kill switch released', next ? 'danger' : 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Kill-switch toggle failed', 'danger');
    } finally {
      setLoadingGov(false);
    }
  };

  const toggleAgentKill = async (g: AutonomyGrantRecord) => {
    try {
      const res = await apiFetch<{
        autonomyGrants: AutonomyGrantRecord[];
        auditLogs: AuditLogEntry[];
      }>('/api/framework/kill-switch', {
        method: 'POST',
        body: JSON.stringify({ scope: 'agent', agentId: g.agent_id, actionType: g.action_type, halted: !g.kill_switch }),
      });
      setGrants(res.autonomyGrants);
      onAuditUpdate(res.auditLogs);
      onToast(`${g.agent_id} ${!g.kill_switch ? 'halted' : 'resumed'}`, !g.kill_switch ? 'danger' : 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to toggle agent kill switch', 'danger');
    }
  };

  const changeLevel = async (g: AutonomyGrantRecord, level: 'L0' | 'L1' | 'L2' | 'L3') => {
    try {
      const res = await apiFetch<{
        autonomyGrants: AutonomyGrantRecord[];
        auditLogs: AuditLogEntry[];
      }>('/api/framework/autonomy', {
        method: 'PATCH',
        body: JSON.stringify({ agentId: g.agent_id, actionType: g.action_type, level }),
      });
      setGrants(res.autonomyGrants);
      onAuditUpdate(res.auditLogs);
      onToast(`Updated ${g.agent_id}:${g.action_type} to ${level}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Autonomy update failed', 'danger');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        variant="hero"
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>AI Governance &amp; Verification Console</span>
            <span>·</span>
            <span>No L4 Autonomy Permitted</span>
            {auditChain && (
              <>
                <span>·</span>
                <span className={auditChain.valid ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                  Audit Chain {auditChain.valid ? `Valid (${auditChain.checkedCount} hashed)` : 'Broken'}
                </span>
              </>
            )}
          </span>
        }
        title="Execution Traces, Signals, Evals & Kill Switch"
        rightSlot={
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer backdrop-blur-xs transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 w-fit">
        {(
          [
            ['evals', '12 Acceptance Tests', ClipboardCheck],
            ['traces', `Traces (${traces.length})`, Activity],
            ['signals', `Signal Bus (${signals.length})`, Radio],
            ['ifrr', 'IFRR Guardrails (G1–G8)', ShieldCheck],
            ['governance', 'Autonomy & Kill Switch', OctagonAlert],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === id ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600 hover:text-[#010066]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: 8 Acceptance Tests */}
      {tab === 'evals' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <div className="text-sm font-bold text-slate-900">Cross-Agent Acceptance Test Harness (SYNTHETIC_EVAL_SUITE)</div>
              <div className="text-xs text-slate-500">
                Runs live checks against RBAC policy, injection sanitizer, BigInt verifier recomputation, no-write guard, scam SLA, 7-pass recon, determinism, and kill switch.
              </div>
            </div>
            <button
              onClick={runEvals}
              disabled={runningEvals}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              {runningEvals ? 'Running 12 Tests...' : 'Run All 12 Acceptance Tests'}
            </button>
          </div>

          {!evalReport ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              Click <strong>Run All 12 Acceptance Tests</strong> to execute live verification assertions against governance controls and IFRR guardrails.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <div className="font-mono text-slate-600">{evalReport.run_id} · {evalReport.label}</div>
                <div className={`font-bold ${evalReport.all_passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {evalReport.passed_count} / {evalReport.total_count} PASSED
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {evalReport.tests.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono text-slate-500">{t.id} · {t.category} · {t.duration_ms}ms</div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900">{t.name}</div>
                      </div>
                      {t.passed ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                      )}
                    </div>
                    <div className="mt-2 text-xs text-slate-600">{t.detail}</div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                      <span className="font-semibold text-slate-800">{t.metric}</span>
                      <span className="text-slate-500">Threshold: {t.threshold}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Execution Traces */}
      {tab === 'traces' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
              Recent Copilot / Workflow Traces
            </div>
            {traces.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No execution traces yet. Ask a question in the Copilot panel to inspect its full plan, evidence ledger, and 9-check verifier report.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {traces.map((tr) => (
                  <button
                    key={tr.execution_id}
                    onClick={() => setSelectedTrace(tr)}
                    className={`w-full px-4 py-3 text-left transition ${
                      selectedTrace?.execution_id === tr.execution_id ? 'bg-[#FFF4EA]/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-slate-800">{tr.execution_id}</span>
                      <span className={tr.verifier_report.overall_passed ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                        {tr.verifier_report.checks.filter((c) => c.passed).length}/9 verified
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-xs text-slate-700">{tr.prompt}</div>
                    <div className="mt-1 text-[10px] text-slate-500">
                      {tr.workflow_template ?? 'auto'} · {tr.latency_ms}ms · {tr.evidence.length} evd
                      {tr.degraded ? ' · degraded fallback' : ''}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-8">
            {!selectedTrace ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                Select an execution trace to inspect plan policy checks, evidence items, recomputed claims, and verifier results.
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-900">{selectedTrace.execution_id}</span>
                    <span className="text-slate-500">
                      Role: {selectedTrace.user_role} · Model: {selectedTrace.output.model_id} · Hash: {selectedTrace.audit_hash}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">{selectedTrace.prompt}</div>
                  {selectedTrace.handoff_envelope && (
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-600">
                      <span>task_id: <strong className="text-slate-900">{selectedTrace.handoff_envelope.task_id}</strong></span>
                      <span>intent: <strong className="text-[#010066]">{selectedTrace.handoff_envelope.intent}</strong></span>
                      {selectedTrace.handoff_envelope.detected_lang && (
                        <span>lang: <strong className="text-slate-900">{selectedTrace.handoff_envelope.detected_lang}</strong></span>
                      )}
                      <span>dict: <strong className="text-slate-900">{selectedTrace.handoff_envelope.dictionary_version}</strong></span>
                      <span>
                        constraint_echo:{' '}
                        <strong className={selectedTrace.handoff_envelope.constraint_echo_ok !== false ? 'text-emerald-700' : 'text-rose-700'}>
                          {selectedTrace.handoff_envelope.constraint_echo_ok !== false ? 'OK' : 'MISSING'}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Plan Steps */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">Plan & Policy Check</h4>
                  <div className="space-y-1.5 text-xs">
                    {selectedTrace.plan.map((s) => (
                      <div key={s.step_id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                        <div>
                          <span className="font-mono font-bold text-slate-700">{s.step_id}</span>{' '}
                          <span className="text-slate-800">{s.goal}</span>{' '}
                          <span className="font-mono text-[11px] text-slate-500">({s.tool})</span>
                        </div>
                        <span className={s.allowed !== false ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                          {s.allowed !== false ? 'Allowed' : 'Denied'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 9-Check Verifier Report */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    9-Check Verifier Report {selectedTrace.verifier_report.repair_attempted ? '(Repair Attempted)' : ''}
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {selectedTrace.verifier_report.checks.map((c) => (
                      <div key={c.id} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span>#{c.id} {c.name}</span>
                          {c.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">{c.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Evidence Ledger */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    Evidence Ledger ({selectedTrace.evidence.length} items) & Claims ({selectedTrace.output.claims.length})
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    {selectedTrace.evidence.map((e) => (
                      <div key={e.evidence_id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-3 py-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#010066]">{e.evidence_id}</span>
                        <span className="font-mono text-[11px] text-slate-700">{e.source_type} · {e.source_ref}</span>
                        <span className="text-[11px] uppercase text-slate-500">{e.classification}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Signal Bus */}
      {tab === 'signals' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Signal ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Producer</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Dedupe Key</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {signals.map((s) => (
                <tr key={s.signal_id}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-700">{s.signal_id}</td>
                  <td className="px-4 py-3 font-mono font-bold text-[#010066]">{s.type}</td>
                  <td className={`px-4 py-3 font-semibold uppercase ${
                    s.severity === 'critical' || s.severity === 'high' ? 'text-rose-700' : 'text-amber-700'
                  }`}>{s.severity}</td>
                  <td className="px-4 py-3 font-bold tabular-nums text-slate-800">{s.priority_score}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{s.producer}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {Object.entries(s.subject).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{s.dedupe_key}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Autonomy & Kill Switch */}
      {tab === 'governance' && (
        <div className="space-y-4">
          <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${
            globalKillSwitch ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-white'
          }`}>
            <div className="flex items-start gap-3">
              <OctagonAlert className={`mt-0.5 h-5 w-5 ${globalKillSwitch ? 'text-rose-700' : 'text-slate-600'}`} />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Global Emergency Kill Switch: {globalKillSwitch ? 'ENGAGED (All Agents Halted)' : 'Standby (Normal Governance)'}
                </div>
                <div className="text-xs text-slate-600">
                  Checked on every tool invocation inside PolicyEngine. Halts autonomous planning and execution instantly.
                </div>
              </div>
            </div>
            <button
              onClick={toggleGlobalKillSwitch}
              disabled={loadingGov}
              className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-xs font-bold text-white ${
                globalKillSwitch ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {globalKillSwitch ? 'Release Global Kill Switch' : 'Engage Global Kill Switch'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Action Type</th>
                  <th className="px-4 py-3">Autonomy Level (L0–L3)</th>
                  <th className="px-4 py-3">Approver</th>
                  <th className="px-4 py-3">Evidence Note</th>
                  <th className="px-4 py-3 text-right">Agent Kill Switch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grants.map((g) => (
                  <tr key={`${g.agent_id}:${g.action_type}`} className={g.kill_switch ? 'bg-rose-50/40' : ''}>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{g.agent_id}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{g.action_type}</td>
                    <td className="px-4 py-3">
                      <select
                        value={g.level}
                        onChange={(e) => changeLevel(g, e.target.value as 'L0' | 'L1' | 'L2' | 'L3')}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                      >
                        <option value="L0">L0 — Observe</option>
                        <option value="L1">L1 — Recommend</option>
                        <option value="L2">L2 — Propose (Maker-Checker)</option>
                        <option value="L3">L3 — Reversible Auto</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{g.approver}</td>
                    <td className="px-4 py-3 text-slate-500">{g.evidence_note}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleAgentKill(g)}
                        className={`rounded-md px-3 py-1 text-[11px] font-bold ${
                          g.kill_switch
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {g.kill_switch ? 'Resume' : 'Halt'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: IFRR Semantic Evaluation Guardrails (G1–G8) */}
      {tab === 'ifrr' && ifrr && (
        <div className="space-y-5">
          {/* G1 Governed Data Dictionary */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">G1 Governed Banking Data Dictionary (with EN/AM/OM/TI/SO Synonyms)</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Term</th>
                  <th className="px-4 py-2.5">Canonical Definition</th>
                  <th className="px-4 py-2.5">Unit / Enum</th>
                  <th className="px-4 py-2.5">Synonyms (AM / OM / TI / SO)</th>
                  <th className="px-4 py-2.5">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ifrr.dictionary.map((d) => (
                  <tr key={d.term}>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#010066]">{d.term}</td>
                    <td className="px-4 py-2.5 text-slate-700">{d.canonical_definition}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{d.unit_or_enum}</td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-600">
                      {Object.entries(d.multilingual_synonyms)
                        .map(([k, v]) => `${k.toUpperCase()}: ${v}`)
                        .join(' · ')}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{d.owner} ({d.version})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* G3 Closed Enums */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
              <h3 className="text-sm font-bold text-slate-900">G3 Closed Enums (Reject-on-Unknown)</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {Object.entries(ifrr.enums).map(([name, values]) => (
                  <div key={name} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="font-mono font-bold text-slate-900">{name}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-600">{values.join(' | ')}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* G4 Abstention Thresholds */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
              <h3 className="text-sm font-bold text-slate-900">G4 Per-Agent Confidence & Abstention Thresholds</h3>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Agent</th>
                    <th className="py-2 text-right">Min Confidence</th>
                    <th className="py-2 text-right">Below-Threshold Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(ifrr.abstentionThresholds).map(([agent, cfg]) => (
                    <tr key={agent}>
                      <td className="py-2 font-mono font-semibold text-slate-800">{agent}</td>
                      <td className="py-2 text-right font-bold tabular-nums text-[#010066]">{(cfg.min_confidence * 100).toFixed(0)}%</td>
                      <td className="py-2 text-right font-mono text-[11px] text-slate-600">{cfg.below_threshold_action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cross-Agent Handoff Matrix */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Cross-Agent Handoff Integrity Matrix</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Handoff</th>
                  <th className="px-4 py-2.5">Semantic Loss Prevented</th>
                  <th className="px-4 py-2.5 text-right">Guardrail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ifrr.handoffs.map((h) => (
                  <tr key={h.handoff}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{h.handoff}</td>
                    <td className="px-4 py-2.5 text-slate-600">{h.loss_prevented}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-[#010066]">{h.guardrail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
