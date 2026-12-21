import { useState } from 'react';
import { Search, ShieldAlert, Loader2, Sparkles } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from 'recharts';
import type { FraudAlert, GraphNode, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onFraudUpdate: (alerts: FraudAlert[]) => void;
  onAuditRefresh: () => void;
}

const NODE_META: Record<GraphNode['type'], { label: string; color: string }> = {
  tax_haven: { label: 'Tax Haven / Shell', color: '#DC2626' },
  account: { label: 'Account', color: '#16A34A' },
  high_risk: { label: 'High Risk Entity', color: '#EA580C' },
  customer: { label: 'Customer Individual', color: '#2563EB' },
  derived: { label: 'Derived Entity', color: '#64748B' },
  icu: { label: 'ICU / Watch', color: '#991B1B' },
};

const EDGE_META = {
  incoming: { label: 'Incoming Txn', color: '#16A34A', dash: '' },
  outgoing: { label: 'Outgoing Txn', color: '#EAB308', dash: '' },
  internal: { label: 'Internal Transfers', color: '#94A3B8', dash: '5 4' },
  relationship: { label: 'Relationship Found', color: '#64748B', dash: '2 3' },
};

export function FraudGraphView({ snapshot, onFraudUpdate, onAuditRefresh }: Props) {
  const { graph, fraudAlerts } = snapshot;
  const [tab, setTab] = useState<'graph' | 'cases'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('n-bluestone');
  const [search, setSearch] = useState('');
  const [edgeFilter, setEdgeFilter] = useState<Record<string, boolean>>({
    incoming: true,
    outgoing: true,
    internal: true,
    relationship: true,
  });
  const [monthCutoff, setMonthCutoff] = useState<number>(11);
  const [memo, setMemo] = useState<string | null>(null);
  const [investigating, setInvestigating] = useState(false);

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) ?? graph.nodes[0];

  const visibleEdges = graph.edges.filter(
    (e) => edgeFilter[e.type] && e.month <= monthCutoff
  );

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

  async function investigateNode() {
    if (!selectedNode || investigating) return;
    setInvestigating(true);
    setMemo(null);
    try {
      const res = await apiFetch<{ memo: string }>('/api/fraud/graph/investigate', {
        method: 'POST',
        body: JSON.stringify({ nodeId: selectedNode.id }),
      });
      setMemo(res.memo);
      onAuditRefresh();
    } catch (err) {
      setMemo(err instanceof Error ? err.message : 'Unable to run graph investigation.');
    } finally {
      setInvestigating(false);
    }
  }

  async function updateAlertStatus(id: string, status: FraudAlert['status']) {
    const res = await apiFetch<{ fraudAlerts: FraudAlert[] }>(`/api/fraud/alerts/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    onFraudUpdate(res.fraudAlerts);
    onAuditRefresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Fraud & Financial Crime Intelligence"
        subtitle="AML entity link graph, offshore layering traversal, and explainable investigation case management"
        rightSlot={
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/20 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => setTab('graph')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'graph' ? 'bg-[#F69139] text-[#040633]' : 'text-white/85 hover:text-white'
              }`}
            >
              Transaction Link Graph
            </button>
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'cases' ? 'bg-[#F69139] text-[#040633]' : 'text-white/85 hover:text-white'
              }`}
            >
              AML / Fraud Cases ({fraudAlerts.length})
            </button>
          </div>
        }
      />

      <DynamicIfrrPanel
        domain="fraud"
        onProposalCreated={() => onAuditRefresh()}
      />

      {tab === 'graph' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Interactive Graph Canvas + Timeline Scrubber */}
          <div className="xl:col-span-9 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#010066]">
                Case AML-2026-418 — Layered Wire Network (Click any entity vertex)
              </span>
              <span className="text-slate-500">
                Showing {visibleEdges.length} edges through {graph.timelineActivity[monthCutoff]?.month}
              </span>
            </div>

            <div className="relative bg-[#FCFDFE] overflow-x-auto">
              <svg viewBox="0 0 880 485" className="w-full min-w-[680px] h-[440px]">
                {/* Edges */}
                {visibleEdges.map((edge) => {
                  const s = nodeMap.get(edge.source);
                  const t = nodeMap.get(edge.target);
                  if (!s || !t) return null;
                  const meta = EDGE_META[edge.type];
                  const isHighlighted = s.id === selectedNodeId || t.id === selectedNodeId;
                  const mx = (s.x + t.x) / 2;
                  const my = (s.y + t.y) / 2 + (edge.type === 'internal' ? -48 : 0);
                  return (
                    <g key={edge.id} opacity={isHighlighted ? 0.95 : 0.35}>
                      <path
                        d={`M${s.x},${s.y} Q${mx},${my} ${t.x},${t.y}`}
                        fill="none"
                        stroke={meta.color}
                        strokeWidth={isHighlighted ? 2.2 : 1.4}
                        strokeDasharray={meta.dash || undefined}
                      />
                      {isHighlighted && edge.amount > 0 && (
                        <text
                          x={mx}
                          y={my - 4}
                          textAnchor="middle"
                          className="fill-slate-700 text-[9px] font-medium"
                        >
                          ${(edge.amount / 1000).toFixed(0)}K
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Vertices */}
                {graph.nodes.map((node) => {
                  const meta = NODE_META[node.type];
                  const matches = !search.trim() || node.label.toLowerCase().includes(search.toLowerCase());
                  const isSelected = node.id === selectedNodeId;
                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer transition-opacity"
                      opacity={matches ? 1 : 0.2}
                      onClick={() => {
                        setSelectedNodeId(node.id);
                        setMemo(null);
                      }}
                    >
                      {isSelected && (
                        <circle cx={node.x} cy={node.y} r="20" fill={meta.color} fillOpacity="0.16" />
                      )}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 12 : 9.5}
                        fill={meta.color}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={node.x}
                        y={node.y + 22}
                        textAnchor="middle"
                        className={isSelected ? 'fill-[#010066] text-[10px] font-bold' : 'fill-slate-700 text-[9px] font-medium'}
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Timeline Activity Scrubber matching mockup */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                <span>Monthly Wire Activity Timeline (Sep peak anomaly)</span>
                <input
                  type="range"
                  min={0}
                  max={11}
                  value={monthCutoff}
                  onChange={(e) => setMonthCutoff(Number(e.target.value))}
                  className="w-40 accent-[#1A2499] cursor-pointer"
                />
              </div>
              <div className="h-14">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={graph.timelineActivity}>
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="volume" stroke="#1A2499" fill="#F69139" fillOpacity={0.25} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right Exploration & Legend Panel */}
          <div className="xl:col-span-3 bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entity or account..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1A2499]"
              />
            </div>

            {selectedNode && (
              <div className="rounded-xl bg-[#F7F9FC] border border-slate-200 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#010066]">{selectedNode.label}</div>
                    <div className="text-[10.5px] text-slate-500">{selectedNode.jurisdiction}</div>
                  </div>
                  <span className="text-[11px] font-bold text-[#C83D4B] tabular-nums">
                    {selectedNode.riskScore}/100
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{selectedNode.summary}</p>
                <div className="text-[11px] font-semibold text-[#010066] tabular-nums">
                  Observed Amount: ${selectedNode.volume.toLocaleString()}
                </div>
                <button
                  type="button"
                  disabled={investigating}
                  onClick={investigateNode}
                  className="w-full mt-1 py-2 rounded-lg bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {investigating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Investigate with AI Agent</span>
                </button>
                {memo && (
                  <div className="mt-2 p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {memo}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#010066]">Vertices Legend</div>
              <div className="space-y-1.5 text-[11px] text-slate-700">
                {Object.entries(NODE_META).map(([key, meta]) => (
                  <div key={key} className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                    <span>{meta.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-[#010066]">Filter Edges</div>
              <div className="space-y-1.5 text-[11px]">
                {Object.entries(EDGE_META).map(([key, meta]) => (
                  <label key={key} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={edgeFilter[key]}
                      onChange={() => setEdgeFilter((f) => ({ ...f, [key]: !f[key] }))}
                      className="accent-[#1A2499]"
                    />
                    <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: meta.color }} />
                    <span>{meta.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cases' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Case</th>
                <th className="py-3 px-4 font-semibold">Alert &amp; Pattern</th>
                <th className="py-3 px-4 font-semibold text-right">Exposure</th>
                <th className="py-3 px-4 font-semibold text-center">Risk Score</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fraudAlerts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {a.caseId}
                    <span className="block text-[10.5px] font-sans text-slate-400">{a.detectedAt}</span>
                  </td>
                  <td className="py-3 px-4 max-w-md">
                    <div className="font-semibold text-[#010066] flex items-center gap-1.5">
                      <ShieldAlert className={`w-3.5 h-3.5 shrink-0 ${a.severity === 'Critical' ? 'text-rose-600' : 'text-amber-500'}`} />
                      {a.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{a.explanation}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                    ${a.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-center font-bold tabular-nums text-[#C83D4B]">
                    {a.riskScore}/100
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">{a.status}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <select
                      value={a.status}
                      onChange={(e) => updateAlertStatus(a.id, e.target.value as FraudAlert['status'])}
                      className="text-[11px] border border-slate-200 rounded-lg px-2 py-1 bg-white cursor-pointer"
                    >
                      <option value="Open">Open</option>
                      <option value="Investigating">Investigating</option>
                      <option value="Escalated">Escalated</option>
                      <option value="False Positive">False Positive</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
