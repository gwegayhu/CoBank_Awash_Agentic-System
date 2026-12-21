import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../lib/api';
import type { PlatformSnapshot, RmSafetyBriefResponse } from '../../types/banking';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

export function CustomerView({ snapshot }: { snapshot: PlatformSnapshot }) {
  const { customers } = snapshot;
  const [segment, setSegment] = useState('All');
  const [selected, setSelected] = useState<PlatformSnapshot['customers']['records'][number] | null>(null);
  const [outboundTest, setOutboundTest] = useState('8812');
  const [recentEvent, setRecentEvent] = useState<'loan_disbursement' | 'large_inflow' | 'remittance' | 'sim_change' | 'none'>('loan_disbursement');
  const [safetyBrief, setSafetyBrief] = useState<RmSafetyBriefResponse | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);

  async function loadSafetyBrief(cust: PlatformSnapshot['customers']['records'][number], channel = outboundTest, evt = recentEvent) {
    setLoadingBrief(true);
    try {
      const res = await apiFetch<{ brief: RmSafetyBriefResponse }>('/api/customer/rm-safety-brief', {
        method: 'POST',
        body: JSON.stringify({
          customerId: cust.id,
          customerName: cust.name,
          segment: cust.segment,
          outboundChannelUsed: channel,
          recentEvent: evt,
        }),
      });
      setSafetyBrief(res.brief);
    } finally {
      setLoadingBrief(false);
    }
  }

  const filtered = customers.records.filter(
    (c) => segment === 'All' || c.segment === segment
  );

  // Proportional Ethiopia hub bubbles positioned cleanly on schematic SVG map
  const hubs = [
    { city: 'Addis Ababa', x: 165, y: 120, r: 22, risk: 2, count: 1217 },
    { city: 'Adama', x: 192, y: 132, r: 14, risk: 2, count: 352 },
    { city: 'Hawassa', x: 158, y: 170, r: 13, risk: 3, count: 295 },
    { city: 'Bahir Dar', x: 120, y: 74, r: 12, risk: 3, count: 268 },
    { city: 'Dire Dawa', x: 238, y: 112, r: 11, risk: 4, count: 234 },
    { city: 'Mekelle', x: 168, y: 40, r: 10, risk: 5, count: 196 },
    { city: 'Jimma', x: 118, y: 148, r: 9, risk: 1, count: 148 },
    { city: 'Gondar', x: 124, y: 52, r: 8, risk: 2, count: 102 },
  ];

  const riskBubbleColor = (lvl: number) =>
    lvl === 5 ? '#E11D48' : lvl === 4 ? '#F97316' : lvl === 3 ? '#FACC15' : lvl === 2 ? '#2DD4BF' : '#38BDF8';

  return (
    <div className="rounded-xl bg-[#040633] text-white p-4 sm:p-5 space-y-4">
      <PageHeader
        variant="hero"
        title="Bank Customer Segmentation & 360 Analytics"
        subtitle="Behavioral distribution, relationship tenure, risk weighting, and AI-guided next-best offers"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {customers.records[0] && (
              <button
                type="button"
                onClick={() => {
                  const first = customers.records[0];
                  setSelected(first);
                  loadSafetyBrief(first);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 backdrop-blur-xs px-3 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                RM Safety Brief (5.5)
              </button>
            )}
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="text-xs bg-white/10 border border-white/25 backdrop-blur-xs rounded-lg px-3 py-2 text-white focus:outline-none cursor-pointer"
            >
              <option value="All" className="text-slate-900">All Banking Types</option>
              <option value="Corporate" className="text-slate-900">Corporate</option>
              <option value="Commercial" className="text-slate-900">Commercial</option>
              <option value="SME" className="text-slate-900">SME</option>
            </select>
          </div>
        }
      />

      <DynamicIfrrPanel domain="customer" theme="dark" scope={{ segment }} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Vertical KPI Stack matching mockup */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-2.5">
          {[
            { label: 'Total Customers', value: customers.total.toLocaleString() },
            { label: 'Total Float', value: `ETB ${customers.totalFloatM}M` },
            { label: 'Total Deposits', value: `ETB ${customers.totalDepositsM}M` },
            { label: 'Total Loans', value: `ETB ${customers.totalLoansM}M` },
            { label: 'Total Fees', value: `ETB ${customers.totalFeesM}M` },
          ].map((k) => (
            <div key={k.label} className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3 text-center">
              <div className="text-lg font-bold tabular-nums">{k.value}</div>
              <div className="text-[11px] text-[#DCE1F5]/85 mt-0.5">{k.label}</div>
            </div>
          ))}
        </div>

        {/* Center Charts & Data Grid */}
        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3.5">
              <h2 className="text-xs font-semibold text-teal-50 mb-2">Customers by Income Band</h2>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={customers.byIncomeBand} dataKey="value" innerRadius={34} outerRadius={54}>
                      {customers.byIncomeBand.map((b) => (
                        <Cell key={b.name} fill={b.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#05073A', border: '1px solid #2DD4BF', fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-teal-100">
                {customers.byIncomeBand.map((b) => (
                  <span key={b.name}>{b.name} {b.value}%</span>
                ))}
              </div>
            </div>

            <div className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3.5">
              <h2 className="text-xs font-semibold text-teal-50 mb-2">Relationship Time Frame</h2>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={customers.byTenure} dataKey="value" innerRadius={34} outerRadius={54}>
                      {customers.byTenure.map((b) => (
                        <Cell key={b.name} fill={b.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#05073A', border: '1px solid #2DD4BF', fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-teal-100">
                {customers.byTenure.map((b) => (
                  <span key={b.name}>{b.name} ({b.value}%)</span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3.5">
              <h2 className="text-xs font-semibold text-teal-50 mb-2">Customers by City Hub</h2>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={customers.byCity} layout="vertical" margin={{ left: 6, right: 12 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="city" tick={{ fontSize: 10.5, fill: '#E6FFFA' }} width={76} />
                    <Tooltip contentStyle={{ background: '#05073A', border: '1px solid #2DD4BF', fontSize: 11 }} />
                    <Bar dataKey="count" fill="#C7E2C5" radius={[0, 4, 4, 0]} barSize={13} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3.5">
              <h2 className="text-xs font-semibold text-teal-50 mb-2">Banking Segment Split</h2>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={customers.bySegmentGender} layout="vertical" margin={{ left: 6, right: 12 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="segment" tick={{ fontSize: 10.5, fill: '#E6FFFA' }} width={78} />
                    <Tooltip contentStyle={{ background: '#05073A', border: '1px solid #2DD4BF', fontSize: 11 }} />
                    <Bar dataKey="female" stackId="a" name="Female" fill="#CCFBF1" barSize={14} />
                    <Bar dataKey="male" stackId="a" name="Male" fill="#14B8A6" barSize={14} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-[#05073A] border border-[#1E2478]/80 rounded-xl p-3 overflow-x-auto">
            <h2 className="text-xs font-semibold text-teal-50 mb-2">Customer 360 Relationships (Click row for summary)</h2>
            <table className="w-full text-[11px]">
              <thead className="text-[#C4B5FD] border-b border-teal-500/40">
                <tr>
                  <th className="py-1.5 text-left">ID</th>
                  <th className="py-1.5 text-left">Customer</th>
                  <th className="py-1.5 text-right">Deposits</th>
                  <th className="py-1.5 text-right">Loans</th>
                  <th className="py-1.5 text-right">Churn %</th>
                  <th className="py-1.5 text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-800/70">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => {
                      setSelected(c);
                      loadSafetyBrief(c);
                    }}
                    className="hover:bg-teal-700/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2 font-mono text-[#C4B5FD]">{c.id}</td>
                    <td className="py-2 font-semibold text-white">{c.name}</td>
                    <td className="py-2 text-right tabular-nums">{(c.totalDeposits / 1_000_000).toFixed(1)}M</td>
                    <td className="py-2 text-right tabular-nums">{(c.totalLoans / 1_000_000).toFixed(1)}M</td>
                    <td className="py-2 text-right tabular-nums">{c.churnRisk}%</td>
                    <td className="py-2 text-right font-semibold">{c.riskLevel}/5</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Risk Level + Schematic Regional Float Map */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-[#271B4E] border border-[#1E2478]/80 rounded-xl p-3.5">
            <h2 className="text-xs font-semibold text-teal-50 mb-2">Risk Level — Customer Count</h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customers.byRiskLevel} layout="vertical" margin={{ left: 8, right: 12 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="level" tick={{ fontSize: 10, fill: '#E6FFFA' }} width={96} />
                  <Tooltip contentStyle={{ background: '#05073A', border: '1px solid #2DD4BF', fontSize: 11 }} />
                  <Bar dataKey="count" fill="#2DD4BF" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3.5 text-[#111633]">
            <h2 className="text-xs font-bold text-[#010066] mb-2">Total Float Distribution Map (Regional Hubs)</h2>
            <svg viewBox="0 0 340 240" className="w-full h-56 rounded-lg bg-[#F1F5F9]">
              {/* Simplified schematic outline */}
              <path
                d="M110,28 L175,24 L218,62 L292,102 L278,150 L212,208 L138,214 L84,168 L76,112 L94,64 Z"
                fill="#E2E8F0"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
              {hubs.map((h) => (
                <g key={h.city}>
                  <circle
                    cx={h.x}
                    cy={h.y}
                    r={h.r}
                    fill={riskBubbleColor(h.risk)}
                    fillOpacity="0.72"
                    stroke="#0F172A"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  <text
                    x={h.x}
                    y={h.y - h.r - 3}
                    textAnchor="middle"
                    className="fill-slate-800 text-[9px] font-semibold"
                  >
                    {h.city}
                  </text>
                </g>
              ))}
            </svg>
            <div className="mt-2 flex items-center justify-center gap-3 text-[10px] text-slate-600">
              <span>Risk Weighting:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: riskBubbleColor(n) }} />
                  {n}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Customer 360 Quick Drawer Modal + RM Safety Brief (§5.5) */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-end p-0 sm:p-4">
          <div className="bg-white text-[#111633] w-full max-w-lg max-h-[92vh] overflow-y-auto h-full sm:h-auto sm:rounded-xl shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-mono text-slate-500">{selected.id} · {selected.segment}</div>
                <h3 className="text-lg font-bold text-[#010066]">{selected.name}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Deposits</span><span className="text-base font-bold tabular-nums">ETB {(selected.totalDeposits / 1_000_000).toFixed(1)}M</span></div>
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Loans</span><span className="text-base font-bold tabular-nums">ETB {(selected.totalLoans / 1_000_000).toFixed(1)}M</span></div>
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Churn Probability</span><span className="text-base font-bold tabular-nums">{selected.churnRisk}%</span></div>
              <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Active Products</span><span className="text-base font-bold tabular-nums">{selected.products}</span></div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EEF5FF] border border-[#BFD8F6] text-xs">
              <div className="font-semibold text-[#010066] mb-1">Recommended Relationship Action</div>
              <p className="text-slate-700">{selected.recommendedAction}</p>
            </div>

            {/* §5.5 RM Pre-Meeting Safety Brief */}
            <div className="border-t border-slate-200 pt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-[#040633]">RM Pre-Meeting Safety Brief (§5.5)</h4>
                {safetyBrief && (
                  <span className="font-bold tabular-nums text-[#040633]">Health Score: {safetyBrief.relationshipHealth.score}/100</span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="text-[11px] font-medium text-slate-600">
                  Outbound Channel Check
                  <select
                    value={outboundTest}
                    onChange={(e) => {
                      setOutboundTest(e.target.value);
                      loadSafetyBrief(selected, e.target.value, recentEvent);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-slate-900"
                  >
                    <option value="8812">8812 (Official Verified)</option>
                    <option value="+251-11-555-8812">+251-11-555-8812 (Official Fraud Desk)</option>
                    <option value="+251-911-000-999">+251-911-000-999 (Unregistered SIM)</option>
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-600">
                  Recent Customer Event
                  <select
                    value={recentEvent}
                    onChange={(e) => {
                      const val = e.target.value as typeof recentEvent;
                      setRecentEvent(val);
                      loadSafetyBrief(selected, outboundTest, val);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-slate-900"
                  >
                    <option value="loan_disbursement">loan_disbursement</option>
                    <option value="large_inflow">large_inflow</option>
                    <option value="remittance">remittance</option>
                    <option value="sim_change">sim_change</option>
                    <option value="none">none</option>
                  </select>
                </label>
              </div>

              {loadingBrief ? (
                <div className="text-center text-slate-500 py-3">Refreshing Safety Brief...</div>
              ) : safetyBrief && (
                <div className="space-y-2.5">
                  <div className={`rounded-lg border p-2.5 ${safetyBrief.safety.contactVerified ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
                    <div className="font-bold">Outreach Registry Check: {safetyBrief.safety.outboundPolicyStatus}</div>
                    <div className="text-[11px] mt-0.5">Attempted: <span className="font-mono">{safetyBrief.safety.outboundAttempt}</span> · Verified callback: <span className="font-mono">{safetyBrief.safety.verifiedCallbackNumber}</span></div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {safetyBrief.relationshipHealth.components.map((comp) => (
                      <div key={comp.factor} className="rounded bg-slate-50 px-2.5 py-1.5 flex justify-between text-[11px]">
                        <span className="text-slate-600 truncate pr-2">{comp.factor}</span>
                        <span className="font-bold tabular-nums text-slate-900">{comp.score}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] space-y-1 text-slate-700">
                    <div><strong className="text-slate-900">Proactive Touch:</strong> {safetyBrief.safety.proactiveSafetyTouch}</div>
                    <div><strong className="text-slate-900">Corporate BEC Handoff (11.15):</strong> {safetyBrief.corporateBecHandoff}</div>
                    <div><strong className="text-slate-900">Vulnerability &amp; Trusted Contact:</strong> {safetyBrief.safety.vulnerabilityHandling}</div>
                    <div><strong className="text-slate-900">Marketing Exclusion:</strong> {safetyBrief.marketingExclusionRule}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
