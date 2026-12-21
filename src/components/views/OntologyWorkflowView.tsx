import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Database,
  GitBranch,
  Languages,
  Network,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { AuditLogEntry } from '../../types/banking';
import { PageHeader } from '../ui/DesignSystem';
import {
  OntologyGraphBrowser,
  type OntConceptFull,
  type OntConstraintFull,
  type OntEdgeFull,
  type OntInterfaceFull,
  type OntLabelFull,
  type OntStandardFull,
} from '../OntologyGraphBrowser';
import {
  WorkflowPipelineView,
  type PipelineCheckpoint,
  type PipelineIssue,
  type PipelineSpec,
} from '../WorkflowPipelineView';

interface Props {
  onAuditUpdate: (auditLogs: AuditLogEntry[]) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type TabKey = 'overview' | 'browser' | 'labels' | 'crosswalks' | 'workflows' | 'evals' | 'ddl';

interface SummaryRow {
  meta: {
    prefix: string;
    agent_id: string;
    title: string;
    owner: string;
    technical_owner: string;
    version: number;
    description: string;
  };
  release_id: string;
  content_hash: string;
  concept_count: number;
  edge_count: number;
  constraint_count: number;
  interface_count: number;
  cq_count: number;
  standard_ref_count: number;
  verified_standards: number;
  proposed_standards: number;
  coverage: Record<string, { total: number; labeled: number; approved: number; machine_draft: number; pct: number }>;
}

interface CrosswalkItem {
  id: string;
  source_ns: string;
  source_concept: string;
  source_field: string;
  target_ns: string;
  target_concept: string;
  target_field: string;
  relation: string;
  status: 'proposed' | 'approved' | 'rejected';
  approved_by?: string | null;
  approved_on?: string | null;
  transform?: { type: string; mapping?: Record<string, string>; factor?: number; prefix?: string };
}

interface LoadedOntPayload {
  ontology: {
    meta: SummaryRow['meta'];
    release_id: string;
    content_hash: string;
    concepts: OntConceptFull[];
    edges: OntEdgeFull[];
    labels: OntLabelFull[];
    constraints: OntConstraintFull[];
    standards: OntStandardFull[];
    interfaces: OntInterfaceFull[];
  };
  crosswalks: CrosswalkItem[];
}

interface WorkflowListItem {
  spec: PipelineSpec;
  mermaid: string;
  issues: PipelineIssue[];
}

type WorkflowCheckpoint = PipelineCheckpoint;

interface EvalReport {
  ran_at: string;
  all_passed: boolean;
  summary: Record<string, number | boolean>;
  competency_results: { cq_id: string; ns: string; text: string; passed: boolean; detail: string }[];
  constraint_tests: { ns: string; id: string; severity: string; blocked: boolean; detail: string }[];
  crosswalk_tests: { id: string; src: string; dst: string; status: string; fixture_kind?: string; passed: boolean; detail: string }[];
  term_resolution_eval: { ns: string; phrase: string; lang: string; expected: string | null; got: string | null; confidence: number; passed: boolean; top3_passed?: boolean }[];
  term_resolution_by_lang?: { lang: string; total: number; top1_correct: number; top3_correct: number; top1_pct: number; top3_pct: number }[];
  term_resolution_by_ns?: { ns: string; total: number; top1_pct: number; top3_pct: number }[];
  workflow_tests: { agent_id: string; workflow_id: string; dir_name?: string; node_count?: number; edge_count?: number; structural_errors: number; diagram_in_sync: boolean; degraded_ok: boolean; kill_switch_ok: boolean; idempotent_ok: boolean }[];
  ot_ifrr_signals: { rule_id: string; title: string; metric_value: string; status: 'ok' | 'warning' | 'flag'; detail: string }[];
  sme_tasks?: { category: string; count: number; owner_role: string; sample_items: string[] }[];
  part8_checklist?: { item: string; done: boolean; note: string }[];
}

export function OntologyWorkflowView({ onAuditUpdate, onToast }: Props) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [summaries, setSummaries] = useState<SummaryRow[]>([]);
  const [crosswalks, setCrosswalks] = useState<CrosswalkItem[]>([]);
  const [releaseHistory, setReleaseHistory] = useState<{ release_id: string; ns: string; version: number; content_hash: string; concept_count: number; edge_count: number; released_at: string }[]>([]);
  const [usageEvents, setUsageEvents] = useState<{ event_id: string; execution_id: string; ns: string; concept: string; use_type: string; at: string }[]>([]);
  const [ddlSql, setDdlSql] = useState('');

