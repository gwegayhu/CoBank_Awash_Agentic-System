import { useState } from 'react';
import {
  Send,
  Plus,
  Pause,
  Play,
  GitBranch,
  Cpu,
  ShieldCheck,
  Loader2,
  X,
  Bot,
  Database,
  Scale,
  LineChart,
} from 'lucide-react';
import type { AgentRecord, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onAgentsChange: (agents: AgentRecord[]) => void;
  onAuditRefresh: () => void;
}

const COLOR_STYLES: Record<AgentRecord['color'], { border: string; badge: string; iconBg: string; line: string }> = {
  blue: { border: 'border-sky-500/60', badge: 'text-sky-300', iconBg: 'bg-sky-500/20 text-sky-300', line: '#38BDF8' },
  emerald: { border: 'border-emerald-500/60', badge: 'text-emerald-300', iconBg: 'bg-emerald-500/20 text-emerald-300', line: '#34D399' },
  violet: { border: 'border-[#F69139]/75', badge: 'text-[#FDB069]', iconBg: 'bg-[#F69139]/20 text-[#FDB069]', line: '#FDB069' },
  rose: { border: 'border-rose-500/60', badge: 'text-rose-300', iconBg: 'bg-rose-500/20 text-rose-300', line: '#FB7185' },
  amber: { border: 'border-amber-500/60', badge: 'text-amber-300', iconBg: 'bg-amber-500/20 text-amber-300', line: '#FBBF24' },
  cyan: { border: 'border-cyan-500/60', badge: 'text-cyan-300', iconBg: 'bg-cyan-500/20 text-cyan-300', line: '#22D3EE' },
};

const STATUS_DOT: Record<AgentRecord['status'], string> = {
  Running: 'bg-emerald-400',
  Waiting: 'bg-amber-400',
  Blocked: 'bg-rose-400',
  Completed: 'bg-sky-400',
  Paused: 'bg-slate-400',
};

