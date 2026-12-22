import { useCallback, useState } from 'react';
import { CheckCircle2, ClipboardList, GitBranch, Play, XCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface PilotReport {
  ran_at: string;
  source_label: string;
  store_note: string;
  all_passed: boolean;
  ifrr_part_d_count: number;
  crosswalk_summary: { total: number; approved: number; proposed: number };
  namespace_checks: Array<{
    ns: string;
    version: number;
    release_id: string;
    concept_count?: number;
    errors: number;
    warnings: number;
    cq_passed: number;
    cq_total: number;
    constraints_blocked: number;
    constraints_total: number;
    proposed_standards?: number;
    draft_local_labels?: number;
  }>;
  workflow_checks: Array<{
    ns: string;
    workflow_id: string;
    node_count?: number;
    edge_count?: number;
    structural_errors: number;
    has_human_gate: boolean;
    has_verifier: boolean;
    zero_action_nodes: boolean;
    fault_llm_ok: boolean;
    fault_kill_switch_ok: boolean;
    idempotent_ok: boolean;
  }>;
  code_mapping_reports: Array<{
    domain: string;
    total: number;
    mapped_proposed: number;
    unmapped_queued: number;
    unmapped_rate_pct: number;
    sample_rows: Array<{
      vendor_or_engine: string;
      raw_code: string;
      canonical: string | null;
      status: string;
    }>;
  }>;
  sme_tasks: Array<{ area: string; count: number; owner: string; status: string }>;
  checklist: Array<{ item: string; passed: boolean; note: string }>;
}

export function PilotDeliverablesPanel({
  onToast,
}: {
  onToast?: (msg: string, tone?: 'info' | 'success' | 'danger') => void;
}) {
  const [report, setReport] = useState<PilotReport | null>(null);
  const [busy, setBusy] = useState(false);

  const runReport = useCallback(async () => {
    setBusy(true);
    try {
      const res = await apiFetch<PilotReport>('/api/v1/infra-appdb/pilot-report');
      setReport(res);
      onToast?.(
        res.all_passed
          ? 'Pilot Workflows & Ontologies checklist passed.'
          : 'Pilot report completed with open items.',
        res.all_passed ? 'success' : 'danger'
      );
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : 'Unable to run pilot report.', 'danger');
    } finally {
      setBusy(false);
    }
  }, [onToast]);

  return (
    <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
            <GitBranch className="w-4 h-4 text-[#F69139]" />
            Pilot Workflows &amp; Ontologies Deliverables (rca · atm · threat · apphealth · dbhealth · remediation)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Verifies ontology CQs, blocking constraint fixtures, workflow structural/fault/idempotency checks, code-mapping unmapped rates, and SME review queue.
          </p>
        </div>
        <button
          onClick={runReport}
          disabled={busy}
          className="px-3.5 py-2 rounded-lg bg-[#010066] hover:bg-[#0D1166] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" />
          {busy ? 'Running Pilot Report…' : 'Run Pilot Report'}
        </button>
      </div>

      {report && (
        <div className="space-y-4">
          <div className="rounded-lg bg-[#F4F6FA] border border-[#E4E7F0] px-3 py-2 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>{report.store_note}</span>
            <span className="font-mono font-semibold text-[#010066]">
              Crosswalks: {report.crosswalk_summary.approved} approved / {report.crosswalk_summary.proposed} proposed · Part D IFRR: {report.ifrr_part_d_count}
            </span>
          </div>

          {/* Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {report.checklist.map((c) => (
              <div key={c.item} className="rounded-lg border border-[#E4E7F0] px-3 py-2 flex items-start justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[#010066]">{c.item}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{c.note}</div>
                </div>
                {c.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
              </div>
            ))}
          </div>

          {/* Ontologies */}
          <div className="overflow-x-auto">
            <div className="text-xs font-bold text-[#010066] mb-1.5">Ontology Namespaces Validation</div>
            <table className="w-full text-left text-xs min-w-[660px]">
              <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                <tr>
                  <th className="py-1.5 pr-3">Namespace</th>
                  <th className="py-1.5 pr-3">Release ID</th>
                  <th className="py-1.5 pr-3">Concepts</th>
                  <th className="py-1.5 pr-3">Errors / Warn</th>
                  <th className="py-1.5 pr-3">CQs</th>
                  <th className="py-1.5 pr-3">Constraints</th>
                  <th className="py-1.5">Proposed Std / Draft Labels</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7F0]">
                {report.namespace_checks.map((n) => (
                  <tr key={n.ns}>
                    <td className="py-2 pr-3 font-mono font-bold text-[#010066]">{n.ns}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-600">{n.release_id}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums">{n.concept_count ?? 0}</td>
                    <td className={`py-2 pr-3 font-mono font-semibold ${n.errors === 0 && n.warnings === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {n.errors} / {n.warnings}
                    </td>
                    <td className="py-2 pr-3 font-mono text-emerald-700 font-semibold">{n.cq_passed}/{n.cq_total}</td>
                    <td className="py-2 pr-3 font-mono text-emerald-700 font-semibold">{n.constraints_blocked}/{n.constraints_total}</td>
                    <td className="py-2 font-mono text-[11px] text-amber-800">{n.proposed_standards ?? 0} / {n.draft_local_labels ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Workflows */}
          <div className="overflow-x-auto">
            <div className="text-xs font-bold text-[#010066] mb-1.5">Workflow Structural, Fault-Injection &amp; Idempotency Tests</div>
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                <tr>
                  <th className="py-1.5 pr-3">Workflow ID</th>
                  <th className="py-1.5 pr-3">Nodes / Edges</th>
                  <th className="py-1.5 pr-3">Errors</th>
                  <th className="py-1.5 pr-3">Human Gate</th>
                  <th className="py-1.5 pr-3">Verifier</th>
                  <th className="py-1.5 pr-3">No Auto-Exec</th>
                  <th className="py-1.5 pr-3">LLM Fallback</th>
                  <th className="py-1.5 pr-3">Kill Switch</th>
                  <th className="py-1.5">Idempotent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7F0]">
                {report.workflow_checks.map((w) => (
                  <tr key={w.workflow_id}>
                    <td className="py-2 pr-3 font-mono font-bold text-[#010066]">{w.workflow_id}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums">{w.node_count ?? 0} / {w.edge_count ?? 0}</td>
                    <td className={`py-2 pr-3 font-mono font-bold ${w.structural_errors === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{w.structural_errors}</td>
                    {[w.has_human_gate, w.has_verifier, w.zero_action_nodes, w.fault_llm_ok, w.fault_kill_switch_ok, w.idempotent_ok].map((ok, i) => (
                      <td key={i} className={`py-2 pr-3 font-mono text-[11px] font-semibold ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {ok ? 'PASS' : 'FAIL'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Code-Mapping Unmapped-Rate Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {report.code_mapping_reports.map((m) => (
              <div key={m.domain} className="rounded-lg border border-[#E4E7F0] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#010066]">{m.domain}</span>
                  <span className="font-mono text-[10.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                    {m.unmapped_rate_pct}% unmapped
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  {m.mapped_proposed}/{m.total} mapped (PROPOSED) · {m.unmapped_queued} queued for SME review
                </div>
                <div className="space-y-1 text-[10.5px] font-mono">
                  {m.sample_rows.map((row) => (
                    <div key={`${m.domain}-${row.raw_code}`} className="flex justify-between gap-2 truncate">
                      <span className="text-slate-700 truncate">{row.raw_code}</span>
                      <span className={row.canonical ? 'text-emerald-700 shrink-0' : 'text-rose-700 shrink-0'}>
                        {row.canonical ?? 'UNMAPPED'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* SME Task List */}
          <div className="rounded-lg border border-[#E4E7F0] p-3 space-y-2">
            <div className="text-xs font-bold text-[#010066] flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-[#F69139]" /> SME Verification &amp; Review Queue
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {report.sme_tasks.map((t) => (
                <div key={t.area} className="rounded border border-[#E4E7F0] bg-[#F4F6FA] px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#010066]">{t.area} ({t.count})</div>
                    <div className="text-slate-500">{t.owner}</div>
                  </div>
                  <span className="font-mono text-[10px] text-amber-800 whitespace-nowrap">{t.status.split('—')[0]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
