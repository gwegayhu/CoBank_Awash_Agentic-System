import { useState } from 'react';
import { FileCheck2, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from 'recharts';
import type { CreditSpreadResponse, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

function rateHeatColor(rate: number): string {
  if (rate >= 5.0) return 'bg-red-600/85 text-white';
  if (rate >= 4.0) return 'bg-amber-600/85 text-white';
  if (rate >= 3.0) return 'bg-lime-600/80 text-white';
  return 'bg-emerald-600/80 text-white';
}

export function CreditView({
  snapshot,
  onAuditRefresh,
}: {
  snapshot: PlatformSnapshot;
  onAuditRefresh: () => void;
}) {
  const { credit } = snapshot;
  const [viewMode, setViewMode] = useState<'overview' | 'profiles' | 'document'>('overview');
  const [sectorFilter, setSectorFilter] = useState('All');
  const [regionFilter, setRegionFilter] = useState('All');

  const [borrowerName, setBorrowerName] = useState('Abyssinia Logistics PLC');
  const [docText, setDocText] = useState(
    'Annual Revenue: ETB 240M. EBITDA: ETB 46M. Total Existing Debt: ETB 92M. Requested Facility: ETB 55M Working Capital. Collateral Offered: Commercial warehouse valued at ETB 88M. Debt-to-Income / DSCR notes: projected DTI 48%, FY25 cash flow positive.'
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [spreadInputs, setSpreadInputs] = useState({
    currentAssets: 120,
    currentLiabilities: 80,
    inventory: 25,
    totalAssets: 310,
    totalLiabilities: 170,
    totalEquity: 140,
    revenue: 240,
    ebitda: 46,
    debtService: 28,
    totalDebt: 147,
    loanAmount: 55,
    collateralValue: 88,
    borrowerExposurePct: 18.5,
  });
  const [spreadResult, setSpreadResult] = useState<CreditSpreadResponse | null>(null);
  const [runningSpread, setRunningSpread] = useState(false);

  const filteredBorrowers = credit.borrowers.filter(
    (b) =>
      (sectorFilter === 'All' || b.sector === sectorFilter) &&
      (regionFilter === 'All' || b.region === regionFilter)
  );

  async function runDocumentAssessment() {
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiFetch<{ report: string }>('/api/credit/analyze-document', {
        method: 'POST',
        body: JSON.stringify({ borrowerName, documentText: docText }),
      });
      setAiReport(res.report);
      onAuditRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run credit assessment.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function runDeterministicSpread() {
    setRunningSpread(true);
    setError(null);
    try {
      const res = await apiFetch<{ spread: CreditSpreadResponse }>('/api/credit/spread', {
        method: 'POST',
        body: JSON.stringify({ borrowerName, ...spreadInputs }),
      });
      setSpreadResult(res.spread);
      onAuditRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate deterministic spread.');
    } finally {
      setRunningSpread(false);
    }
  }

  return (
    <div className="rounded-xl bg-[#060942] text-slate-100 p-4 sm:p-5 border border-slate-800 space-y-4">
      <PageHeader
        variant="hero"
        title="Credit Risk & Lending Intelligence"
        subtitle="Portfolio analytics, default probability grading (A–G), and AI-assisted credit memo review"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5 bg-white/10 border border-white/20 backdrop-blur-xs p-1 rounded-xl">
            {([
              ['overview', 'Portfolio Overview'],
              ['profiles', 'Borrower Risk Profiles'],
              ['document', 'Document Assessment'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === key ? 'bg-[#F69139] text-[#040633]' : 'text-white/85 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <DynamicIfrrPanel
        domain="credit"
        theme="dark"
        scope={{ sector: sectorFilter, region: regionFilter }}
        onProposalCreated={() => onAuditRefresh()}
      />

      {/* 6 KPI Tiles strictly matching dark mockup */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {[
          { label: 'Total Loans', value: credit.totalLoans.toLocaleString() },
          { label: 'AUM', value: `ETB ${credit.aumETBB}B` },
          { label: 'Avg Loan Value', value: `$${credit.avgLoanValue.toLocaleString()}` },
          { label: 'Avg Interest Rate', value: `${credit.avgInterestRate}%` },
          { label: 'Average DTI', value: `${credit.avgDTI}%` },
          { label: 'NPL Ratio', value: `${credit.nplRatio}%` },
        ].map((k) => (
          <div key={k.label} className="rounded-xl bg-[#0B105C] border border-slate-700/80 px-3 py-4 text-center">
            <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{k.value}</div>
            <div className="text-[11px] text-slate-400 mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      {viewMode === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left column charts */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4">
              <h2 className="text-xs font-semibold text-slate-200 mb-3">AUM &amp; Avg Interest Rate by Loan Type</h2>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={credit.byLoanType} margin={{ top: 6, right: 6, left: -18, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="type" tick={{ fontSize: 9.5, fill: '#94A3B8' }} angle={-22} textAnchor="end" interval={0} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#94A3B8' }} domain={[10, 18]} />
                    <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid #334155', fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="aumM" name="AUM (M)" fill="#F97316" radius={[3, 3, 0, 0]} barSize={20} />
                    <Line yAxisId="right" type="monotone" dataKey="rate" name="Avg Rate %" stroke="#38BDF8" strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4">
              <h2 className="text-xs font-semibold text-slate-200 mb-2">Portfolio by IFRS 9 Stage</h2>
              <div className="flex items-center gap-4">
                <div className="w-36 h-36 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={credit.educationSplit} dataKey="value" innerRadius={38} outerRadius={58} paddingAngle={2}>
                        {credit.educationSplit.map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid #334155', fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {credit.educationSplit.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-slate-300">{item.name}</span>
                      <span className="font-bold text-white tabular-nums ml-auto">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Center Heat-Shaded Regional Matrix Table */}
          <div className="lg:col-span-4 rounded-xl bg-[#0B105C] border border-slate-800 p-4 overflow-x-auto">
            <h2 className="text-xs font-semibold text-slate-200 mb-3">Regional Portfolio Matrix</h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="py-1.5 text-left font-medium">City / Hub</th>
                  <th className="py-1.5 text-right font-medium">Loans</th>
                  <th className="py-1.5 text-right font-medium">Default %</th>
                  <th className="py-1.5 text-right font-medium">AUM (M)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {credit.regionalTable.map((row) => (
                  <tr key={row.city}>
                    <td className="py-2 pr-2 font-medium text-slate-200">
                      {row.city}
                      <span className="block text-[10px] text-slate-500">{row.region}</span>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums bg-emerald-900/35 text-emerald-100">
                      {row.totalLoans.toLocaleString()}
                    </td>
                    <td className={`py-2 px-2 text-right font-semibold tabular-nums ${rateHeatColor(row.defaultRate)}`}>
                      {row.defaultRate.toFixed(2)}%
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums font-semibold bg-amber-900/30 text-amber-100">
                      ETB {row.aumM.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right column charts */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4">
              <h2 className="text-xs font-semibold text-slate-200 mb-3">AUM by Regional Corridor</h2>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={credit.regionalTable.slice(0, 5)}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                  >
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis type="category" dataKey="city" tick={{ fontSize: 10, fill: '#E2E8F0' }} width={64} />
                    <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid #334155', fontSize: 11 }} />
                    <Bar dataKey="aumM" name="AUM (ETB M)" fill="#F97316" radius={[0, 4, 4, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4">
              <h2 className="text-xs font-semibold text-slate-200 mb-3">AUM &amp; Default Rate % by Loan Grade</h2>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={credit.byGrade} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="grade" tick={{ fontSize: 10.5, fill: '#E2E8F0' }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid #334155', fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="aumM" name="AUM (M)" fill="#F97316" radius={[3, 3, 0, 0]} barSize={18} />
                    <Line yAxisId="right" type="monotone" dataKey="defaultRate" name="Default Rate %" stroke="#38BDF8" strokeWidth={2.2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'profiles' && (
        <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap gap-3">
            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="text-xs bg-[#060942] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
            >
              <option value="All">All Sectors</option>
              <option value="Agriculture">Agriculture</option>
              <option value="Manufacturing">Manufacturing</option>
              <option value="Trade Finance">Trade Finance</option>
              <option value="Real Estate">Real Estate</option>
              <option value="SME Working Cap">SME Working Cap</option>
            </select>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="text-xs bg-[#060942] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
            >
              <option value="All">All Regions</option>
              <option value="Addis Ababa">Addis Ababa</option>
              <option value="Oromia">Oromia</option>
              <option value="Sidama">Sidama</option>
              <option value="Amhara">Amhara</option>
              <option value="Dire Dawa">Dire Dawa</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 border-b border-slate-700">
                <tr>
                  <th className="py-2 text-left">Loan ID</th>
                  <th className="py-2 text-left">Borrower</th>
                  <th className="py-2 text-left">Sector</th>
                  <th className="py-2 text-center">Grade</th>
                  <th className="py-2 text-right">Amount (ETB)</th>
                  <th className="py-2 text-right">DTI %</th>
                  <th className="py-2 text-right">Collateral</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredBorrowers.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 font-mono text-slate-400">{b.id}</td>
                    <td className="py-2.5 font-semibold text-white">{b.name}</td>
                    <td className="py-2.5 text-slate-300">{b.sector}</td>
                    <td className="py-2.5 text-center font-bold text-amber-300">{b.grade}</td>
                    <td className="py-2.5 text-right tabular-nums text-white">{(b.amountETB / 1_000_000).toFixed(1)}M</td>
                    <td className="py-2.5 text-right tabular-nums text-slate-300">{b.dti}%</td>
                    <td className={`py-2.5 text-right tabular-nums font-medium ${b.collateralRatio < 1.15 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {b.collateralRatio.toFixed(2)}x
                    </td>
                    <td className="py-2.5 text-right font-medium text-sky-300">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === 'document' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#F97316]" />
                Structured Financial Spread &amp; CP-4.2 Policy Check (ETB M)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                {([
                  ['currentAssets', 'Current Assets'],
                  ['currentLiabilities', 'Current Liab.'],
                  ['inventory', 'Inventory'],
                  ['totalAssets', 'Total Assets'],
                  ['totalLiabilities', 'Total Liab.'],
                  ['totalEquity', 'Total Equity'],
                  ['revenue', 'Revenue'],
                  ['ebitda', 'EBITDA'],
                  ['debtService', 'Debt Service'],
                  ['totalDebt', 'Total Debt'],
                  ['loanAmount', 'Loan Request'],
                  ['collateralValue', 'Collateral Val'],
                  ['borrowerExposurePct', 'Exposure %'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="text-slate-400">
                    {label}
                    <input
                      type="number"
                      step="0.1"
                      value={spreadInputs[key]}
                      onChange={(e) => setSpreadInputs((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                      className="mt-0.5 w-full rounded bg-[#060942] border border-slate-700 px-2 py-1 text-xs font-semibold tabular-nums text-white"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={runningSpread}
                onClick={runDeterministicSpread}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#38BDF8] hover:bg-sky-400 text-[#060942] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {runningSpread && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Run Deterministic Spread &amp; Clause Check</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white">Deterministic Ratios &amp; Clause Evaluation</h2>
              {!spreadResult ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500 text-center px-6">
                  Run the deterministic engine to verify balance-sheet footing, compute exact BigInt ratios, and evaluate Enterprise Credit Policy CP-4.2 clause by clause.
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  {spreadResult.footing_checks.map((f) => (
                    <div key={f.name} className={`rounded-lg border px-3 py-1.5 ${f.passed ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-200' : 'border-rose-700/60 bg-rose-950/40 text-rose-200'}`}>
                      <span className="font-bold">{f.passed ? 'FOOTING OK' : 'FOOTING FAIL'}:</span> {f.detail}
                    </div>
                  ))}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {spreadResult.ratios.map((r) => (
                      <div key={r.key} className="rounded-lg bg-[#060942] border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">{r.label}</div>
                        <div className="text-sm font-bold tabular-nums text-white">{r.value}</div>
                        <div className="text-[9.5px] text-slate-500 truncate" title={r.formula}>{r.formula}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {spreadResult.clauses.map((c) => (
                      <div key={c.clause_id} className="flex items-center justify-between gap-2 rounded bg-[#060942] px-2.5 py-1.5 text-[11px]">
                        <div className="min-w-0 truncate">
                          <span className="font-mono text-sky-400">{c.clause_id}</span>{' '}
                          <span className="text-slate-300">{c.rule}</span>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <span className="tabular-nums text-slate-400">{c.observed} ({c.threshold})</span>
                          <span className={`font-bold ${c.status === 'PASS' ? 'text-emerald-400' : c.status === 'EXCEPTION' ? 'text-amber-400' : 'text-rose-400'}`}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-semibold text-amber-200">
                    {spreadResult.overall_recommendation}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#F97316]" />
                AI Borrower Financial Statement Assessment
              </h2>
              <p className="text-xs text-slate-400">
                Paste extracted borrower financial figures or loan memo details. Final approvals remain under Credit Committee authority.
              </p>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Borrower Name</label>
                <input
                  type="text"
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  className="w-full rounded-lg bg-[#060942] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Financial Statement Excerpt</label>
                <textarea
                  rows={5}
                  value={docText}
                  onChange={(e) => setDocText(e.target.value)}
                  className="w-full rounded-lg bg-[#060942] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
              {error && <div className="text-xs text-rose-400">{error}</div>}
              <button
                type="button"
                disabled={analyzing}
                onClick={runDocumentAssessment}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {analyzing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Run Credit Assessment Agent</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#0B105C] border border-slate-800 p-4">
              <h2 className="text-sm font-semibold text-white mb-2">Policy Evaluation Memo</h2>
              {aiReport ? (
                <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap bg-[#060942] p-3.5 rounded-lg border border-slate-700/80">
                  {aiReport}
                </div>
              ) : (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500 text-center px-6">
                  Run the assessment agent to draft a structured Credit Committee narrative memo.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
