import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from 'recharts';
import type { PlatformSnapshot } from '../../types/banking';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

export function RiskView({ snapshot }: { snapshot: PlatformSnapshot }) {
  const { risk } = snapshot;

  const groupColor = (g: 'prime' | 'medium' | 'high') =>
    g === 'prime' ? '#2E8B57' : g === 'medium' ? '#F5A623' : '#DC3545';

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Enterprise Risk Management (ERM) Dashboard"
        subtitle="Credit rating distribution, sovereign & corridor exposures, operational loss shifts (2025 vs 2026), LCR & NSFR"
        rightSlot={
          <div className="flex items-center gap-4 text-xs text-white px-3.5 py-2 rounded-lg bg-white/10 border border-white/20 backdrop-blur-xs">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#A8A29E]" />2025</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#4D9E52]" />2026</span>
          </div>
        }
      />

      <DynamicIfrrPanel domain="risk" />

      {/* Top Row: Exposure by Rating + Sovereign Corridors + OpRisk Loss */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Exposure by Rating (Median Line)</h2>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={risk.exposureByRating} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EEF2F6" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis type="category" dataKey="rating" tick={{ fontSize: 10.5, fill: '#334155' }} width={40} />
                <Tooltip formatter={(val) => [`ETB ${Number(val).toLocaleString()}M`, 'Exposure']} />
                <ReferenceLine x={15000} stroke="#475569" strokeDasharray="4 4" label={{ value: 'Median', position: 'insideTop', fontSize: 10, fill: '#475569' }} />
                <Bar dataKey="amount" radius={[0, 3, 3, 0]} barSize={16}>
                  {risk.exposureByRating.map((entry) => (
                    <Cell key={entry.rating} fill={groupColor(entry.group)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#010066] mb-3">Exposure to Gov&apos;t &amp; Central Banks</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {risk.sovereignExposure.map((s) => {
                const intensity = s.exposureM > 10000 ? 'bg-[#C83D4B]/90 text-white' : s.exposureM > 5000 ? 'bg-[#3B6E9C] text-white' : 'bg-[#6495B8]/25 text-[#010066]';
                return (
                  <div key={s.code} className={`rounded-xl p-3 border border-slate-200/50 ${intensity}`}>
                    <div className="flex items-center justify-between text-[11px] opacity-90">
                      <span className="font-mono font-semibold">{s.code}</span>
                      <span>{s.rating}</span>
                    </div>
                    <div className="text-lg font-bold tabular-nums mt-1">
                      ETB {(s.exposureM / 1000).toFixed(2)}B
                    </div>
                    <div className="text-[10.5px] opacity-85 truncate mt-0.5">{s.region}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-slate-600 mt-3 pt-2 border-t border-slate-100">
            <strong>Concentration Insight:</strong> National Bank of Ethiopia reserve &amp; T-Bill holdings represent the highest sovereign counterparty concentration.
          </p>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-3">Operational Risk % of Loss Amounts</h2>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={risk.opRiskLoss} layout="vertical" margin={{ top: 0, right: 14, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EEF2F6" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
                <YAxis type="category" dataKey="category" tick={{ fontSize: 9.5, fill: '#334155' }} width={115} />
                <Tooltip formatter={(val) => [`${val}%`, 'Share']} />
                <Bar dataKey="y2025" name="2025" fill="#A8A29E" barSize={8} radius={[0, 2, 2, 0]} />
                <Bar dataKey="y2026" name="2026" fill="#4D9E52" barSize={8} radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Liquidity & Collateral + Trading Book + Credit Risk Bubbles + LCR/NSFR */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-2">Liquidity &amp; Collateral</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={risk.liquidityCollateral} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip />
                <Area type="monotone" dataKey="liquidity" stroke="#85B8D9" fill="#B7D6EB" fillOpacity={0.7} />
                <Area type="monotone" dataKey="collateral" stroke="#4D789C" fill="#4D789C" fillOpacity={0.8} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-2">Trading Book Exposure</h2>
          <div className="h-44 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={risk.tradingBook} dataKey="value" innerRadius={42} outerRadius={64} paddingAngle={2}>
                  {risk.tradingBook.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => [`$${val}M`, 'Exposure']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-[10.5px] text-slate-600">
            {risk.tradingBook.map((item) => (
              <span key={item.name} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                {item.name}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-2">Credit Risk Exposure Mix</h2>
          <svg viewBox="0 0 260 175" className="w-full h-44">
            <circle cx="145" cy="78" r="64" fill="#C7D9F2" stroke="#4D789C" strokeWidth="1.5" />
            <text x="145" y="72" textAnchor="middle" className="fill-[#010066] text-[11px] font-semibold">Loans to Customers</text>
            <text x="145" y="90" textAnchor="middle" className="fill-[#010066] text-[13px] font-bold">71.26%</text>

            <circle cx="72" cy="128" r="38" fill="#FBE4CE" stroke="#C07E4E" strokeWidth="1.5" />
            <text x="72" y="124" textAnchor="middle" className="fill-[#78350F] text-[10px] font-semibold">Balances</text>
            <text x="72" y="139" textAnchor="middle" className="fill-[#78350F] text-[11px] font-bold">20.00%</text>

            <circle cx="122" cy="150" r="19" fill="#FED7AA" stroke="#C2410C" strokeWidth="1.2" />
            <text x="122" y="153" textAnchor="middle" className="fill-[#7C2D12] text-[8.5px] font-bold">8.74%</text>
          </svg>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-bold text-[#010066] mb-2">Liquidity Ratios (LCR &amp; NSFR)</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { metric: 'LCR', y2025: risk.ratios.lcr2025, y2026: risk.ratios.lcr2026 },
                  { metric: 'NSFR', y2025: risk.ratios.nsfr2025, y2026: risk.ratios.nsfr2026 },
                ]}
                margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
                <Tooltip formatter={(val) => [`${val}%`, '']} />
                <ReferenceLine y={100} stroke="#C83D4B" strokeDasharray="4 4" />
                <Bar dataKey="y2025" name="2025" fill="#A8A29E" barSize={22} radius={[4, 4, 0, 0]} />
                <Bar dataKey="y2026" name="2026" fill="#4D9E52" barSize={22} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[10.5px] text-slate-500 text-center mt-1">
            Regulatory minimum baseline: 100% (dashed line)
          </div>
        </div>
      </div>
    </div>
  );
}
