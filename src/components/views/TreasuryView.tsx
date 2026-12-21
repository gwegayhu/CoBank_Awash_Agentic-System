import { useEffect, useState } from 'react';
import { Wallet, Banknote, ArrowLeftRight, TrendingUp, Globe2, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
} from 'recharts';
import type { LiquidityLadderResponse, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

export function TreasuryView({ snapshot }: { snapshot: PlatformSnapshot }) {
  const { treasury } = snapshot;
  const [stressPct, setStressPct] = useState(0);
  const [ladder, setLadder] = useState<LiquidityLadderResponse | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch<{ ladder: LiquidityLadderResponse }>(`/api/treasury/ladder?stress=${stressPct}`)
        .then((res) => setLadder(res.ladder))
        .catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [stressPct]);

  const kpis = [
    { label: 'Global Cash Position', value: `$${treasury.globalCashUSD.toFixed(2)}B`, sub: 'Total Across All Currencies', delta: '+8.6% vs last month', icon: Wallet },
    { label: 'Available Cash', value: `$${treasury.availableCashUSD.toFixed(2)}B`, sub: 'Immediately Available', delta: '+11.3% vs last month', icon: Banknote },
    { label: 'Intra-day Liquidity', value: `$${(treasury.intradayLiquidityUSD * 1000).toFixed(0)}M`, sub: 'From Sweeps & Pools', delta: '+15.7% vs last month', icon: ArrowLeftRight },
    { label: '7-Day Forecast', value: `$${treasury.forecast7dUSD.toFixed(2)}B`, sub: 'Projected Ending Balance', delta: '+6.2% vs last month', icon: TrendingUp },
    { label: 'Active Entities', value: String(treasury.entitiesCount), sub: 'Across 12 Corridors', delta: '2 new vs last month', icon: Globe2 },
  ];

  const utilRadius = 46;
  const utilCirc = 2 * Math.PI * utilRadius;
  const utilOffset = utilCirc - 0.87 * utilCirc;

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Treasury Dashboard"
        subtitle="Real-time liquidity, Nostro cash pooling, 7-day forecast confidence, and FX exposure monitoring"
        rightSlot={
          <div className="flex items-center gap-2 text-xs text-white">
            <span className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 backdrop-blur-xs font-medium">USD Equivalent</span>
            <span className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 backdrop-blur-xs font-medium tabular-nums">Dec 20, 2026</span>
          </div>
        }
      />

      <DynamicIfrrPanel domain="treasury" scope={{ stress: String(stressPct) }} />

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#F1EEFF] text-[#F69139] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
                <div className="text-2xl font-bold text-[#010066] tabular-nums tracking-tight leading-tight mt-0.5">{k.value}</div>
                <div className="text-[11px] text-slate-500 mt-1">{k.sub}</div>
                <div className="text-[11px] font-medium text-[#16845B] mt-1">{k.delta}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 2: Currency Donut + Cash Forecast + Top Entities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Global Cash Position by Currency</h2>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-36 h-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={treasury.currencyMix} dataKey="valueUSD" innerRadius={44} outerRadius={64} paddingAngle={1.5}>
                    {treasury.currencyMix.map((c) => (
                      <Cell key={c.code} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => [`$${val}B`, 'Balance']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-base font-bold text-[#010066] tabular-nums">${treasury.globalCashUSD}B</span>
                <span className="text-[10px] text-slate-500">Total</span>
              </div>
            </div>
            <div className="w-full space-y-1.5 text-xs">
              {treasury.currencyMix.map((c) => (
                <div key={c.code} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="truncate text-slate-700 font-medium">{c.code}</span>
                  </span>
                  <span className="tabular-nums text-slate-900 font-semibold">${c.valueUSD.toFixed(2)}B</span>
                  <span className="tabular-nums text-slate-400 w-10 text-right">{c.share}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Cash Forecast (Next 7 Days)</h2>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={treasury.cashForecast} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                <XAxis dataKey="day" tick={{ fontSize: 10.5, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[1.5, 3.3]} tick={{ fontSize: 10.5, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => [`$${val}B`, '']} />
                <Area type="monotone" dataKey="high" name="90% Upper" stroke="transparent" fill="#F69139" fillOpacity={0.12} />
                <Line type="monotone" dataKey="low" name="90% Lower" stroke="#FDB069" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="projected" name="Projected Balance" stroke="#F69139" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Top Entities by Cash Balance</h2>
          <div className="space-y-3 text-xs">
            {treasury.topEntities.map((e) => (
              <div key={e.name}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-slate-800 truncate">{e.name}</span>
                  <span className="text-slate-400 text-[11px]">{e.currency}</span>
                  <span className="font-bold text-[#010066] tabular-nums">${e.balanceUSD}M</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#F69139] to-[#F69139]" style={{ width: `${e.share}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Countries + Sweep & Pooling + FX Exposure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Cash Position by Corridor</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {treasury.countries.map((c) => (
              <div key={c.country} className="py-2 flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700 truncate">{c.country}</span>
                <span className="tabular-nums font-semibold text-[#010066]">${c.balanceUSD.toFixed(2)}B</span>
                <span className="tabular-nums text-slate-500 w-10 text-right">{c.share}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
          <h2 className="text-sm font-bold text-[#010066] mb-2">Sweep &amp; Pooling Overview</h2>
          <div className="flex items-center gap-5 my-2">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                <circle cx="55" cy="55" r={utilRadius} fill="none" stroke="#EDE9FE" strokeWidth="10" />
                <circle cx="55" cy="55" r={utilRadius} fill="none" stroke="#F69139" strokeWidth="10" strokeLinecap="round" strokeDasharray={utilCirc} strokeDashoffset={utilOffset} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-[#010066] tabular-nums">87%</span>
                <span className="text-[10px] text-slate-500">Utilization</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Swept Today</span><span className="font-bold tabular-nums">$720M</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Pooled Balance</span><span className="font-bold tabular-nums">$1.45B</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Accounts in Pool</span><span className="font-bold tabular-nums">128</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Trapped Cash Saved</span><span className="font-bold tabular-nums text-[#16845B]">$135M</span></div>
            </div>
          </div>
          <div className="bg-[#FFF4EA] text-[#9A4A0B] text-[11px] font-medium px-3 py-2 rounded-lg flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            Capital efficiency improved by 15.7% vs last month.
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">FX Exposure Summary</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {treasury.fxExposure.map((fx) => {
              const sData = fx.trend.map((v, i) => ({ i, v }));
              return (
                <div key={fx.currency} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800">{fx.currency}</span>
                    {fx.breached && <span className="ml-1.5 text-[10px] font-semibold text-[#C83D4B]">Limit 112%</span>}
                  </div>
                  <span className="tabular-nums font-semibold text-[#010066]">${fx.exposureUSD}M</span>
                  <span className="tabular-nums text-slate-500 w-10 text-right">{fx.share}%</span>
                  <div className="w-16 h-6 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sData}>
                        <Line type="monotone" dataKey="v" stroke={fx.breached ? '#C83D4B' : '#16845B'} strokeWidth={1.8} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 4: Recent Transfers + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 overflow-x-auto">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Recent Treasury Transfers</h2>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Entity</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Currency</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {treasury.recentTransfers.map((tr, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 tabular-nums text-slate-500">{tr.date}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{tr.entity}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{tr.type}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-600">{tr.currency}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#010066]">{tr.amount}</td>
                  <td className="py-2.5 text-right text-[#16845B] font-medium">{tr.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Treasury Alerts</h2>
          <div className="space-y-3">
            {treasury.alerts.map((al, i) => {
              const Icon = al.severity === 'danger' ? AlertTriangle : al.severity === 'warning' ? AlertTriangle : Info;
              const cls = al.severity === 'danger' ? 'text-[#C83D4B]' : al.severity === 'warning' ? 'text-[#D99A25]' : 'text-[#1A2499]';
              return (
                <div key={i} className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0">
                  <div className="flex items-start gap-2.5">
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cls}`} />
                    <div>
                      <div className="text-xs font-semibold text-[#111633]">{al.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{al.detail}</div>
                    </div>
                  </div>
                  <span className="text-[10.5px] text-slate-400 whitespace-nowrap shrink-0">{al.time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 5: Multi-Horizon Liquidity Forecast Ladder (Volume 3) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#010066]">Multi-Horizon Liquidity Ladder (Intraday · T+7 · T+30 · T+90)</h2>
            <p className="text-xs text-slate-500">
              P10 / P50 / P90 cash trajectory under deposit outflow stress (publishes <span className="font-mono">liquidity.warning</span> signal if stressed LCR &lt; 105%)
            </p>
          </div>
          <div className="flex items-center gap-4">
            <label className="text-xs font-medium text-slate-600 flex items-center gap-2">
              Outflow Stress: <span className="font-bold tabular-nums text-[#010066] w-9">{stressPct}%</span>
              <input
                type="range"
                min={0}
                max={40}
                step={5}
                value={stressPct}
                onChange={(e) => setStressPct(Number(e.target.value))}
                className="w-28 accent-[#F69139]"
              />
            </label>
            {ladder && (
              <div className="flex items-center gap-3 text-xs">
                <span className={`font-bold tabular-nums ${ladder.breach ? 'text-[#C83D4B]' : 'text-[#16845B]'}`}>
                  Stressed LCR: {ladder.stressed_lcr}%
                </span>
                <span className="text-slate-600 tabular-nums">
                  Survival: <strong>{ladder.survival_days}d</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {ladder && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={ladder.buckets} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                  <XAxis dataKey="horizon" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => [`$${val}B`, '']} />
                  <Area type="monotone" dataKey="p90" name="P90 Upside" stroke="transparent" fill="#F69139" fillOpacity={0.12} />
                  <Line type="monotone" dataKey="p10" name="P10 Stress" stroke="#C83D4B" strokeDasharray="4 4" strokeWidth={1.6} dot={false} />
                  <Line type="monotone" dataKey="p50" name="P50 Expected" stroke="#010066" strokeWidth={2.4} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="lg:col-span-5 space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Quantified Mitigation Options (Maker-Checker)</div>
              {ladder.mitigation_options.map((m) => (
                <div key={m.action} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="font-semibold text-[#010066]">{m.action}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
                    <span className="font-bold text-[#16845B]">{m.impact_lcr} LCR</span>
                    <span>Cost: {m.cost_bps}</span>
                    <span>{m.approval}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
