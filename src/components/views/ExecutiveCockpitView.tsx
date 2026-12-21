import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Database,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  Cog,
  LineChart as LineChartIcon,
  Shield,
  Users,
  Landmark,
  Wallet,
  Scale,
  BookOpen,
  Target,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  LineChart,
} from 'recharts';
import type { NavRoute, PlatformSnapshot } from '../../types/banking';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onNavigate: (route: NavRoute) => void;
  onProposalCreated?: () => void;
  onToast?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type PerfTab = 'Financial' | 'Operational' | 'Risk' | 'Customer' | 'Growth';

const HEAT_COLORS: Record<number, string> = {
  1: 'bg-[#64D692]',
  2: 'bg-[#A6DF80]',
  3: 'bg-[#F8DC6C]',
  4: 'bg-[#F7A459]',
  5: 'bg-[#EC625A]',
};

const DOMAIN_TILES: {
  id: NavRoute;
  label: string;
  bg: string;
  iconBg: string;
  icon: typeof Cog;
}[] = [
  { id: 'operations', label: 'Operations Intelligence', bg: 'bg-[#EEF1FA]', iconBg: 'text-[#010066]', icon: Cog },
  { id: 'financial', label: 'Financial Intelligence', bg: 'bg-[#ECFDF5]', iconBg: 'text-[#16845B]', icon: LineChartIcon },
  { id: 'risk', label: 'Risk Intelligence', bg: 'bg-[#FFF4EA]', iconBg: 'text-[#C86512]', icon: Shield },
  { id: 'fraud', label: 'Fraud & Financial Crime', bg: 'bg-[#FFF1F2]', iconBg: 'text-[#C83D4B]', icon: ShieldAlert },
  { id: 'customer', label: 'Customer Intelligence', bg: 'bg-[#F0F4FF]', iconBg: 'text-[#1A2499]', icon: Users },
  { id: 'credit', label: 'Credit Intelligence', bg: 'bg-[#EEF2FF]', iconBg: 'text-[#1E3A8A]', icon: Landmark },
  { id: 'treasury', label: 'Treasury Intelligence', bg: 'bg-[#F0F9FF]', iconBg: 'text-[#0284C7]', icon: Wallet },
  { id: 'regulatory', label: 'Regulatory & Compliance', bg: 'bg-[#F0FDF4]', iconBg: 'text-[#15803D]', icon: Scale },
  { id: 'knowledge', label: 'Knowledge Intelligence', bg: 'bg-[#EFF6FF]', iconBg: 'text-[#1D4ED8]', icon: BookOpen },
  { id: 'strategic', label: 'Strategic Intelligence', bg: 'bg-[#FFF7ED]', iconBg: 'text-[#D97706]', icon: Target },
];

