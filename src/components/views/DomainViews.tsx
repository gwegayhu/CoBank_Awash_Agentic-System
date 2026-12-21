import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp, ShieldAlert, Lightbulb, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import type { NavRoute, PlatformSnapshot } from '../../types/banking';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

export function FinancialView({ snapshot }: { snapshot: PlatformSnapshot }) {
  const { financial, branches } = snapshot;

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Financial Intelligence & Profitability"
        subtitle="Net interest income, operating expenses, budget vs actual variances, and branch/product ROE margins"
      />

      <DynamicIfrrPanel domain="financial" />

      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
        {[
          { label: 'Net Interest Income', value: `ETB ${financial.niiETBB}B`, sub: '+9.4% YoY' },
          { label: 'Non-Interest Income', value: `ETB ${financial.nonInterestIncomeETBB}B`, sub: 'FX & LC fees' },
          { label: 'Operating Expenses', value: `ETB ${financial.operatingExpenseETBB}B`, sub: 'Within ceiling' },
          { label: 'Cost-to-Income Ratio', value: `${financial.costToIncomeRatio}%`, sub: 'Target < 52%' },
          { label: 'Next Qtr Forecast', value: `ETB ${financial.forecastNextQtrETBB}B`, sub: `+${financial.budgetVariancePct}% vs plan` },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
            <div className="text-xl font-bold text-[#010066] tabular-nums mt-1">{k.value}</div>
            <div className="text-[11px] text-[#16845B] mt-1 font-medium">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Budget vs Actual by Business Unit (ETB M)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financial.budgetVsActual} margin={{ top: 8, right: 8, left: -12, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                <XAxis dataKey="unit" tick={{ fontSize: 10.5, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 10.5, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="budgetM" name="Budget (M)" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actualM" name="Actual (M)" fill="#1A2499" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 overflow-x-auto">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Product Profitability Matrix</h2>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 font-semibold">Product Line</th>
                <th className="py-2 text-right font-semibold">Revenue (M)</th>
                <th className="py-2 text-right font-semibold">Cost (M)</th>
                <th className="py-2 text-right font-semibold">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {financial.productProfitability.map((p) => (
                <tr key={p.product}>
                  <td className="py-3 font-semibold text-[#111633]">{p.product}</td>
                  <td className="py-3 text-right tabular-nums">{p.revenueM.toLocaleString()}</td>
                  <td className="py-3 text-right tabular-nums text-slate-500">{p.costM.toLocaleString()}</td>
                  <td className="py-3 text-right font-bold tabular-nums text-[#16845B]">{p.marginPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 overflow-x-auto">
        <h2 className="text-sm font-bold text-[#010066] mb-3">Branch Profitability Ranking (ROE %)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {branches.slice(0, 5).map((b, idx) => (
            <div key={b.name} className="p-3.5 rounded-xl bg-[#F4F6FA] border border-slate-200/80">
              <div className="text-[11px] font-medium text-slate-500">#{idx + 1} · {b.region}</div>
              <div className="text-sm font-bold text-[#010066] mt-0.5">{b.name}</div>
              <div className="text-2xl font-bold text-[#1A2499] tabular-nums mt-2">{b.profitability}%</div>
              <div className="text-[11px] text-slate-500 mt-1">Rev ETB {b.revenue}M · NPL {b.defaultRate}%</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RegulatoryView({ snapshot }: { snapshot: PlatformSnapshot }) {
  const { regulatory } = snapshot;

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Regulatory & Compliance Intelligence"
        subtitle="National Bank of Ethiopia (NBE) directive library, obligations register, and automated filing readiness"
      />

      <DynamicIfrrPanel domain="regulatory" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#010066]">Official NBE Directives Repository</h2>
          <div className="divide-y divide-slate-100">
            {regulatory.directives.map((d) => (
              <div key={d.id} className="py-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#1A2499]">{d.code}</span>
                    <span className="text-xs text-slate-400">· {d.category} · Eff. {d.effectiveDate}</span>
                  </div>
                  <span className={`text-xs font-semibold ${
                    d.status === 'Compliant' ? 'text-[#16845B]' : d.status === 'Action Required' ? 'text-[#C83D4B]' : 'text-[#D99A25]'
                  }`}>
                    {d.status}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#010066]">{d.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{d.summary}</p>
                <div className="text-[11px] text-slate-400">Owner: {d.owner}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#010066]">Regulatory Reporting Calendar</h2>
          <div className="space-y-3">
            {regulatory.calendar.map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#010066]">{item.filing}</span>
                  <span className="text-[11px] font-semibold text-[#1A2499] tabular-nums">{item.readiness}% ready</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{item.authority} · Due {item.dueDate}</div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.status === 'Submitted' ? 'bg-[#16845B]' : 'bg-[#1A2499]'}`}
                    style={{ width: `${item.readiness}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[10.5px] font-medium text-slate-600">{item.status}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StrategicView({
  snapshot,
  onNavigate,
}: {
  snapshot: PlatformSnapshot;
  onNavigate: (route: NavRoute) => void;
}) {
  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Strategic Intelligence & Roadmap"
        subtitle="The Unified Agentic Platform for Intelligent Banking — Orchestrating intelligence, delivering executive outcomes."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#040633] text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <span>Generate Board Briefing</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
        rightSlot={
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              { label: 'Advise', sub: 'Insights' },
              { label: 'Act', sub: 'Automate' },
              { label: 'Optimize', sub: 'Grow' },
            ].map((p) => (
              <div
                key={p.label}
                className="px-4 py-3 rounded-xl bg-white/10 backdrop-blur-xs border border-white/20 min-w-[88px]"
              >
                <div className="text-sm font-bold text-white">{p.label}</div>
                <div className="text-[11px] text-[#DCE1F5]">{p.sub}</div>
              </div>
            ))}
          </div>
        }
      />

      <DynamicIfrrPanel domain="strategic" />

      {/* Mirroring image_5369c6a6.png bottom cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#010066]">Agentic Insights</h2>
          <div className="space-y-3">
            <div className="flex gap-3 items-start">
              <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#16845B] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#010066]">Growth Opportunity</div>
                <p className="text-[11.5px] text-slate-600">Commercial lending demand increased 22% across Bole &amp; Kazanchis hubs.</p>
              </div>
            </div>
            <div className="flex gap-3 items-start">
              <div className="w-9 h-9 rounded-full bg-[#FFF4EA] text-[#C86512] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#010066]">Risk Alert</div>
                <p className="text-[11.5px] text-slate-600">Real estate stage-2 watchlist rose +12%; monitor collateral coverage thresholds.</p>
              </div>
            </div>
            <div className="flex gap-3 items-start">
              <div className="w-9 h-9 rounded-full bg-sky-50 text-[#1A2499] flex items-center justify-center shrink-0">
                <Lightbulb className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#010066]">Action Suggested</div>
                <p className="text-[11.5px] text-slate-600">Rebalance JPY open position to bring exposure back under approved Board cap.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#010066]">Client 360 Spotlight</h2>
            <button type="button" onClick={() => onNavigate('customer')} className="text-xs font-medium text-[#1A2499] hover:underline cursor-pointer">View Profile</button>
          </div>
          <div className="flex items-center gap-4">
            <img
              src="/src/assets/images/promo_bank_temple_1797792767257.jpg"
              alt="Global Horizon Ltd"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#010066]">{snapshot.customers.records[0].name}</div>
              <div className="text-xs text-[#16845B] font-medium">Healthy · Risk Level 1</div>
              <div className="text-xs text-slate-500 mt-1.5">Relationship Value</div>
              <div className="text-lg font-bold tabular-nums text-[#010066]">ETB 42.5M <span className="text-xs text-[#16845B]">↑ 12%</span></div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-slate-100 text-center text-xs">
            <div><span className="text-slate-400 block">Products</span><strong className="text-[#010066]">5</strong></div>
            <div><span className="text-slate-400 block">Alerts</span><strong className="text-[#010066]">0</strong></div>
            <div><span className="text-slate-400 block">Next Review</span><strong className="text-[#010066]">30 days</strong></div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#010066]">Deployment Roadmap</h2>
          <div className="space-y-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#010066]">Phase 1 — Core Intelligence</div>
                <div className="text-[#16845B] text-[11px]">Completed · Operations, Recon, RAG, Cockpit</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1A2499] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#010066]">Phase 2 — Agentic Automation</div>
                <div className="text-[#1A2499] text-[11px]">In Progress · Multi-Agent Tree, AML Graph</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#010066]">Phase 3 — Live Banking Connectors</div>
                <div className="text-slate-500 text-[11px]">Planned · Production T24, EthSwitch &amp; NBE RTGS</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