  const [selectedNs, setSelectedNs] = useState('orch');
  const [ontData, setOntData] = useState<LoadedOntPayload | null>(null);
  const [selectedConcept, setSelectedConcept] = useState<string | null>(null);
  const [resolveInput, setResolveInput] = useState('');
  const [resolveLang, setResolveLang] = useState<'en' | 'am' | 'om' | 'ti' | 'so'>('en');
  const [resolveResult, setResolveResult] = useState<{ abstained: boolean; latency_ms: number; candidates: { concept_id: string; matched_label: string; confidence: number; label_review_status: string; definition_en: string; not_confused_with: { concept: string; note: string }[] }[] } | null>(null);

  const [labelLangFilter, setLabelLangFilter] = useState<'all' | 'en' | 'am' | 'om' | 'ti' | 'so'>('am');
  const [custCheckResult, setCustCheckResult] = useState<{ text: string; lang: string; approved: boolean; fallback_used: boolean; reason: string } | null>(null);

  const [cwSrc, setCwSrc] = useState('recon');
  const [cwDst, setCwDst] = useState('liquidity');
  const [cwPayload, setCwPayload] = useState('{"expected_settlement_gap": 125000}');
  const [cwTestRes, setCwTestRes] = useState<{ ok: boolean; translated: Record<string, unknown>; failures: { field: string; reason: string }[] } | null>(null);

  const [workflows, setWorkflows] = useState<WorkflowListItem[]>([]);
  const [checkpoints, setCheckpoints] = useState<WorkflowCheckpoint[]>([]);
  const [selectedAgent, setSelectedAgent] = useState('orch.handle_request');
  const [faultMode, setFaultMode] = useState<'none' | 'llm_unavailable' | 'tool_timeout' | 'kill_switch' | 'validation_fail'>('none');
  const [simResult, setSimResult] = useState<WorkflowCheckpoint | null>(null);

  const [evalReport, setEvalReport] = useState<EvalReport | null>(null);
  const [runningEval, setRunningEval] = useState(false);

  const [isoDate, setIsoDate] = useState('2026-12-21');
  const [calResult, setCalResult] = useState<{ gregorian: string; ethiopian: { formatted: string }; fiscalYear: string; fiscalQuarter: string; conventionNote: string } | null>(null);

  const loadOverview = async () => {
    try {
      const [ov, wf] = await Promise.all([
        apiFetch<{
          summaries: SummaryRow[];
          crosswalks: CrosswalkItem[];
          release_history: typeof releaseHistory;
          usage_events: typeof usageEvents;
          ddl_sql: string;
        }>('/api/v1/ontology/overview'),
        apiFetch<{ workflows: WorkflowListItem[]; checkpoints: WorkflowCheckpoint[] }>('/api/v1/workflows'),
      ]);
      setSummaries(ov.summaries);
      setCrosswalks(ov.crosswalks);
      setReleaseHistory(ov.release_history);
      setUsageEvents(ov.usage_events);
      setDdlSql(ov.ddl_sql);
      setWorkflows(wf.workflows);
      setCheckpoints(wf.checkpoints);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load ontology data', 'danger');
    }
  };