export function ExecutiveCockpitView({ snapshot, onNavigate, onProposalCreated, onToast }: Props) {
  const [tab, setTab] = useState<PerfTab>('Financial');
  const [timeframe, setTimeframe] = useState<'Last 12 Months' | 'Last 6 Months'>('Last 12 Months');

  const openExceptions = snapshot.exceptions.filter(
    (e) => e.status === 'Open' || e.status === 'In Review'
  ).length;

  const series =
    timeframe === 'Last 6 Months'
      ? snapshot.overview.performanceSeries.slice(-6)
      : snapshot.overview.performanceSeries;

  const kpis = [
    {
      label: 'Total Transactions',
      value: snapshot.overview.totalTransactionsLabel,
      delta: '8.2% vs last month',
      positive: true,
      icon: Database,
      iconClass: 'bg-[#E6E9FA] text-[#010066]',
      stroke: '#010066',
      points: [24, 30, 28, 38, 34, 48],
      target: 'operations' as NavRoute,
    },
    {
      label: 'Reconciliation Rate',
      value: `${snapshot.overview.reconciliationRate}%`,
      delta: '0.1% vs last month',
      positive: true,
      icon: ShieldCheck,
      iconClass: 'bg-emerald-100 text-[#16845B]',
      stroke: '#16845B',
      points: [42, 43, 44, 44, 46, 48],
      target: 'operations' as NavRoute,
    },
    {
      label: 'Outstanding Exceptions',
      value: String(openExceptions),
      delta: '12.5% vs last month',
      positive: false,
      icon: AlertTriangle,
      iconClass: 'bg-amber-100 text-[#D99A25]',
      stroke: '#C83D4B',
      points: [48, 36, 42, 32, 30, 22],
      target: 'operations' as NavRoute,
    },
    {
      label: 'Risk Exposure',
      value: `ETB ${snapshot.overview.riskExposureETBB}B`,
      delta: '6.7% vs last month',
      positive: false,
      icon: ShieldAlert,
      iconClass: 'bg-[#FFF0E0] text-[#C86512]',
      stroke: '#F69139',
      points: [46, 42, 40, 38, 35, 32],
      target: 'risk' as NavRoute,
    },
    {
      label: 'Profitability (ROE)',
      value: `${snapshot.overview.roe}%`,
      delta: '1.2% vs last quarter',
      positive: true,
      icon: TrendingUp,
      iconClass: 'bg-emerald-100 text-[#16845B]',
      stroke: '#16A34A',
      points: [28, 32, 35, 36, 42, 48],
      target: 'financial' as NavRoute,
    },
  ];

  // SVG Ring Gauge math for 98.7%
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const accuracyPct = snapshot.overview.detectionAccuracy;
  const dashOffset = circumference - (accuracyPct / 100) * circumference;

  return (
    <div className="space-y-4">
      {/* Hero Banner using shared Awash Bank navy-orange PageHeader */}
      <PageHeader
        variant="hero"
        title="Welcome to Awash Agentic Bank"
        subtitle="Your unified agentic banking intelligence platform"
        eyebrow="Understand · Analyze · Predict · Act"
        actions={
          <button
            type="button"
            onClick={() => onNavigate('agents')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#05073A] bg-[#F69139] hover:bg-[#FF9F4D] px-4 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <span>Open Multi-Agent Tree</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
        rightSlot={
          <div className="hidden md:flex items-center gap-3 pr-1">
            <div className="text-right">
              <p className="text-sm font-medium text-[#FDB069] italic leading-snug">
                &ldquo;Smarter Decisions.
                <br />
                A Stronger Bank.&rdquo;
              </p>
            </div>
            <div className="w-12 h-12 rounded-full bg-white p-1 shrink-0 shadow-[0_4px_16px_rgba(246,145,57,0.35)] ring-1 ring-[#F69139]/45">
              <img
                src="/assets/aistudio/image_ba18fbb9.png"
                alt="Awash Bank logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
          </div>
        }
      />

      {/* Dynamic IFRR Cross-Domain Roll-up Strip */}
      <DynamicIfrrPanel
        domain="executive"
        scope={{ range: timeframe === 'Last 6 Months' ? '6m' : '12m' }}
        onProposalCreated={() => onProposalCreated?.()}
        onToast={onToast}
      />

      {/* 5 KPI Sparkline Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const sparkData = kpi.points.map((v, idx) => ({ idx, v }));
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.target)}
              className="text-left bg-white rounded-xl border border-[#E4E7F0] p-3.5 hover:border-[#F69139]/70 hover:shadow-sm transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${kpi.iconClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 truncate">
                      {kpi.label}
                    </div>
                    <div className="text-xl font-bold tracking-tight text-[#010066] tabular-nums leading-tight mt-0.5">
                      {kpi.value}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-end justify-between gap-2">
                <div
                  className={`flex items-center gap-0.5 text-[11px] font-medium tabular-nums ${
                    kpi.positive ? 'text-[#16845B]' : 'text-[#C83D4B]'
                  }`}
                >
                  {kpi.positive ? (
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{kpi.delta}</span>
                </div>
                <div className="w-16 h-7 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData}>
                      <Line type="monotone" dataKey="v" stroke={kpi.stroke} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Row 2: Performance Chart + Risk Heatmap + Fraud Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Banking Performance Overview */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E4E7F0] p-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h2 className="text-[15px] font-bold text-[#010066]">Banking Performance Overview</h2>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as 'Last 12 Months' | 'Last 6 Months')}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#F69139]/35 cursor-pointer"
            >
              <option value="Last 12 Months">Last 12 Months</option>
              <option value="Last 6 Months">Last 6 Months</option>
            </select>
          </div>

          <div className="flex items-center gap-4 border-b border-slate-200 mb-3 overflow-x-auto">
            {(['Financial', 'Operational', 'Risk', 'Customer', 'Growth'] as PerfTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`pb-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  tab === t
                    ? 'border-[#F69139] text-[#010066]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-5 text-[11px] text-slate-600 mb-2">
            {tab === 'Financial' && (
              <>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#010066]" />Revenue (ETB B)</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#16845B]" />Profit</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F69139]" />Expenses</span>
              </>
            )}
            {tab === 'Operational' && <span className="text-slate-600">Monthly Transactions (Thousands) vs Efficiency (%)</span>}
            {tab === 'Risk' && <span className="text-slate-600">Composite Risk Index Score (Monthly)</span>}
            {tab === 'Customer' && <span className="text-slate-600">Active Corporate &amp; Retail Relationships</span>}
            {tab === 'Growth' && <span className="text-slate-600">Revenue Expansion vs Net Operating Margin</span>}
          </div>

          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 10, border: '1px solid #e2e8f0' }} />
                {tab === 'Financial' && (
                  <>
                    <Bar dataKey="revenue" name="Revenue (ETB B)" fill="#010066" radius={[4, 4, 0, 0]} barSize={20} />
                    <Line type="monotone" dataKey="profit" name="Profit (ETB B)" stroke="#16845B" strokeWidth={2.2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="expenses" name="Expenses (ETB B)" stroke="#F69139" strokeWidth={2} dot={{ r: 2.5 }} />
                  </>
                )}
                {tab === 'Operational' && (
                  <>
                    <Bar dataKey="txVolume" name="Transactions (K)" fill="#15218A" radius={[4, 4, 0, 0]} barSize={20} />
                    <Line type="monotone" dataKey="efficiency" name="Efficiency (%)" stroke="#16845B" strokeWidth={2.2} />
                  </>
                )}
                {tab === 'Risk' && (
                  <Line type="monotone" dataKey="riskIndex" name="Risk Index" stroke="#C83D4B" strokeWidth={2.5} dot={{ r: 3.5 }} />
                )}
                {tab === 'Customer' && (
                  <Bar dataKey="customers" name="Active Customers" fill="#F69139" radius={[4, 4, 0, 0]} barSize={20} />
                )}
                {tab === 'Growth' && (
                  <>
                    <Bar dataKey="revenue" name="Revenue (ETB B)" fill="#0F4C81" radius={[4, 4, 0, 0]} barSize={20} />
                    <Line type="monotone" dataKey="profit" name="Net Profit (ETB B)" stroke="#16A34A" strokeWidth={2.4} />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Heatmap */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-[#E4E7F0] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[15px] font-bold text-[#010066]">Risk Heatmap</h2>
            <button
              type="button"
              onClick={() => onNavigate('risk')}
              className="text-xs font-medium text-[#C86512] hover:underline flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
            >
              View Details <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-1.5 flex-1 flex flex-col justify-center">
            {snapshot.overview.riskHeatmap.map((r) => (
              <div key={r.row} className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] font-medium text-slate-600 truncate">
                  {r.row}
                </span>
                <div className="col-span-8 grid grid-cols-5 gap-1">
                  {r.cells.map((lvl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onNavigate('risk')}
                      title={`${r.row} risk tier ${lvl}/5`}
                      className={`h-8 rounded-md transition-transform hover:scale-105 cursor-pointer ${HEAT_COLORS[lvl]}`}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="grid grid-cols-12 pt-1">
              <div className="col-span-4" />
              <div className="col-span-8 flex justify-between text-[10.5px] font-medium text-slate-500">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-center gap-4 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#64D692]" />Low</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F8DC6C]" />Medium</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#EC625A]" />High</span>
          </div>
        </div>

        {/* Fraud Intelligence */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-[#E4E7F0] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-[15px] font-bold text-[#010066]">Fraud Intelligence</h2>
            <button
              type="button"
              onClick={() => onNavigate('fraud')}
              className="text-xs font-medium text-[#C86512] hover:underline flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 my-1">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-bold text-[#010066] tabular-nums leading-none">
                  {accuracyPct}%
                </span>
                <span className="text-[10px] text-slate-500 mt-1 leading-tight">
                  Detection
                  <br />
                  Accuracy
                </span>
              </div>
            </div>

            <div className="space-y-3 min-w-0 flex-1">
              <div>
                <div className="text-xl font-bold text-[#C83D4B] tabular-nums leading-none">
                  {snapshot.overview.fraudAlertsCount}
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">Alerts (+12%)</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#010066] tabular-nums leading-none">
                  {snapshot.overview.activeInvestigations}
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">Investigations (+8%)</div>
              </div>
            </div>
          </div>

          <div className="h-14 w-full mt-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <defs>
                  <linearGradient id="fraudArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F69139" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#F69139" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="riskIndex" stroke="#F69139" strokeWidth={2} fill="url(#fraudArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Key Intelligence Domains + Recent Activities + Promo Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 2x5 Domains Grid */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E4E7F0] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-[#010066]">Key Intelligence Areas</h2>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="text-xs font-medium text-[#C86512] hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {DOMAIN_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => onNavigate(tile.id)}
                  className={`${tile.bg} rounded-xl p-3 flex flex-col items-center justify-center text-center gap-1.5 border border-transparent hover:border-[#F69139]/60 hover:shadow-xs transition-all cursor-pointer min-h-[82px]`}
                >
                  <Icon className={`w-5 h-5 ${tile.iconBg}`} />
                  <span className="text-[11px] font-semibold text-[#111633] leading-tight">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Activities Timeline */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-[#E4E7F0] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-[#010066]">Recent Activities</h2>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-xs font-medium text-[#C86512] hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              Audit Log <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-3">
            {snapshot.overview.recentActivities.map((act) => {
              const Icon =
                act.tone === 'success'
                  ? CheckCircle2
                  : act.tone === 'danger'
                  ? AlertCircle
                  : act.tone === 'info'
                  ? ShieldCheck
                  : FileText;
              const toneClass =
                act.tone === 'success'
                  ? 'text-[#16845B]'
                  : act.tone === 'danger'
                  ? 'text-[#C83D4B]'
                  : act.tone === 'info'
                  ? 'text-[#010066]'
                  : 'text-[#D97706]';
              return (
                <div key={act.id} className="flex items-start gap-2.5 text-xs">
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0 mt-0.5">
                    {act.time}
                  </span>
                  <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${toneClass}`} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#111633] leading-snug">{act.title}</div>
                    <div className="text-[11px] text-slate-500 leading-snug">{act.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom-Right Promo Card */}
        <div className="lg:col-span-2 relative rounded-xl overflow-hidden min-h-[190px] flex flex-col justify-end p-4 bg-[#040633] border border-[#1E2478]/60">
          <img
            src="/assets/aistudio/image_5750920d.png"
            alt="Awash Bank headquarters"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-[#010066]/60 mix-blend-color" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040633]/96 via-[#090C5E]/70 to-transparent" />
          <div className="relative z-10">
            <div className="w-8 h-8 rounded-full bg-white p-[2px] mb-2 shadow-sm">
              <img
                src="/assets/aistudio/image_ba18fbb9.png"
                alt="Awash Bank logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="text-base font-bold text-white leading-tight">Awash Agentic Bank</div>
            <p className="text-[11px] text-slate-200 mt-1 leading-snug">
              From insight to intelligent action
            </p>
            <button
              type="button"
              onClick={() => onNavigate('strategic')}
              className="mt-3 w-full py-2 px-3 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#05073A] text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Capabilities</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