export function AgentWorkspaceView({ snapshot, onAgentsChange, onAuditRefresh }: Props) {
  const agents = snapshot.agents;
  const [selectedId, setSelectedId] = useState<string>(agents[0]?.id ?? 'agent-orch');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [inspectorTab, setInspectorTab] = useState<'Chat' | 'Tools' | 'Settings'>('Chat');
  const [nodePrompts, setNodePrompts] = useState<Record<string, string>>({});
  const [inspectorInput, setInspectorInput] = useState('');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<Record<string, { role: 'user' | 'agent'; text: string; execId?: string }[]>>({
    'agent-ops-lead': [
      { role: 'agent', text: 'I am monitoring T24 ↔ EthSwitch and RTGS clearing feeds. Currently 5 exceptions await maker-checker sign-off.' },
    ],
    'agent-orch': [
      { role: 'agent', text: 'Central Orchestrator active across 4 lead areas and 8 specialist agents. Submit a prompt on any node to execute.' },
    ],
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('Operations Intelligence');
  const [newParent, setNewParent] = useState('agent-ops-lead');
  const [newPurpose, setNewPurpose] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = agents.find((a) => a.id === selectedId) ?? agents[0];
  const orchestrator = agents.find((a) => a.tier === 'orchestrator') ?? agents[0];
  const leads = agents.filter((a) => a.tier === 'lead');
  const specialistsByParent = (parentId: string) =>
    agents.filter((a) => a.tier === 'specialist' && a.parentId === parentId);

  const statusCounts = {
    Running: agents.filter((a) => a.status === 'Running').length,
    Waiting: agents.filter((a) => a.status === 'Waiting').length,
    Blocked: agents.filter((a) => a.status === 'Blocked').length,
    Completed: agents.filter((a) => a.status === 'Completed').length,
    Paused: agents.filter((a) => a.status === 'Paused').length,
  };

  async function executeAgent(agentId: string, prompt: string) {
    const clean = prompt.trim();
    if (!clean || runningId) return;
    setError(null);
    setSelectedId(agentId);
    setInspectorTab('Chat');
    setRunningId(agentId);
    setChatHistory((prev) => ({
      ...prev,
      [agentId]: [...(prev[agentId] ?? []), { role: 'user', text: clean }],
    }));
    setNodePrompts((p) => ({ ...p, [agentId]: '' }));
    setInspectorInput('');
    try {
      const res = await apiFetch<{ executionId: string; output: string; agents: AgentRecord[] }>(
        `/api/agents/${agentId}/execute`,
        {
          method: 'POST',
          body: JSON.stringify({ prompt: clean }),
        }
      );
      onAgentsChange(res.agents);
      onAuditRefresh();
      setChatHistory((prev) => ({
        ...prev,
        [agentId]: [
          ...(prev[agentId] ?? []),
          { role: 'agent', text: res.output, execId: res.executionId },
        ],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent execution error.');
    } finally {
      setRunningId(null);
    }
  }

  async function toggleStatus(agent: AgentRecord, nextStatus: AgentRecord['status']) {
    try {
      const res = await apiFetch<{ agents: AgentRecord[] }>(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      onAgentsChange(res.agents);
      onAuditRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function toggleApprovalPolicy(agent: AgentRecord) {
    try {
      const res = await apiFetch<{ agents: AgentRecord[] }>(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalRequired: !agent.approvalRequired }),
      });
      onAgentsChange(res.agents);
      onAuditRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPurpose.trim()) return;
    try {
      const res = await apiFetch<{ agent: AgentRecord; agents: AgentRecord[] }>('/api/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          domain: newDomain,
          parentId: newParent,
          purpose: newPurpose,
          approvalRequired: true,
        }),
      });
      onAgentsChange(res.agents);
      onAuditRefresh();
      setSelectedId(res.agent.id);
      setShowCreateModal(false);
      setNewName('');
      setNewPurpose('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register agent.');
    }
  }

  const matchesFilter = (a: AgentRecord) => statusFilter === 'All' || a.status === statusFilter;

  const DomainIcon = (domain: string) => {
    if (domain.includes('Operations')) return Database;
    if (domain.includes('Financial') || domain.includes('Credit')) return LineChart;
    if (domain.includes('Risk') || domain.includes('Fraud')) return ShieldCheck;
    if (domain.includes('Regulatory') || domain.includes('Knowledge')) return Scale;
    return Bot;
  };

  return (
    <div className="rounded-xl bg-[#05073A] text-slate-100 border border-slate-800/90 overflow-hidden shadow-sm">
      <div className="p-3 border-b border-slate-800 bg-[#05073A]">
        <PageHeader
          variant="hero"
          eyebrow={
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Active
            </span>
          }
          title="Agentic Bank — Multi-Agent Tree"
          subtitle={`${agents.length} Agents · ${statusCounts.Running} Running · ${statusCounts.Waiting} Waiting · ${statusCounts.Blocked} Blocked · ${statusCounts.Completed} Completed`}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#040633] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Agent</span>
            </button>
          }
        />
      </div>

      <div className="p-3 border-b border-slate-800 bg-[#05073A]">
        <DynamicIfrrPanel
          domain="agents"
          agentId={selected?.id ?? null}
          defaultLens="agent_health"
          theme="dark"
          onProposalCreated={() => onAuditRefresh()}
        />
      </div>

      {/* Main 3-Pane Command Center */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Left Compact Status Rail */}
        <div className="xl:col-span-2 p-3 border-b xl:border-b-0 xl:border-r border-slate-800/80 bg-[#181031] space-y-4">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 mb-2 px-1">Agent Status</div>
            <div className="flex xl:flex-col gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'All' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>All Agents</span>
                <span className="tabular-nums font-semibold">{agents.length}</span>
              </button>
              {(['Running', 'Waiting', 'Blocked', 'Completed', 'Paused'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${STATUS_DOT[st]}`} />
                    {st}
                  </span>
                  <span className="tabular-nums font-semibold">{statusCounts[st]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="hidden xl:block pt-3 border-t border-slate-800 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400 px-1">Quick Actions</div>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="w-full text-left px-2.5 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-xs text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Add Child Agent
            </button>
            <button
              type="button"
              onClick={() => toggleStatus(selected, selected.status === 'Paused' ? 'Running' : 'Paused')}
              className="w-full text-left px-2.5 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-xs text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              {selected.status === 'Paused' ? (
                <Play className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Pause className="w-3.5 h-3.5 text-amber-400" />
              )}
              {selected.status === 'Paused' ? 'Resume Selected' : 'Pause Selected'}
            </button>
          </div>
        </div>

        {/* Center Hierarchical Multi-Agent Tree */}
        <div className="xl:col-span-7 p-4 space-y-5 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.08),transparent_55%)]">
          {/* Tier 1 Root Orchestrator */}
          {orchestrator && (
            <div className="flex flex-col items-center">
              <div
                onClick={() => setSelectedId(orchestrator.id)}
                className={`w-full max-w-md rounded-xl p-3.5 bg-[#121E36] border-2 transition-all cursor-pointer ${
                  selectedId === orchestrator.id
                    ? 'border-[#F69139] shadow-[0_0_24px_rgba(139,92,246,0.28)]'
                    : 'border-[#F69139]/55 hover:border-[#F69139]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#F69139]/20 text-[#FDB069] flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{orchestrator.name}</span>
                      <span className="text-[10.5px] font-medium text-emerald-300 flex items-center gap-1 shrink-0">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[orchestrator.status]}`} />
                        {orchestrator.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{orchestrator.description}</p>
                    <div className="mt-2 flex items-center gap-3 text-[10.5px] text-slate-400 font-mono">
                      <span>{agents.length} agents</span>
                      <span>·</span>
                      <span>{orchestrator.workspace}</span>
                      <span>·</span>
                      <span className="text-sky-300">{orchestrator.progress}%</span>
                    </div>
                  </div>
                </div>
                <form
                  className="mt-2.5 flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    executeAgent(orchestrator.id, nodePrompts[orchestrator.id] ?? '');
                  }}
                >
                  <input
                    type="text"
                    value={nodePrompts[orchestrator.id] ?? ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setNodePrompts((p) => ({ ...p, [orchestrator.id]: e.target.value }))}
                    placeholder="Enter orchestration prompt..."
                    className="flex-1 bg-[#09101E] border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-[#F69139]"
                  />
                  <button
                    type="submit"
                    disabled={runningId === orchestrator.id}
                    className="w-7 h-7 rounded-lg bg-[#010066] hover:bg-[#15218A] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {runningId === orchestrator.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <Send className="w-3 h-3 text-white" />
                    )}
                  </button>
                </form>
              </div>

              {/* SVG Connectors Root → 4 Leads */}
              <svg viewBox="0 0 800 34" className="w-full h-8 hidden sm:block" preserveAspectRatio="none">
                <path d="M400,0 C400,18 100,14 100,34" fill="none" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="2" />
                <path d="M400,0 C400,18 300,14 300,34" fill="none" stroke="#34D399" strokeOpacity="0.6" strokeWidth="2" />
                <path d="M400,0 C400,18 500,14 500,34" fill="none" stroke="#FB7185" strokeOpacity="0.6" strokeWidth="2" />
                <path d="M400,0 C400,18 700,14 700,34" fill="none" stroke="#FBBF24" strokeOpacity="0.6" strokeWidth="2" />
              </svg>
            </div>
          )}

          {/* Tier 2 Lead Agents + Tier 3 Sub-Agents */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {leads.map((lead) => {
              const st = COLOR_STYLES[lead.color];
              const Icon = DomainIcon(lead.domain);
              const children = specialistsByParent(lead.id);
              const dim = !matchesFilter(lead) && children.every((c) => !matchesFilter(c));

              return (
                <div key={lead.id} className={`flex flex-col gap-2 ${dim ? 'opacity-35' : ''}`}>
                  {/* Lead Card */}
                  <div
                    onClick={() => setSelectedId(lead.id)}
                    className={`rounded-xl p-2.5 bg-[#111C33] border transition-all cursor-pointer ${
                      selectedId === lead.id ? `${st.border} ring-1 ring-white/25` : `${st.border} hover:brightness-110`
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${st.iconBg}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-bold text-white leading-tight truncate">
                          {lead.name}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 text-[10px] text-slate-400">
                          <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[lead.status]}`} />
                          <span>{lead.status}</span>
                          <span>·</span>
                          <span className="tabular-nums">{lead.progress}%</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-2 leading-snug">
                      {lead.description}
                    </p>
                    <form
                      className="mt-2 flex gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        executeAgent(lead.id, nodePrompts[lead.id] ?? '');
                      }}
                    >
                      <input
                        type="text"
                        value={nodePrompts[lead.id] ?? ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setNodePrompts((p) => ({ ...p, [lead.id]: e.target.value }))}
                        placeholder="Prompt..."
                        className="flex-1 min-w-0 bg-[#080F1C] border border-slate-700/80 rounded px-2 py-1 text-[10px] text-white placeholder-slate-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={runningId === lead.id}
                        className="w-6 h-6 rounded bg-slate-700 hover:bg-sky-600 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Send className="w-2.5 h-2.5 text-white" />
                      </button>
                    </form>
                  </div>

                  {/* Connector stem */}
                  {children.length > 0 && (
                    <div className="mx-auto w-0.5 h-2.5 rounded-full" style={{ backgroundColor: st.line, opacity: 0.45 }} />
                  )}

                  {/* Tier 3 Specialist Sub-Agents */}
                  <div className="space-y-2">
                    {children.map((child) => {
                      const cst = COLOR_STYLES[child.color];
                      return (
                        <div
                          key={child.id}
                          onClick={() => setSelectedId(child.id)}
                          className={`rounded-lg p-2 bg-[#0F182B] border transition-all cursor-pointer ${
                            selectedId === child.id
                              ? `${cst.border} ring-1 ring-white/25`
                              : 'border-slate-700/80 hover:border-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-slate-100 truncate">
                              {child.name}
                            </span>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[child.status]}`} />
                          </div>
                          <div className="text-[9.5px] font-mono text-slate-500 truncate mt-0.5">
                            {child.workspace}
                          </div>
                          <div className="mt-1.5 h-1 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${child.progress}%`, backgroundColor: cst.line }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dependencies & Flow Diagram */}
          <div className="rounded-xl bg-[#0D1628] border border-slate-800 p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-sky-400" />
                Dependencies &amp; Execution Flow
              </span>
              <span className="hidden sm:inline">Orchestrates → Delegates → Validates → Maker-Checker Gate</span>
            </div>
            <svg viewBox="0 0 680 76" className="w-full h-16">
              <defs>
                <marker id="arrowBlue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#38BDF8" />
                </marker>
              </defs>
              <rect x="8" y="20" width="110" height="36" rx="8" fill="#1E1B4B" stroke="#F69139" />
              <text x="63" y="42" textAnchor="middle" className="fill-[#FFE8CF] text-[10px] font-semibold">Orchestrator</text>

              <line x1="118" y1="38" x2="152" y2="38" stroke="#38BDF8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />

              <rect x="155" y="10" width="120" height="56" rx="8" fill="#0F172A" stroke="#334155" />
              <text x="215" y="30" textAnchor="middle" className="fill-sky-300 text-[9.5px] font-semibold">Lead Units (4)</text>
              <text x="215" y="48" textAnchor="middle" className="fill-slate-400 text-[8.5px]">Ops · Fin · Risk · RAG</text>

              <line x1="275" y1="38" x2="310" y2="38" stroke="#38BDF8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />

              <rect x="313" y="10" width="118" height="56" rx="8" fill="#0F172A" stroke="#334155" />
              <text x="372" y="30" textAnchor="middle" className="fill-emerald-300 text-[9.5px] font-semibold">Specialists (8+)</text>
              <text x="372" y="48" textAnchor="middle" className="fill-slate-400 text-[8.5px]">RBAC Tool Execution</text>

              <line x1="431" y1="38" x2="466" y2="38" stroke="#38BDF8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />

              <rect x="469" y="20" width="96" height="36" rx="8" fill="#172554" stroke="#3B82F6" />
              <text x="517" y="42" textAnchor="middle" className="fill-sky-100 text-[9.5px] font-semibold">Audit &amp; Cite</text>

              <line x1="565" y1="38" x2="594" y2="38" stroke="#38BDF8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />

              <rect x="597" y="20" width="76" height="36" rx="8" fill="#451A03" stroke="#F59E0B" />
              <text x="635" y="42" textAnchor="middle" className="fill-amber-200 text-[9px] font-semibold">Approval</text>
            </svg>
          </div>
        </div>

        {/* Right Agent Inspector Panel */}
        {selected && (
          <div className="xl:col-span-3 bg-[#1B1338] border-t xl:border-t-0 xl:border-l border-slate-800 flex flex-col max-h-[680px]">
            <div className="p-3.5 border-b border-slate-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">{selected.name}</div>
                  <div className="text-[11px] text-slate-400">{selected.domain} · {selected.version}</div>
                </div>
                <span className="text-[10.5px] text-emerald-300 flex items-center gap-1 shrink-0">
                  <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[selected.status]}`} />
                  {selected.status}
                </span>
              </div>

              <div className="mt-3 flex gap-4 text-xs border-b border-slate-800">
                {(['Chat', 'Tools', 'Settings'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInspectorTab(t)}
                    className={`pb-2 border-b-2 font-medium transition-colors cursor-pointer ${
                      inspectorTab === t ? 'border-sky-400 text-sky-300' : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {inspectorTab === 'Chat' && (
              <>
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                  {(chatHistory[selected.id] ?? [
                    { role: 'agent' as const, text: `${selected.name} is ready. Purpose: ${selected.purpose}` },
                  ]).map((entry, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl leading-relaxed whitespace-pre-wrap ${
                        entry.role === 'user'
                          ? 'bg-sky-600/25 border border-sky-500/40 text-sky-100 ml-5'
                          : 'bg-[#14223B] border border-slate-700/70 text-slate-200 mr-3'
                      }`}
                    >
                      {entry.text}
                      {entry.execId && (
                        <div className="text-[10px] font-mono text-emerald-300 mt-1.5">{entry.execId} · Audited</div>
                      )}
                    </div>
                  ))}
                  {runningId === selected.id && (
                    <div className="flex items-center gap-2 text-sky-300 px-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Executing {selected.name}...</span>
                    </div>
                  )}
                  {error && <div className="text-[11px] text-rose-400">{error}</div>}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeAgent(selected.id, inspectorInput);
                  }}
                  className="p-3 border-t border-slate-800 flex gap-2"
                >
                  <input
                    type="text"
                    value={inspectorInput}
                    onChange={(e) => setInspectorInput(e.target.value)}
                    placeholder={`Ask ${selected.name}...`}
                    className="flex-1 min-w-0 bg-[#080F1C] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={runningId === selected.id || !inspectorInput.trim()}
                    className="px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}

            {inspectorTab === 'Tools' && (
              <div className="p-3.5 space-y-3 text-xs overflow-y-auto">
                <div>
                  <div className="text-slate-400 mb-1.5">Authorized Tools</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.tools.map((t) => (
                      <span key={t} className="px-2 py-1 rounded bg-slate-800 font-mono text-[10.5px] text-sky-200">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="flex justify-between"><span className="text-slate-400">Model Gateway</span><span className="font-mono text-white">{selected.model}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Accuracy Eval</span><span className="tabular-nums text-emerald-300">{selected.accuracy}%</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Tasks Completed</span><span className="tabular-nums text-white">{selected.tasksCompleted}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Owner</span><span className="text-white">{selected.owner}</span></div>
                </div>
              </div>
            )}

            {inspectorTab === 'Settings' && (
              <div className="p-3.5 space-y-4 text-xs overflow-y-auto">
                <div>
                  <div className="text-slate-400 mb-1">System Instructions</div>
                  <p className="text-[11px] bg-[#080F1C] p-2.5 rounded-lg border border-slate-800 text-slate-300 leading-relaxed">
                    {selected.systemInstructions}
                  </p>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Maker-Checker Approval Gate</span>
                  <button
                    type="button"
                    onClick={() => toggleApprovalPolicy(selected)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      selected.approvalRequired ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {selected.approvalRequired ? 'Required' : 'Optional'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleStatus(selected, 'Running')}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 font-medium cursor-pointer"
                  >
                    Set Running
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(selected, 'Paused')}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium cursor-pointer"
                  >
                    Pause
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Agent Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAgent}
            className="bg-[#1B1338] border border-slate-700 rounded-xl w-full max-w-md p-5 space-y-3.5 text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold">Register Specialized Banking Agent</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 hover:bg-slate-800 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Agent Name</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., FX Covenant Monitor"
                className="w-full bg-[#080F1C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Functional Area</label>
                <input
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="w-full bg-[#080F1C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Parent Lead</label>
                <select
                  value={newParent}
                  onChange={(e) => setNewParent(e.target.value)}
                  className="w-full bg-[#080F1C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Purpose &amp; Mandate</label>
              <textarea
                required
                rows={3}
                value={newPurpose}
                onChange={(e) => setNewPurpose(e.target.value)}
                placeholder="Describe authorized scope and escalation conditions..."
                className="w-full bg-[#080F1C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="px-3.5 py-2 text-xs text-slate-300 hover:text-white cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-xs font-semibold text-white cursor-pointer">
                Register Agent
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
