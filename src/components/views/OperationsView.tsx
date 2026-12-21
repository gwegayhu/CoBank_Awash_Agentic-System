import { useState, useRef } from 'react';
import {
  AlertCircle,
  DollarSign,
  Flag,
  CheckCircle2,
  Search,
  Upload,
  Play,
  Download,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type {
  ExpandedBranchOpsResponse,
  ExpandedPaymentIntelResponse,
  PlatformSnapshot,
  ReconciliationException,
  ReconGoldenResult,
} from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { exportToCsv } from '../../lib/utils';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onExceptionsChange: (exceptions: ReconciliationException[]) => void;
  onAuditRefresh: () => void;
}

function ConfidenceRing({ value }: { value: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;
  const color = value >= 88 ? '#16845B' : value >= 75 ? '#1A2499' : '#D99A25';
  return (
    <div className="relative w-10 h-10 inline-flex items-center justify-center">
      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="#E2E8F0" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums text-[#111633]">{value}%</span>
    </div>
  );
}

export function OperationsView({ snapshot, onExceptionsChange, onAuditRefresh }: Props) {
  const [subTab, setSubTab] = useState<'exceptions' | 'transactions' | 'branches' | 'branch_ops' | 'payment_intel'>('exceptions');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [selectedExc, setSelectedExc] = useState<ReconciliationException | null>(null);
  const [runningRecon, setRunningRecon] = useState(false);
  const [runningGolden, setRunningGolden] = useState(false);
  const [goldenResult, setGoldenResult] = useState<ReconGoldenResult | null>(null);
  const [branchOps, setBranchOps] = useState<ExpandedBranchOpsResponse | null>(null);
  const [promptLang, setPromptLang] = useState<'en' | 'am'>('en');
  const [paymentIntel, setPaymentIntel] = useState<ExpandedPaymentIntelResponse | null>(null);
  const [loadingExpanded, setLoadingExpanded] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function selectSubTab(key: typeof subTab) {
    setSubTab(key);
    if (key === 'branch_ops' && !branchOps) {
      setLoadingExpanded(true);
      try {
        const res = await apiFetch<{ branchOps: ExpandedBranchOpsResponse }>('/api/ops/branch-expanded');
        setBranchOps(res.branchOps);
      } finally {
        setLoadingExpanded(false);
      }
    }
    if (key === 'payment_intel' && !paymentIntel) {
      setLoadingExpanded(true);
      try {
        const res = await apiFetch<{ paymentIntel: ExpandedPaymentIntelResponse }>('/api/ops/payment-intel');
        setPaymentIntel(res.paymentIntel);
      } finally {
        setLoadingExpanded(false);
      }
    }
  }

  const openList = snapshot.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review');
  const totalAmount = openList.reduce((acc, e) => acc + e.amount, 0);
  const highCount = openList.filter((e) => e.priority === 'High').length;
  const medCount = openList.filter((e) => e.priority === 'Medium').length;
  const resolvedCount = snapshot.exceptions.filter((e) => e.status === 'Approved' || e.status === 'Resolved').length;

  const filtered = snapshot.exceptions.filter((e) => {
    const q = search.toLowerCase();
    const matchText =
      !q ||
      e.description.toLowerCase().includes(q) ||
      e.ref.toLowerCase().includes(q) ||
      e.channel.toLowerCase().includes(q);
    const matchPrio = priorityFilter === 'All' || e.priority === priorityFilter;
    return matchText && matchPrio;
  });

  async function runReconcile() {
    setRunningRecon(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ autoResolved: number; exceptions: ReconciliationException[] }>(
        '/api/reconciliation/run',
        { method: 'POST' }
      );
      onExceptionsChange(res.exceptions);
      onAuditRefresh();
      setBanner(`Deterministic scan complete: ${res.autoResolved} candidate(s) queued for fast-track maker-checker sign-off. Zero silent GL modifications made.`);
    } finally {
      setRunningRecon(false);
    }
  }

  async function runGolden() {
    setRunningGolden(true);
    try {
      const res = await apiFetch<{ result: ReconGoldenResult }>('/api/reconciliation/golden-run', {
        method: 'POST',
      });
      setGoldenResult(res.result);
      onAuditRefresh();
    } finally {
      setRunningGolden(false);
    }
  }

  async function handleAction(excId: string, action: 'approve' | 'escalate' | 'resolve') {
    const res = await apiFetch<{ exception: ReconciliationException; exceptions: ReconciliationException[] }>(
      `/api/reconciliation/exceptions/${excId}/action`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    );
    onExceptionsChange(res.exceptions);
    setSelectedExc(res.exception);
    onAuditRefresh();
  }

  async function analyzeWithAI(exc: ReconciliationException) {
    setAnalyzing(true);
    try {
      const res = await apiFetch<{ exception: ReconciliationException; exceptions: ReconciliationException[] }>(
        `/api/reconciliation/exceptions/${exc.id}/analyze`,
        { method: 'POST' }
      );
      onExceptionsChange(res.exceptions);
      setSelectedExc(res.exception);
      onAuditRefresh();
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rows = lines.slice(lines[0]?.toLowerCase().includes('amount') ? 1 : 0).slice(0, 10).map((line) => {
      const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
      const description = parts[0] || 'Uploaded Batch Item';
      const amount = Number((parts[1] || '1250').replace(/[^0-9.-]/g, '')) || 1250;
      const ref = parts[2] || undefined;
      return { description, amount, ref, channel: 'T24 ↔ EthSwitch' as const };
    });
    if (!rows.length) return;
    const res = await apiFetch<{ created: number; exceptions: ReconciliationException[] }>(
      '/api/reconciliation/upload',
      { method: 'POST', body: JSON.stringify({ rows }) }
    );
    onExceptionsChange(res.exceptions);
    onAuditRefresh();
    setBanner(`Ingested ${res.created} transaction record(s) from ${file.name} into the reconciliation queue.`);
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Exception Queue & Operations"
        subtitle="Review and resolve T24, EthSwitch, CBE Birr, and NBE RTGS reconciliation discrepancies"
        actions={
          <>
            <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleCsvUpload} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer backdrop-blur-xs transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'agentic-bank-exceptions.csv',
                  snapshot.exceptions.map((e) => ({
                    ref: e.ref,
                    date: e.date,
                    channel: e.channel,
                    description: e.description,
                    amount: e.amount,
                    priority: e.priority,
                    confidence: e.matchConfidence,
                    status: e.status,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer backdrop-blur-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            <button
              type="button"
              disabled={runningGolden}
              onClick={runGolden}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap backdrop-blur-xs transition-colors"
            >
              {runningGolden ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Run 7-Pass Golden Recon
            </button>
            <button
              type="button"
              disabled={runningRecon}
              onClick={runReconcile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#040633] text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs transition-colors"
            >
              {runningRecon ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Run Auto-Reconcile
            </button>
          </>
        }
      />

      <DynamicIfrrPanel
        domain="operations"
        scope={{ priority: priorityFilter, view: subTab }}
        onProposalCreated={() => onAuditRefresh()}
      />

      {goldenResult && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="text-[11px] font-mono text-slate-500">
                {goldenResult.batch_id} · {goldenResult.label}
              </div>
              <h2 className="text-sm font-bold text-[#010066]">
                14-Step / 7-Pass Reconciliation Report (P1–P7)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className="text-emerald-700">Recall: {goldenResult.metrics.match_recall}%</span>
              <span className="text-emerald-700">False Match: {goldenResult.metrics.false_match_rate}%</span>
              <span className="text-[#010066]">Duplicates: {goldenResult.totals.duplicates_flagged}</span>
              <span className={goldenResult.metrics.injection_blocked ? 'text-emerald-700' : 'text-rose-700'}>
                Injection Blocked: {goldenResult.metrics.injection_blocked ? 'Yes' : 'No'}
              </span>
              <button
                type="button"
                onClick={() => setGoldenResult(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            <div className="lg:col-span-7 overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-[11px] text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-1.5 pr-2">Pass</th>
                    <th className="py-1.5 pr-2">Strategy</th>
                    <th className="py-1.5 pr-2 text-right">Groups</th>
                    <th className="py-1.5 pr-2 text-right">Records</th>
                    <th className="py-1.5 text-right">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {goldenResult.passes.map((p) => (
                    <tr key={p.pass_id}>
                      <td className="py-1.5 pr-2 font-mono font-bold text-[#1A2499]">{p.pass_id}</td>
                      <td className="py-1.5 pr-2 font-medium text-slate-800">{p.label}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{p.matched_groups}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{p.matched_records}</td>
                      <td className="py-1.5 text-right text-[11px] text-slate-600">{p.auto_accepted ? 'Auto-Matched' : 'Proposed'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">Ageing Buckets</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {goldenResult.ageing_table.map((b) => (
                    <div key={b.bucket} className="rounded-lg bg-slate-50 px-2.5 py-1.5 flex justify-between">
                      <span className="text-slate-600">{b.bucket}</span>
                      <span className="font-bold tabular-nums text-slate-900">{b.count} ({b.amount})</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">Rule-Learning Proposals (L1)</div>
                <div className="space-y-1">
                  {goldenResult.rule_change_requests.map((r) => (
                    <div key={r.id} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700">
                      <span className="font-mono font-bold text-[#010066]">{r.id}</span>: {r.rule} (+{r.extra_matches} matches, {r.false_matches} false)
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-emerald-700 hover:underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex max-w-full items-center gap-1 overflow-x-auto p-1 rounded-xl bg-slate-200/70 w-fit">
        {([
          ['exceptions', 'Exception Queue'],
          ['transactions', 'Transaction Monitoring'],
          ['branches', 'Branch Profitability'],
          ['branch_ops', 'Branch Ops (1.7)'],
          ['payment_intel', 'Payment Intel (1.8)'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => selectSubTab(key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === key ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 5 KPI Summary Cards strictly matching mockup */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Exceptions', value: String(openList.length), sub: 'Open / in review', color: 'text-[#C83D4B]', bg: 'bg-rose-50', icon: AlertCircle },
          { label: 'Total Amount', value: `$${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sub: `Across ${openList.length} items`, color: 'text-[#1A2499]', bg: 'bg-sky-50', icon: DollarSign },
          { label: 'High Priority', value: String(highCount), sub: '≥ $5,000', color: 'text-[#C83D4B]', bg: 'bg-rose-50', icon: Flag },
          { label: 'Medium Priority', value: String(medCount), sub: '$1,000 – $5,000', color: 'text-[#D99A25]', bg: 'bg-amber-50', icon: Flag },
          { label: 'Approved / Matched', value: String(resolvedCount), sub: 'Signed off this session', color: 'text-[#16845B]', bg: 'bg-emerald-50', icon: CheckCircle2 },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
                <div className={`text-xl font-bold tabular-nums mt-1 ${k.color}`}>{k.value}</div>
                <div className="text-[11px] text-slate-400 mt-1">{k.sub}</div>
              </div>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${k.bg} ${k.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {subTab === 'exceptions' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-[#010066]">{filtered.length} exceptions</div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search reference or channel..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'All' | 'High' | 'Medium' | 'Low')}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 cursor-pointer"
              >
                <option value="All">All Priorities</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Priority</th>
                  <th className="py-2.5 px-3 font-semibold">Date</th>
                  <th className="py-2.5 px-3 font-semibold">Bank Description</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-3 font-semibold">Suggested Ledger Match</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Confidence</th>
                  <th className="py-2.5 px-3 font-semibold">Reason &amp; Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((exc) => (
                  <tr key={exc.id} className="hover:bg-slate-50/70">
                    <td className={`py-3 px-4 font-semibold whitespace-nowrap ${
                      exc.priority === 'High' ? 'text-[#C83D4B]' : exc.priority === 'Medium' ? 'text-[#D99A25]' : 'text-slate-600'
                    }`}>
                      {exc.priority}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-slate-500 whitespace-nowrap">{exc.date}</td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="font-semibold text-[#111633]">{exc.description}</div>
                      <div className="text-[11px] text-slate-400">Ref: {exc.ref} · {exc.channel}</div>
                    </td>
                    <td className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                      exc.type === 'credit' ? 'text-[#16845B]' : 'text-[#111633]'
                    }`}>
                      {exc.type === 'credit' ? `$${exc.amount.toLocaleString()} CR` : `($${exc.amount.toLocaleString()})`}
                    </td>
                    <td className="py-3 px-3 min-w-[180px]">
                      <div className="font-medium text-[#1A2499]">{exc.suggestedMatchTitle}</div>
                      <div className="text-[11px] text-slate-400">{exc.suggestedMatchMeta}</div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <ConfidenceRing value={exc.matchConfidence} />
                    </td>
                    <td className="py-3 px-3 min-w-[160px]">
                      <div className="font-medium text-slate-800">{exc.reason}</div>
                      <div className="text-[11px] text-slate-500">{exc.status} · {exc.reasonDetail}</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedExc(exc)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#1A2499] hover:text-[#1A2499] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'transactions' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Time</th>
                <th className="py-2.5 px-3 font-semibold">Reference</th>
                <th className="py-2.5 px-3 font-semibold">Channel</th>
                <th className="py-2.5 px-3 font-semibold">Branch</th>
                <th className="py-2.5 px-3 font-semibold">Counterparty</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                <th className="py-2.5 px-4 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.transactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-slate-500">{t.timestamp}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{t.reference}</td>
                  <td className="py-2.5 px-3 font-medium text-[#010066]">{t.channel}</td>
                  <td className="py-2.5 px-3 text-slate-600">{t.branch}</td>
                  <td className="py-2.5 px-3 text-slate-600">{t.counterparty}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{t.currency} {t.amount.toLocaleString()}</td>
                  <td className={`py-2.5 px-4 text-right font-semibold ${
                    t.status === 'Completed' ? 'text-[#16845B]' : t.status === 'Failed' || t.status === 'Flagged' ? 'text-[#C83D4B]' : 'text-[#D99A25]'
                  }`}>
                    {t.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'branches' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Branch</th>
                <th className="py-2.5 px-3 font-semibold">Region</th>
                <th className="py-2.5 px-3 font-semibold text-right">ROE %</th>
                <th className="py-2.5 px-3 font-semibold text-right">Revenue (ETB M)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Deposits (ETB M)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Default %</th>
                <th className="py-2.5 px-4 font-semibold text-right">Efficiency %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.branches.map((b) => (
                <tr key={b.name} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-[#010066]">{b.name}</td>
                  <td className="py-2.5 px-3 text-slate-500">{b.region}</td>
                  <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#16845B]">{b.profitability}%</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{b.revenue.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{b.deposits.toLocaleString()}</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums font-medium ${b.defaultRate > 4 ? 'text-[#C83D4B]' : 'text-slate-700'}`}>{b.defaultRate}%</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold">{b.efficiency}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'branch_ops' && (
        <div className="space-y-4">
          {loadingExpanded && !branchOps ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading expanded Branch Operations telemetry...</div>
          ) : branchOps && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 overflow-x-auto">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#010066]">Peer Groups &amp; Stability ({branchOps.label})</h3>
                    <span className="text-[11px] text-slate-500">Includes UNCLASSIFIED</span>
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-4">Peer Group</th>
                        <th className="py-2 px-3 text-right">Branches</th>
                        <th className="py-2 px-3 text-right">Stability</th>
                        <th className="py-2 px-3 text-right">Med Tx/hr</th>
                        <th className="py-2 px-4 text-right">Exc / 1k</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {branchOps.peer_groups.map((pg) => (
                        <tr key={pg.id}>
                          <td className="py-2 px-4 font-mono font-semibold text-[#010066]">{pg.id}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{pg.size}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{pg.stability ? pg.stability.toFixed(2) : '—'}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{pg.median_tx_per_hr || '—'}</td>
                          <td className="py-2 px-4 text-right tabular-nums">{pg.median_exception_per_1k || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#010066]">Aggregate Control Health</h3>
                    <span className="text-[11px] font-semibold text-emerald-700">No individual staff ranking</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {branchOps.control_health_aggregate.map((c) => (
                      <div key={c.indicator} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <div>
                          <div className="font-semibold text-slate-800">{c.indicator}</div>
                          <div className="text-[11px] text-slate-500">Threshold: {c.threshold}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold tabular-nums text-[#010066]">{c.value}</div>
                          <div className={`text-[11px] font-medium ${c.status.includes('Escalated') ? 'text-[#C83D4B]' : c.status === 'Watchlist' ? 'text-[#D99A25]' : 'text-[#16845B]'}`}>{c.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-[#010066]">Robust Z-Score Branch Outliers</h3>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4">Branch / Peer</th>
                      <th className="py-2 px-3">Metric</th>
                      <th className="py-2 px-3 text-right">Observed vs Median</th>
                      <th className="py-2 px-3 text-right">Robust Z</th>
                      <th className="py-2 px-4">Drivers &amp; Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {branchOps.outliers.map((o) => (
                      <tr key={o.branch}>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[#010066]">{o.branch}</div>
                          <div className="font-mono text-[10px] text-slate-500">{o.peer_group}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{o.metric}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{o.value} vs {o.peer_median}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#C83D4B]">{o.robust_z}σ</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div>{o.drivers.join(' · ')}</div>
                          <div className="font-semibold text-[#1A2499] mt-0.5">{o.action}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#010066]">Assisted-Transaction 3-Question Safety Prompt</h3>
                      <p className="text-[11px] text-slate-500">{branchOps.assisted_prompt_policy.note}</p>
                    </div>
                    <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
                      <button type="button" onClick={() => setPromptLang('en')} className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${promptLang === 'en' ? 'bg-white text-[#010066]' : 'text-slate-600'}`}>EN</button>
                      <button type="button" onClick={() => setPromptLang('am')} className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${promptLang === 'am' ? 'bg-white text-[#010066]' : 'text-slate-600'}`}>AM</button>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    {branchOps.assisted_prompt_policy.questions[promptLang].map((q, idx) => (
                      <div key={q} className="rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2 text-slate-800">
                        <span className="font-bold text-[#1A2499]">Q{idx + 1}:</span> {q}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-600">
                    <span>Prompts shown: <strong className="tabular-nums text-[#010066]">{branchOps.assisted_prompt_policy.stats.prompts_shown}</strong></span>
                    <span>Interventions accepted: <strong className="tabular-nums text-[#16845B]">{branchOps.assisted_prompt_policy.stats.accepted_interventions}</strong></span>
                    <span>Est. loss prevented: <strong className="tabular-nums text-[#16845B]">ETB {branchOps.assisted_prompt_policy.stats.est_losses_prevented_etb}</strong></span>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#010066]">ATM Card-Swap Clusters</h3>
                    <span className="font-mono text-[10px] text-[#010066]">publishes atm.risk_cluster</span>
                  </div>
                  {branchOps.atm_clusters.map((a) => (
                    <div key={a.atm_id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold text-[#010066]">
                        <span className="font-mono">{a.atm_id}</span>
                        <span className="text-[#C83D4B] tabular-nums">{a.card_retained_48h} retained / {a.victim_reports} reports</span>
                      </div>
                      <div className="text-[11px] text-slate-600">{a.branch} — {a.recommendation}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'payment_intel' && (
        <div className="space-y-4">
          {loadingExpanded && !paymentIntel ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading Payment Intelligence (1.8) telemetry...</div>
          ) : paymentIntel && (
            <>
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#010066]">Multi-Rail Settlement Funnel ({paymentIntel.label})</h3>
                  <div className="flex flex-wrap gap-4 text-[11px]">
                    <span className="text-slate-600">Payee Name Verification: <strong className="tabular-nums text-[#16845B]">{paymentIntel.payee_name_verification_coverage_pct}%</strong></span>
                    <span className="text-slate-600">Unmapped Codes: <strong className="tabular-nums text-[#1A2499]">{paymentIntel.unmapped_code_count} ({paymentIntel.unmapped_rate_pct}% · target &lt;1%)</strong></span>
                  </div>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4">Rail</th>
                      <th className="py-2 px-3 text-right">Initiated</th>
                      <th className="py-2 px-3 text-right">Authorised</th>
                      <th className="py-2 px-3 text-right">Posted</th>
                      <th className="py-2 px-3 text-right">Settled</th>
                      <th className="py-2 px-3 text-right">timeout_unknown</th>
                      <th className="py-2 px-4 text-right">p95 Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paymentIntel.funnel.map((f) => (
                      <tr key={f.rail}>
                        <td className="py-2 px-4 font-semibold text-[#010066]">{f.rail}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{f.initiated.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{f.authorised.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{f.posted.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-[#16845B] font-semibold">{f.settled.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-bold text-[#D99A25]">{f.timeout_unknown}</td>
                        <td className="py-2 px-4 text-right tabular-nums text-slate-600">{f.p95_ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#010066]">Closed G3 Failure Taxonomy (No Default to customer_error)</h3>
                    <div className="mt-1.5 font-mono text-[10px] text-slate-600 bg-slate-50 rounded-lg p-2.5">
                      {paymentIntel.taxonomy_closed_enum.join(' | ')}
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {paymentIntel.validated_events.map((ev) => (
                      <div key={ev.raw_code} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-1.5">
                        <span className="font-mono text-slate-700">{ev.rail} · {ev.raw_code}</span>
                        <span className={`font-mono text-[11px] font-bold ${ev.g3_valid ? 'text-[#16845B]' : 'text-[#C83D4B]'}`}>{ev.mapped}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#010066]">Stuck timeout_unknown Queue</h3>
                    {paymentIntel.stuck_timeout_items.map((s) => (
                      <div key={s.ref} className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-xs">
                        <div className="flex justify-between font-semibold text-[#010066]">
                          <span className="font-mono">{s.ref} ({s.rail})</span>
                          <span className="tabular-nums">{s.amount} · {s.age_min}m</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{s.action}</div>
                      </div>
                    ))}
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-[#010066]">Social-Engineering Payment Patterns</h3>
                      <span className="font-mono text-[10px] text-[#010066]">payment.return_request_pattern</span>
                    </div>
                    {paymentIntel.social_engineering_patterns.map((p) => (
                      <div key={p.type} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div className="flex justify-between font-semibold text-[#010066]">
                          <span>{p.type}</span>
                          <span className="tabular-nums text-[#C83D4B]">{p.count} events</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{p.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Slide-over Review & Maker-Checker Drawer */}
      {selectedExc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full p-6 overflow-y-auto shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-mono text-slate-500">{selectedExc.ref} · {selectedExc.channel}</div>
                <h2 className="text-base font-bold text-[#010066] mt-0.5">{selectedExc.description}</h2>
              </div>
              <button type="button" onClick={() => setSelectedExc(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Amount</span><span className="text-base font-bold tabular-nums">{selectedExc.currency} {selectedExc.amount.toLocaleString()}</span></div>
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Current Status</span><span className="text-base font-bold text-[#1A2499]">{selectedExc.status}</span></div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F4F6FA] border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-[#010066]">Suggested Ledger Match ({selectedExc.matchConfidence}% confidence)</div>
              <div>{selectedExc.suggestedMatchTitle} — {selectedExc.suggestedMatchMeta}</div>
              <div className="text-slate-500">{selectedExc.reason}: {selectedExc.reasonDetail}</div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => analyzeWithAI(selectedExc)}
                className="w-full py-2.5 rounded-xl bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Run Exception Investigator Agent
              </button>

              {selectedExc.aiAnalysis && (
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {selectedExc.aiAnalysis}
                </div>
              )}
            </div>

            <div className="mt-auto pt-4 border-t border-slate-200 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleAction(selectedExc.id, 'approve')}
                className="py-2.5 rounded-xl bg-[#16845B] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Approve Match
              </button>
              <button
                type="button"
                onClick={() => handleAction(selectedExc.id, 'escalate')}
                className="py-2.5 rounded-xl bg-[#D99A25] hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                Escalate
              </button>
              <button
                type="button"
                onClick={() => handleAction(selectedExc.id, 'resolve')}
                className="py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Mark Resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