  const loadNamespace = async (ns: string) => {
    try {
      const res = await apiFetch<LoadedOntPayload>(`/api/v1/ontology/${ns}`);
      setOntData(res);
      setSelectedConcept(res.ontology.concepts[0]?.local_name ?? null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadOverview();
    loadNamespace('orch');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadNamespace(selectedNs);
    setResolveResult(null);
  }, [selectedNs]);

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.spec.workflow_id === selectedAgent || w.spec.agent_id === selectedAgent) ?? workflows[0] ?? null,
    [workflows, selectedAgent]
  );

  const runEval = async () => {
    setRunningEval(true);
    try {
      const res = await apiFetch<EvalReport>('/api/v1/ontology/evals/run');
      setEvalReport(res);
      onToast(
        `Governance Suite: ${res.summary.cq_passed}/${res.summary.cq_total} CQs, ${res.summary.constraints_blocked_ok}/${res.summary.constraints_total} constraints blocked`,
        res.all_passed ? 'success' : 'danger'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Eval failed', 'danger');
    } finally {
      setRunningEval(false);
    }
  };

  const handleResolve = async () => {
    if (!resolveInput.trim()) return;
    try {
      const res = await apiFetch<NonNullable<typeof resolveResult>>('/api/v1/ontology/resolve', {
        method: 'POST',
        body: JSON.stringify({ text: resolveInput.trim(), ns: selectedNs, lang: resolveLang }),
      });
      setResolveResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Resolve failed', 'danger');
    }
  };

  const handleReviewLabel = async (
    lbl: LoadedOntPayload['ontology']['labels'][number],
    next_status: 'reviewed' | 'approved'
  ) => {
    try {
      const res = await apiFetch<{ ok: boolean; auditLogs: AuditLogEntry[] }>('/api/v1/ontology/labels/review', {
        method: 'POST',
        body: JSON.stringify({
          ns: selectedNs,
          concept: lbl.concept,
          lang: lbl.lang,
          label_type: lbl.label_type,
          text: lbl.text,
          next_status,
        }),
      });
      onAuditUpdate(res.auditLogs);
      onToast(`Label '${lbl.text}' marked ${next_status}`, 'success');
      await Promise.all([loadNamespace(selectedNs), loadOverview()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to review label', 'danger');
    }
  };

  const handleCustomerPreview = async (concept: string, lang: 'en' | 'am' | 'om' | 'ti' | 'so') => {
    const res = await apiFetch<NonNullable<typeof custCheckResult>>('/api/v1/ontology/label', {
      method: 'POST',
      body: JSON.stringify({ ns: selectedNs, concept, lang, purpose: 'customer_facing' }),
    });
    setCustCheckResult(res);
  };

  const handleCrosswalkDecide = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const res = await apiFetch<{ auditLogs: AuditLogEntry[] }>(`/api/v1/ontology/crosswalks/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      onAuditUpdate(res.auditLogs);
      onToast(`Crosswalk ${id} set to ${status}`, status === 'approved' ? 'success' : 'danger');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Crosswalk update failed', 'danger');
    }
  };

  const handleVerifyStandard = async (
    std: LoadedOntPayload['ontology']['standards'][number],
    verification: 'verified' | 'rejected'
  ) => {
    try {
      const res = await apiFetch<{ auditLogs: AuditLogEntry[] }>('/api/v1/ontology/standards/verify', {
        method: 'POST',
        body: JSON.stringify({
          ns: selectedNs,
          concept: std.concept,
          standard: std.standard,
          ref_id: std.ref_id,
          verification,
        }),
      });
      onAuditUpdate(res.auditLogs);
      onToast(`Anchor ${std.standard}:${std.ref_id} marked ${verification}`, 'success');
      await Promise.all([loadNamespace(selectedNs), loadOverview()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Verification failed', 'danger');
    }
  };

  const handleCwTest = async () => {
    try {
      const parsed = JSON.parse(cwPayload);
      const res = await apiFetch<NonNullable<typeof cwTestRes>>('/api/v1/ontology/crosswalk/translate', {
        method: 'POST',
        body: JSON.stringify({ src_ns: cwSrc, dst_ns: cwDst, payload: parsed }),
      });
      setCwTestRes(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid JSON payload', 'danger');
    }
  };

  const handleSimulateWorkflow = async () => {
    if (!activeWorkflow) return;
    try {
      const res = await apiFetch<{ checkpoint: WorkflowCheckpoint; checkpoints: WorkflowCheckpoint[]; auditLogs: AuditLogEntry[] }>(
        `/api/v1/workflows/${encodeURIComponent(activeWorkflow.spec.workflow_id)}/simulate`,
        {
          method: 'POST',
          body: JSON.stringify({ fault_injection: faultMode, requires_human: faultMode === 'none' }),
        }
      );
      setSimResult(res.checkpoint);
      setCheckpoints(res.checkpoints);
      onAuditUpdate(res.auditLogs);
      onToast(`Simulated ${activeWorkflow.spec.workflow_id}: ${res.checkpoint.status}`, res.checkpoint.status === 'failed_safe' ? 'danger' : 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Simulation failed', 'danger');
    }
  };

  const handleCalendarConvert = async () => {
    try {
      const res = await apiFetch<NonNullable<typeof calResult>>(`/api/v1/ontology/calendar/convert?iso=${encodeURIComponent(isoDate)}`);
      setCalResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid date', 'danger');
    }
  };

  const totalConcepts = summaries.reduce((s, r) => s + r.concept_count, 0);
  const totalCQs = summaries.reduce((s, r) => s + r.cq_count, 0);
  const approvedCrosswalks = crosswalks.filter((c) => c.status === 'approved').length;

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Workflows & Ontology Knowledge Graph"
        subtitle="Isolated YAML ontologies, governed SKOS crosswalks, multilingual label guard, and compiled executable workflows (PostgreSQL DDL ready)"
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadOverview();
                loadNamespace(selectedNs);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer backdrop-blur-xs transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('evals');
                runEval();
              }}
              disabled={runningEval}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#040633] text-xs font-bold disabled:opacity-60 cursor-pointer shadow-xs transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              {runningEval ? 'Running Suite...' : 'Run Governance Suite'}
            </button>
          </div>
        }
      />

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 w-fit">
        {([
          ['overview', 'Overview & Coverage', ShieldCheck],
          ['browser', 'Ontology Browser', Network],
          ['labels', 'Label Review Queue', Languages],
          ['crosswalks', 'Crosswalks & Standards', ArrowRightLeft],
          ['workflows', 'Workflows & Diagrams', GitBranch],
          ['evals', 'Competency & Evals', ClipboardCheck],
          ['ddl', 'Postgres DDL & Lineage', Database],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === key ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600 hover:text-[#010066]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">Ontology Namespaces</div>
              <div className="text-2xl font-bold text-[#010066] tabular-nums mt-1">{summaries.length}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">1 orchestrator + 5 pilots</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">Governed Concepts</div>
              <div className="text-2xl font-bold text-[#010066] tabular-nums mt-1">{totalConcepts}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{totalCQs} executable competency tests</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">Crosswalks Approved</div>
              <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                {approvedCrosswalks}/{crosswalks.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Fail-closed runtime translation</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">Compiled Workflows</div>
              <div className="text-2xl font-bold text-[#1A2499] tabular-nums mt-1">{workflows.length}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">YAML → Mermaid + Docs + Runtime</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#010066]">Namespace Releases &amp; Language Coverage</h2>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                Local-language labels start machine_draft
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Namespace</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Release ID</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Owner</th>
                    <th className="text-center px-2 py-2.5 font-semibold">Concepts</th>
                    <th className="text-center px-2 py-2.5 font-semibold">CQs</th>
                    <th className="text-center px-2 py-2.5 font-semibold">Standards</th>
                    <th className="text-center px-2 py-2.5 font-semibold">EN</th>
                    <th className="text-center px-2 py-2.5 font-semibold">AM (draft)</th>
                    <th className="text-center px-2 py-2.5 font-semibold">OM</th>
                    <th className="text-center px-2 py-2.5 font-semibold">TI</th>
                    <th className="text-center px-2 py-2.5 font-semibold">SO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summaries.map((s) => (
                    <tr
                      key={s.meta.prefix}
                      onClick={() => {
                        setSelectedNs(s.meta.prefix);
                        setTab('browser');
                      }}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#010066] font-mono">{s.meta.prefix}</div>
                        <div className="text-[11px] text-slate-500">{s.meta.agent_id}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{s.release_id}</td>
                      <td className="px-3 py-2.5 text-slate-600">{s.meta.owner}</td>
                      <td className="px-2 py-2.5 text-center tabular-nums font-semibold">{s.concept_count}</td>
                      <td className="px-2 py-2.5 text-center tabular-nums">{s.cq_count}</td>
                      <td className="px-2 py-2.5 text-center">
                        <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                          {s.verified_standards}/{s.standard_ref_count} verified
                        </span>
                      </td>
                      {(['en', 'am', 'om', 'ti', 'so'] as const).map((lang) => (
                        <td key={lang} className="px-2 py-2.5 text-center tabular-nums text-[11px]">
                          <span className={s.coverage[lang]?.labeled ? 'font-semibold text-[#010066]' : 'text-slate-400'}>
                            {s.coverage[lang]?.labeled ?? 0}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-[#010066] mb-2">Release History (Immutable SHA-256 Hashes)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {releaseHistory.slice(0, 6).map((r) => (
                <div key={r.release_id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                  <div className="font-mono font-bold text-[#010066]">{r.release_id}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {r.concept_count} concepts · {r.edge_count} edges · hash <span className="font-mono">{r.content_hash.slice(0, 10)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ONTOLOGY BROWSER */}
      {tab === 'browser' && ontData && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {summaries.map((s) => (
                <button
                  key={s.meta.prefix}
                  type="button"
                  onClick={() => setSelectedNs(s.meta.prefix)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg cursor-pointer ${
                    selectedNs === s.meta.prefix ? 'bg-[#010066] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s.meta.prefix}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-md min-w-[240px]">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={resolveInput}
                  onChange={(e) => setResolveInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleResolve()}
                  placeholder="Test resolve_term (EN, አማርኛ, Afaan Oromo)..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#1A2499]"
                />
              </div>
              <select
                value={resolveLang}
                onChange={(e) => setResolveLang(e.target.value as typeof resolveLang)}
                className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
              >
                <option value="en">EN</option>
                <option value="am">AM</option>
                <option value="om">OM</option>
                <option value="ti">TI</option>
                <option value="so">SO</option>
              </select>
              <button
                type="button"
                onClick={handleResolve}
                className="px-3 py-1.5 rounded-lg bg-[#1A2499] text-white text-xs font-semibold cursor-pointer"
              >
                Resolve
              </button>
            </div>
          </div>

          {resolveResult && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#010066]">
                  resolve_term Result {resolveResult.abstained ? '— ABSTAINED (below 0.45 threshold)' : ''}
                </span>
                <span className="font-mono text-[11px] text-slate-500">{resolveResult.latency_ms} ms</span>
              </div>
              {resolveResult.abstained ? (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  No concept met confidence threshold. Unresolved term logged to IFRR rule OT-01.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {resolveResult.candidates.slice(0, 4).map((c) => (
                    <button
                      key={c.concept_id}
                      type="button"
                      onClick={() => setSelectedConcept(c.concept_id.split(':').pop() ?? c.concept_id)}
                      className="text-left rounded-lg border border-slate-200 p-2.5 text-xs hover:border-[#1A2499] hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#010066]">{c.concept_id}</span>
                        <span className="font-mono text-[11px] text-emerald-700 font-semibold">{Math.round(c.confidence * 100)}%</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{c.definition_en}</div>
                      <div className="text-[10.5px] text-slate-400 mt-1">
                        Matched: &quot;{c.matched_label}&quot; · status: {c.label_review_status} · Click to inspect
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <OntologyGraphBrowser
            ns={selectedNs}
            releaseId={ontData.ontology.release_id}
            concepts={ontData.ontology.concepts}
            edges={ontData.ontology.edges}
            labels={ontData.ontology.labels}
            constraints={ontData.ontology.constraints}
            standards={ontData.ontology.standards}
            interfaces={ontData.ontology.interfaces}
            selectedConcept={selectedConcept}
            onSelectConcept={setSelectedConcept}
          />

          {/* Constraints on namespace */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-bold text-[#010066] mb-2">Namespace Constraints ({ontData.ontology.constraints.length})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
              {ontData.ontology.constraints.map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-[#010066]">
                      {c.id} <span className="font-normal text-slate-500">({c.kind} on {c.concept})</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{c.description}</div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                      c.severity === 'block' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {c.severity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LABEL REVIEW QUEUE */}
      {tab === 'labels' && ontData && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {summaries.map((s) => (
                <button
                  key={s.meta.prefix}
                  type="button"
                  onClick={() => setSelectedNs(s.meta.prefix)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg cursor-pointer ${
                    selectedNs === s.meta.prefix ? 'bg-[#010066] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {s.meta.prefix}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(['all', 'en', 'am', 'om', 'ti', 'so'] as const).map((lg) => (
                <button
                  key={lg}
                  type="button"
                  onClick={() => setLabelLangFilter(lg)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md uppercase cursor-pointer ${
                    labelLangFilter === lg ? 'bg-[#1A2499] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {lg}
                </button>
              ))}
            </div>
          </div>

          {custCheckResult && (
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[#010066]">Customer-Facing Label Guard Output:</span>{' '}
                <span className="font-mono text-[#1A2499]">&quot;{custCheckResult.text}&quot;</span> ({custCheckResult.lang})
                <span className="text-slate-500 ml-2">— {custCheckResult.reason}</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${custCheckResult.fallback_used ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
                {custCheckResult.fallback_used ? 'Fallback to EN (draft blocked)' : 'Approved'}
              </span>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Concept</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Lang / Script</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Label Text</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Status</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Reviewer</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ontData.ontology.labels
                    .filter((l) => labelLangFilter === 'all' || l.lang === labelLangFilter)
                    .map((lbl, idx) => (
                      <tr key={`${lbl.concept}-${lbl.lang}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono font-semibold text-[#010066]">{lbl.concept}</td>
                        <td className="px-3 py-2 uppercase text-slate-600">
                          {lbl.lang} <span className="text-slate-400">({lbl.script})</span>
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">{lbl.text}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border ${
                              lbl.review_status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : lbl.review_status === 'reviewed'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {lbl.review_status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-500 text-[11px]">{lbl.reviewer ?? '—'}</td>
                        <td className="px-4 py-2 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleCustomerPreview(lbl.concept, lbl.lang)}
                            className="px-2 py-1 text-[10.5px] font-semibold rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                          >
                            Test Guard
                          </button>
                          {lbl.review_status === 'machine_draft' && (
                            <button
                              type="button"
                              onClick={() => handleReviewLabel(lbl, 'reviewed')}
                              className="px-2 py-1 text-[10.5px] font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                            >
                              Mark Reviewed
                            </button>
                          )}
                          {lbl.review_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleReviewLabel(lbl, 'approved')}
                              className="px-2 py-1 text-[10.5px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CROSSWALKS & STANDARDS */}
      {tab === 'crosswalks' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#010066]">Interactive Fail-Closed Crosswalk Translator</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input value={cwSrc} onChange={(e) => setCwSrc(e.target.value)} className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg" placeholder="src_ns" />
              <input value={cwDst} onChange={(e) => setCwDst(e.target.value)} className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg" placeholder="dst_ns" />
              <input value={cwPayload} onChange={(e) => setCwPayload(e.target.value)} className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg md:col-span-2" placeholder='{"field": "value"}' />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleCwTest} className="px-3 py-1.5 rounded-lg bg-[#1A2499] text-white text-xs font-semibold cursor-pointer">
                Translate Payload
              </button>
              <button
                type="button"
                onClick={() => {
                  setCwSrc('recon');
                  setCwDst('liquidity');
                  setCwPayload('{"internal_secret_col": "must_fail"}');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Load Unmapped Leak Test
              </button>
            </div>
            {cwTestRes && (
              <div className={`rounded-lg border p-3 text-xs font-mono ${cwTestRes.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                <div>Status: {cwTestRes.ok ? 'TRANSLATED OK' : 'FAIL-CLOSED REJECTED'}</div>
                <pre className="mt-1 overflow-x-auto text-[11px]">{JSON.stringify(cwTestRes.ok ? cwTestRes.translated : cwTestRes.failures, null, 2)}</pre>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-sm font-bold text-[#010066]">
              Governed SKOS Crosswalks ({crosswalks.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px]">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold">ID</th>
                    <th className="text-left px-3 py-2 font-semibold">Source Interface</th>
                    <th className="text-left px-3 py-2 font-semibold">Relation</th>
                    <th className="text-left px-3 py-2 font-semibold">Target Interface</th>
                    <th className="text-left px-3 py-2 font-semibold">Status</th>
                    <th className="text-right px-4 py-2 font-semibold">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {crosswalks.map((cw) => (
                    <tr key={cw.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono font-semibold text-[#010066]">{cw.id}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{cw.source_ns}.{cw.source_field}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-blue-700">{cw.relation}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{cw.target_ns}.{cw.target_field}</td>
                      <td className="px-3 py-2">
                        <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border ${
                          cw.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : cw.status === 'rejected' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}>
                          {cw.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right space-x-1 whitespace-nowrap">
                        {cw.status !== 'approved' && (
                          <button type="button" onClick={() => handleCrosswalkDecide(cw.id, 'approved')} className="px-2 py-1 text-[10.5px] font-semibold rounded bg-emerald-600 text-white cursor-pointer">
                            Approve
                          </button>
                        )}
                        {cw.status === 'proposed' && (
                          <button type="button" onClick={() => handleCrosswalkDecide(cw.id, 'rejected')} className="px-2 py-1 text-[10.5px] font-semibold rounded bg-rose-600 text-white cursor-pointer">
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {ontData && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#010066]">Standards Anchors Queue ({selectedNs})</h2>
                <div className="flex gap-1">
                  {summaries.map((s) => (
                    <button key={s.meta.prefix} type="button" onClick={() => setSelectedNs(s.meta.prefix)} className={`px-2 py-0.5 text-[11px] font-mono rounded cursor-pointer ${selectedNs === s.meta.prefix ? 'bg-[#010066] text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {s.meta.prefix}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                {ontData.ontology.standards.map((std, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#010066]">{std.standard}</span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="font-mono text-slate-700">{std.ref_id}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({std.concept}, {std.match_type})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border ${std.verification === 'verified' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                        {std.verification}{std.verified_by ? ` · ${std.verified_by}` : ''}
                      </span>
                      {std.verification === 'proposed' && (
                        <button type="button" onClick={() => handleVerifyStandard(std, 'verified')} className="px-2 py-1 text-[10.5px] font-semibold rounded bg-[#1A2499] text-white cursor-pointer">
                          SME Verify
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* WORKFLOWS & DIAGRAMS */}
      {tab === 'workflows' && activeWorkflow && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {workflows.map((w) => (
                <button
                  key={w.spec.workflow_id}
                  type="button"
                  onClick={() => {
                    setSelectedAgent(w.spec.workflow_id);
                    setSimResult(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                    activeWorkflow.spec.workflow_id === w.spec.workflow_id ? 'bg-[#010066] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {w.spec.workflow_id}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as typeof faultMode)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
              >
                <option value="none">Normal Run (Human Gate)</option>
                <option value="llm_unavailable">Fault: LLM Unavailable (Degraded)</option>
                <option value="tool_timeout">Fault: Tool Timeout (on_error)</option>
                <option value="kill_switch">Fault: Kill Switch Mid-Run</option>
                <option value="validation_fail">Fault: Verifier Block</option>
              </select>
              <button
                type="button"
                onClick={handleSimulateWorkflow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2499] text-white text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Simulate
              </button>
            </div>
          </div>

          <WorkflowPipelineView
            spec={activeWorkflow.spec}
            issues={activeWorkflow.issues}
            simResult={simResult}
            onWorkflowUpdated={(updated) => {
              setWorkflows((prev) =>
                prev.map((w) =>
                  w.spec.workflow_id === updated.spec.workflow_id
                    ? { spec: updated.spec, mermaid: updated.mermaid, issues: updated.issues }
                    : w
                )
              );
              if (updated.auditLogs) onAuditUpdate(updated.auditLogs);
            }}
            onToast={onToast}
          />

          {simResult && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#010066]">
                  Checkpoint {simResult.execution_key} — Status: <span className="font-mono">{simResult.status}</span>
                  {simResult.terminal ? ` (terminal: ${simResult.terminal})` : ''}
                </span>
                <span className="text-[11px] font-mono text-slate-500">ontology: {simResult.ontology_release_id}</span>
              </div>
              <div className="space-y-1">
                {simResult.steps_executed.map((st, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#010066]">
                      {idx + 1}. {st.node_id} <span className="text-slate-400">({st.type})</span>
                    </span>
                    <span className="text-slate-600">{st.note}</span>
                    <span className="font-mono text-[10px] text-slate-400">in:{st.inputs_hash} out:{st.outputs_hash}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <details className="rounded-xl border border-slate-200 bg-white p-3.5">
            <summary className="text-xs font-bold text-[#010066] cursor-pointer">Generated Mermaid Source (workflow.mmd)</summary>
            <pre className="mt-2 text-[11px] font-mono text-slate-700 overflow-x-auto whitespace-pre bg-slate-50 border border-slate-100 rounded-xl p-3">{activeWorkflow.mermaid}</pre>
          </details>

          {checkpoints.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold text-[#010066] mb-2">Recent Checkpoints ({checkpoints.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {checkpoints.slice(0, 6).map((cp) => (
                  <div key={cp.execution_key} className="rounded-lg border border-slate-200 p-2.5 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-mono font-semibold text-[#010066]">{cp.execution_key}</div>
                      <div className="text-[11px] text-slate-500">{cp.workflow_id} · {cp.steps_executed.length} steps</div>
                    </div>
                    <span className="text-[10.5px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">{cp.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* COMPETENCY & EVALS */}
      {tab === 'evals' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1A2499]" />
              <span className="text-xs font-bold text-[#010066]">Ethiopian ↔ Gregorian Calendar &amp; Fiscal Year Tester</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={isoDate}
                onChange={(e) => setIsoDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <button type="button" onClick={handleCalendarConvert} className="px-3 py-1.5 rounded-lg bg-[#010066] text-white text-xs font-semibold cursor-pointer">
                Convert
              </button>
            </div>
            {calResult && (
              <div className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-mono font-semibold">{calResult.gregorian}</span> →{' '}
                  <span className="font-mono font-bold text-[#1A2499]">{calResult.ethiopian.formatted}</span> ·{' '}
                  <span className="font-semibold">{calResult.fiscalYear} {calResult.fiscalQuarter}</span>
                </span>
                <span className="text-[10.5px] text-amber-800">{calResult.conventionNote}</span>
              </div>
            )}
          </div>

          {!evalReport ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
              <div className="text-sm font-bold text-[#010066]">Execute Acceptance &amp; Regression Suite</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Runs all competency questions, block constraint violation fixtures, crosswalk valid/edge/unmapped tests, 600+ multilingual term-resolution phrases, 9 workflow graphs &amp; fault-injection tests, Mermaid diagram sync, and calendar round-trip verification.
              </p>
              <button
                type="button"
                onClick={runEval}
                disabled={runningEval}
                className="px-4 py-2 rounded-lg bg-[#1A2499] text-white text-xs font-semibold cursor-pointer"
              >
                {runningEval ? 'Running Suite...' : 'Run Full Eval Suite'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  ['Competency Qs', `${evalReport.summary.cq_passed}/${evalReport.summary.cq_total}`, evalReport.summary.cq_passed === evalReport.summary.cq_total],
                  ['Constraints Blocked', `${evalReport.summary.constraints_blocked_ok}/${evalReport.summary.constraints_total}`, evalReport.summary.constraints_blocked_ok === evalReport.summary.constraints_total],
                  ['Crosswalks & Fail-Closed', `${evalReport.summary.crosswalks_passed}/${evalReport.summary.crosswalks_total}`, evalReport.summary.crosswalks_passed === evalReport.summary.crosswalks_total],
                  ['Term Resolution (T1/T3)', `${evalReport.summary.term_resolution_top1_pct}% / ${evalReport.summary.term_resolution_top3_pct ?? evalReport.summary.term_resolution_top1_pct}%`, Number(evalReport.summary.term_resolution_top1_pct) >= 85],
                  ['Diagram Sync & Guard', evalReport.summary.diagram_sync_ok && evalReport.summary.customer_label_guard_ok ? 'PASS' : 'FAIL', Boolean(evalReport.summary.diagram_sync_ok && evalReport.summary.customer_label_guard_ok)],
                ].map(([label, val, ok]) => (
                  <div key={String(label)} className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-[11px] text-slate-500">{label}</div>
                    <div className={`text-xl font-bold tabular-nums mt-1 ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>{val}</div>
                  </div>
                ))}
              </div>

              {evalReport.term_resolution_by_lang && evalReport.term_resolution_by_lang.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold text-[#010066] mb-2">
                    Term-Resolution Accuracy by Language ({evalReport.summary.term_resolution_total} total phrases)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {evalReport.term_resolution_by_lang.map((row) => (
                      <div key={row.lang} className="rounded-xl border border-slate-200 p-3 text-xs">
                        <div className="font-mono font-bold uppercase text-[#010066]">{row.lang}</div>
                        <div className="text-[11px] text-slate-500">{row.total} phrases</div>
                        <div className="mt-1 font-semibold tabular-nums text-emerald-700">
                          Top-1: {row.top1_pct}% · Top-3: {row.top3_pct}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {evalReport.part8_checklist && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold text-[#010066] mb-2">Deliverables Checklist</h3>
                  <div className="space-y-1.5">
                    {evalReport.part8_checklist.map((item) => (
                      <div key={item.item} className="flex items-start gap-2 text-xs rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                        {item.done ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />}
                        <div>
                          <div className="font-semibold text-[#010066]">{item.item}</div>
                          <div className="text-[11px] text-slate-500">{item.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {evalReport.sme_tasks && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold text-[#010066] mb-2">SME Verification Task Queue (Proposed / Draft Items)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {evalReport.sme_tasks.map((task) => (
                      <div key={task.category} className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#010066]">{task.category}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[10.5px]">{task.count} open</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">Owner: {task.owner_role}</div>
                        <div className="text-[10.5px] font-mono text-slate-500 mt-1 truncate">
                          {task.sample_items.slice(0, 3).join(' · ') || 'None'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-bold text-[#010066] mb-2">IFRR Ontology Health Signals (OT-01 to OT-06)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {evalReport.ot_ifrr_signals.map((sig) => (
                    <div key={sig.rule_id} className="rounded-xl border border-slate-200 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#010066]">{sig.rule_id}</span>
                        <span className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${sig.status === 'ok' ? 'bg-emerald-50 text-emerald-700' : sig.status === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
                          {sig.metric_value}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-800 mt-1">{sig.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{sig.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-bold text-[#010066] mb-2">Constraint Fixture Enforcement ({evalReport.constraint_tests.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {evalReport.constraint_tests.map((ct) => (
                    <div key={`${ct.ns}-${ct.id}`} className="rounded-lg border border-slate-200 px-3 py-2 text-xs flex items-center gap-2">
                      {ct.blocked ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-[#010066]">{ct.ns}:{ct.id}</div>
                        <div className="text-[10.5px] text-slate-500 truncate">{ct.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* POSTGRES DDL & LINEAGE */}
      {tab === 'ddl' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-[#010066] mb-1">PostgreSQL Ontology Schema DDL (Migration Ready)</h2>
            <p className="text-[11px] text-slate-500 mb-3">
              Saved at <span className="font-mono">db/migrations/001_ontology_schema.sql</span> — ready for Cloud SQL PostgreSQL with pg_trgm, vector, ltree, and per-namespace RLS.
            </p>
            <pre className="bg-slate-950 text-slate-100 rounded-xl p-4 text-[11px] font-mono overflow-x-auto max-h-[380px]">
              {ddlSql}
            </pre>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-[#010066] mb-2">Runtime Usage Lineage (ont_usage_event — {usageEvents.length} recent)</h2>
            <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-100 text-xs">
              {usageEvents.map((ev) => (
                <div key={ev.event_id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[#010066]">{ev.execution_id}</span>
                  <span className="font-mono text-slate-700">{ev.ns}:{ev.concept}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10.5px]">{ev.use_type}</span>
                </div>
              ))}
              {usageEvents.length === 0 && <div className="text-slate-400 py-4 text-center">No runtime usage events logged yet.</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
