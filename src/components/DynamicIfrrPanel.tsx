import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  GitBranch,
  Info,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  UserPlus,
  X,
} from 'lucide-react';
import { apiFetch, getApiToken } from '../lib/api';
import { IFRR_COPY, IFRR_LANGUAGES } from '../lib/ifrrI18n';
import type { ApprovalItem, AuditLogEntry } from '../types/banking';
import type {
  IFRRCategory,
  IFRRDomain,
  IFRRItem,
  IFRRLanguage,
  IFRRLens,
  IFRRPanelResponse,
  IFRRSeverity,
} from '../types/ifrr';

interface DynamicIfrrPanelProps {
  domain: IFRRDomain;
  agentId?: string | null;
  scope?: Record<string, string>;
  defaultLens?: IFRRLens;
  theme?: 'light' | 'dark' | 'teal';
  onProposalCreated?: (approvals?: ApprovalItem[], auditLogs?: AuditLogEntry[]) => void;
  onToast?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

const CATEGORY_ORDER: IFRRCategory[] = ['insight', 'flag', 'risk', 'recommendation'];

const CATEGORY_META: Record<
  IFRRCategory,
  {
    icon: typeof Lightbulb;
    lightText: string;
    lightAccent: string;
    lightSurface: string;
    darkText: string;
    darkAccent: string;
    countLight: string;
    countDark: string;
  }
> = {
  insight: {
    icon: Lightbulb,
    lightText: 'text-[#0284C7]',
    lightAccent: 'border-[#BAE6FD] border-t-2 border-t-[#38BDF8]',
    lightSurface: 'bg-gradient-to-b from-[#F0F9FF]/80 to-white',
    darkText: 'text-sky-300',
    darkAccent: 'border-sky-500/35 border-t-2 border-t-sky-400',
    countLight: 'text-[#0284C7]',
    countDark: 'text-sky-300',
  },
  flag: {
    icon: AlertTriangle,
    lightText: 'text-[#B45309]',
    lightAccent: 'border-[#FDE68A] border-t-2 border-t-[#F59E0B]',
    lightSurface: 'bg-gradient-to-b from-[#FFFBEB]/85 to-white',
    darkText: 'text-amber-300',
    darkAccent: 'border-amber-500/35 border-t-2 border-t-amber-400',
    countLight: 'text-[#B45309]',
    countDark: 'text-amber-300',
  },
  risk: {
    icon: ShieldAlert,
    lightText: 'text-[#BE123C]',
    lightAccent: 'border-[#FECDD3] border-t-2 border-t-[#F43F5E]',
    lightSurface: 'bg-gradient-to-b from-[#FFF1F2]/85 to-white',
    darkText: 'text-rose-300',
    darkAccent: 'border-rose-500/35 border-t-2 border-t-rose-400',
    countLight: 'text-[#BE123C]',
    countDark: 'text-rose-300',
  },
  recommendation: {
    icon: CheckCircle2,
    lightText: 'text-[#4338CA]',
    lightAccent: 'border-[#C7D2FE] border-t-2 border-t-[#6366F1]',
    lightSurface: 'bg-gradient-to-b from-[#EEF2FF]/85 to-white',
    darkText: 'text-[#FDB069]',
    darkAccent: 'border-[#F69139]/40 border-t-2 border-t-[#F69139]',
    countLight: 'text-[#4338CA]',
    countDark: 'text-[#FDB069]',
  },
};

function CategoryMiniViz({ cat, dark }: { cat: IFRRCategory; dark: boolean }) {
  if (cat === 'insight') {
    return (
      <svg viewBox="0 0 48 16" className="w-11 h-4 shrink-0 opacity-85" aria-hidden="true">
        <polyline
          fill="none"
          stroke={dark ? '#38BDF8' : '#0284C7'}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points="2,13 11,9 19,11 28,5 36,7 46,2"
        />
      </svg>
    );
  }
  if (cat === 'flag') {
    const color = dark ? '#FBBF24' : '#D97706';
    return (
      <svg viewBox="0 0 36 16" className="w-9 h-4 shrink-0 opacity-85" aria-hidden="true">
        <rect x="2" y="9" width="4" height="6" rx="1" fill={color} opacity="0.55" />
        <rect x="9" y="6" width="4" height="9" rx="1" fill={color} opacity="0.7" />
        <rect x="16" y="10" width="4" height="5" rx="1" fill={color} opacity="0.6" />
        <rect x="23" y="3" width="4" height="12" rx="1" fill={color} />
        <rect x="30" y="7" width="4" height="8" rx="1" fill={color} opacity="0.8" />
      </svg>
    );
  }
  if (cat === 'risk') {
    return (
      <svg viewBox="0 0 36 18" className="w-9 h-4 shrink-0 opacity-85" aria-hidden="true">
        <path d="M4 16 A14 14 0 0 1 32 16" fill="none" stroke={dark ? '#334155' : '#FFE4E6'} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M4 16 A14 14 0 0 1 25 5" fill="none" stroke={dark ? '#FB7185' : '#E11D48'} strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="18" cy="15" r="2" fill={dark ? '#FDA4AF' : '#9F1239'} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 16" className="w-9 h-4 shrink-0 opacity-85" aria-hidden="true">
      <circle cx="6" cy="12" r="2" fill={dark ? '#818CF8' : '#6366F1'} opacity="0.5" />
      <circle cx="16" cy="8" r="2.2" fill={dark ? '#818CF8' : '#6366F1'} opacity="0.75" />
      <circle cx="28" cy="4" r="2.5" fill={dark ? '#A5B4FC' : '#4338CA'} />
      <path d="M6 12L16 8L28 4" stroke={dark ? '#818CF8' : '#6366F1'} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function SeverityLabel({ severity, dark }: { severity: IFRRSeverity; dark: boolean }) {
  const map: Record<IFRRSeverity, { label: string; cls: string; Icon: typeof Info }> = {
    critical: {
      label: 'Critical',
      cls: dark
        ? 'bg-rose-500/15 text-rose-200 border border-rose-400/30'
        : 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]',
      Icon: ShieldAlert,
    },
    high: {
      label: 'High',
      cls: dark
        ? 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
        : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
      Icon: AlertTriangle,
    },
    medium: {
      label: 'Medium',
      cls: dark
        ? 'bg-[#F69139]/15 text-[#FFE0BE] border border-[#F69139]/35'
        : 'bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE]',
      Icon: Info,
    },
    low: {
      label: 'Low',
      cls: dark
        ? 'bg-slate-700/40 text-slate-200 border border-slate-600/40'
        : 'bg-slate-100 text-slate-600 border border-slate-200',
      Icon: Info,
    },
    info: {
      label: 'Measured',
      cls: dark
        ? 'bg-sky-500/15 text-sky-200 border border-sky-400/30'
        : 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]',
      Icon: CheckCircle2,
    },
  };
  const m = map[severity];
  const Icon = m.Icon;
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none ${m.cls}`}>
      <Icon className="w-2.5 h-2.5 shrink-0" />
      <span>{m.label}</span>
    </span>
  );
}

function formatClock(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

function formatAge(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'now';
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export function DynamicIfrrPanel({
  domain,
  agentId = null,
  scope = {},
  defaultLens = 'business',
  theme = 'light',
  onProposalCreated,
  onToast,
}: DynamicIfrrPanelProps) {
  const isDark = theme === 'dark' || theme === 'teal';
  const [lens, setLens] = useState<IFRRLens>(defaultLens);
  const [language, setLanguage] = useState<IFRRLanguage>('en');
  const [collapsed, setCollapsed] = useState(false);
  const [expandedCat, setExpandedCat] = useState<IFRRCategory | null>(null);
  const [localBranch, setLocalBranch] = useState<string>('All');
  const [localRange, setLocalRange] = useState<string>('All');
  const [panel, setPanel] = useState<IFRRPanelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedChainId, setSelectedChainId] = useState<string | null>(null);
  const [drawerItem, setDrawerItem] = useState<IFRRItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [assignInput, setAssignInput] = useState('');
  const [showAssign, setShowAssign] = useState(false);
  const [showSnooze, setShowSnooze] = useState(false);
  const [feedbackReason, setFeedbackReason] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const [criticalAnnouncement, setCriticalAnnouncement] = useState('');
  const announcedCriticalRef = useRef<Set<string>>(new Set());

  const copy = IFRR_COPY[language];

  const effectiveScope = useMemo(() => {
    const merged: Record<string, string> = { ...scope };
    if (localBranch !== 'All') merged.branch = localBranch;
    if (localRange !== 'All') merged.range = localRange;
    return merged;
  }, [scope, localBranch, localRange]);

  const scopeKey = useMemo(() => JSON.stringify(effectiveScope), [effectiveScope]);

  const loadPanel = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading((prev) => (panel ? prev : true));
      setError(null);
      try {
        const data = isManualRefresh
          ? await apiFetch<IFRRPanelResponse>('/api/v1/ifrr/refresh', {
              method: 'POST',
              body: JSON.stringify({
                domain,
                agent_id: agentId,
                lens,
                scope: effectiveScope,
                language,
              }),
            })
          : await apiFetch<IFRRPanelResponse>(
              `/api/v1/ifrr/panel?domain=${encodeURIComponent(domain)}&agent_id=${encodeURIComponent(
                agentId ?? ''
              )}&lens=${encodeURIComponent(lens)}&scope=${encodeURIComponent(
                scopeKey
              )}&language=${encodeURIComponent(language)}`
            );
        setPanel(data);

        // Announce new Critical items once via assertive ARIA live region
        const allItems = CATEGORY_ORDER.flatMap((c) => data.groups[c]);
        const newCritical = allItems.find(
          (i) => i.severity === 'critical' && !announcedCriticalRef.current.has(i.item_id)
        );
        if (newCritical) {
          announcedCriticalRef.current.add(newCritical.item_id);
          setCriticalAnnouncement(`Critical ${newCritical.category}: ${newCritical.title}`);
        }
        // Keep drawer item fresh if open
        setDrawerItem((curr) => {
          if (!curr) return null;
          return allItems.find((i) => i.item_id === curr.item_id) ?? curr;
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to evaluate IFRR panel.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [domain, agentId, lens, scopeKey, language]
  );

  useEffect(() => {
    loadPanel(false);
  }, [loadPanel]);

  // Authenticated SSE stream for live updates (no token in query string)
  useEffect(() => {
    const token = getApiToken();
    if (!token) return;
    const ctrl = new AbortController();

    async function connect() {
      try {
        const res = await fetch('/api/v1/ifrr/stream', {
          headers: { Authorization: `Bearer ${token}` },
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!ctrl.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';
          for (const chunk of chunks) {
            if (chunk.includes('event: item.') || chunk.includes('event: rule.') || chunk.includes('event: panel.')) {
              loadPanel(false);
            }
          }
        }
      } catch {
        // Ignore abort or transient stream drop; manual Refresh still works
      }
    }
    connect();
    return () => ctrl.abort();
  }, [loadPanel]);

  // Close drawer with Escape key
  useEffect(() => {
    if (!drawerItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerItem]);

  const allActiveItems = useMemo(
    () => (panel ? CATEGORY_ORDER.flatMap((c) => panel.groups[c]) : []),
    [panel]
  );

  const highestSeverityItem = useMemo(() => {
    if (!allActiveItems.length) return null;
    const rank: Record<IFRRSeverity, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };
    return [...allActiveItems].sort((a, b) => rank[b.severity] - rank[a.severity] || b.score.total - a.score.total)[0];
  }, [allActiveItems]);

  const totalCount = panel
    ? panel.counts.insight + panel.counts.flag + panel.counts.risk + panel.counts.recommendation
    : 0;

  const chainSiblings = useMemo(() => {
    if (!drawerItem?.chain_id) return [];
    return allActiveItems.filter((i) => i.chain_id === drawerItem.chain_id);
  }, [drawerItem, allActiveItems]);

  function handleSelectItem(item: IFRRItem) {
    if (item.chain_id) {
      setSelectedChainId((prev) => (prev === item.chain_id ? null : item.chain_id));
    }
  }

  function openWhyDrawer(item: IFRRItem) {
    setDrawerItem(item);
    if (item.chain_id) setSelectedChainId(item.chain_id);
    setShowAssign(false);
    setShowSnooze(false);
    setShowFeedback(false);
    setAssignInput(item.owner_user ?? '');
  }

  async function runAction(fn: () => Promise<void>) {
    setActionBusy(true);
    try {
      await fn();
      await loadPanel(false);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Action failed.', 'danger');
    } finally {
      setActionBusy(false);
    }
  }

  const containerCls =
    theme === 'dark'
      ? 'bg-[#171230]/95 border-[#32245E] text-slate-100'
      : theme === 'teal'
      ? 'bg-[#034742]/95 border-teal-400/30 text-white'
      : 'bg-white border-[#E4E7F0] text-[#010066] shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

  const cardBg =
    theme === 'dark'
      ? 'bg-[#1E173B] text-slate-100'
      : theme === 'teal'
      ? 'bg-[#055852] text-white'
      : 'text-[#111633]';

  const mutedText =
    theme === 'dark' ? 'text-slate-400' : theme === 'teal' ? 'text-teal-100/75' : 'text-slate-500';

  const controlCls =
    theme === 'dark'
      ? 'bg-slate-900 border-slate-700 text-slate-200'
      : theme === 'teal'
      ? 'bg-[#023C38] border-teal-400/30 text-teal-50'
      : 'bg-white border-slate-200 text-slate-700';

  return (
    <>
      <section
        role="region"
        aria-label={copy.stripTitle}
        className={`sticky top-0 z-20 rounded-xl border backdrop-blur-sm transition-opacity ${containerCls}`}
      >
        {/* Single assertive announcement for new critical item */}
        <div className="sr-only" aria-live="assertive" aria-atomic="true">
          {criticalAnnouncement}
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {panel ? `${totalCount} active IFRR items` : ''}
        </div>

        {/* Strip Toolbar */}
        <div className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 ${collapsed ? '' : isDark ? 'border-b border-white/10' : 'border-b border-slate-100'}`}>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className={`text-xs font-bold whitespace-nowrap shrink-0 ${isDark ? 'text-white' : 'text-[#010066]'}`}>
              {copy.stripTitle}
            </span>
            <span className={`text-[10.5px] font-medium whitespace-nowrap shrink-0 ${mutedText}`}>
              SYNTHETIC DATA
            </span>
            {panel && (
              <span className={`hidden md:inline text-[10.5px] tabular-nums whitespace-nowrap shrink-0 ${mutedText}`}>
                · {copy.evaluated} {formatClock(panel.evaluated_at)} · {copy.dataAsOf} {formatClock(panel.data_as_of)}
              </span>
            )}
            {collapsed && (
              <span className={`text-[11px] tabular-nums truncate ${mutedText}`}>
                · I {panel?.counts.insight ?? 0} · F {panel?.counts.flag ?? 0} · R {panel?.counts.risk ?? 0} · Rec {panel?.counts.recommendation ?? 0}
                {highestSeverityItem ? ` · ${highestSeverityItem.title}` : ` · ${copy.noActiveItems}`}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Business / Agent-Health Lens Toggle */}
            {(panel?.can_view_agent_health || defaultLens === 'agent_health') && (
              <div
                className={`inline-flex items-center p-0.5 rounded-lg border ${
                  isDark ? 'bg-slate-900/70 border-white/15' : 'bg-slate-100 border-slate-200'
                }`}
                role="tablist"
                aria-label="IFRR Lens"
              >
                {(['business', 'agent_health'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="tab"
                    aria-selected={lens === l}
                    onClick={() => {
                      setLens(l);
                      setSelectedChainId(null);
                    }}
                    className={`px-2 py-1 text-[10.5px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 ${
                      lens === l
                        ? isDark
                          ? 'bg-[#1A2499] text-white'
                          : 'bg-white text-[#010066] shadow-xs'
                        : isDark
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-[#010066]'
                    }`}
                  >
                    {l === 'business' ? copy.businessLens : copy.agentHealthLens}
                  </button>
                ))}
              </div>
            )}

            {/* Scope Filters */}
            {!collapsed && (
              <>
                <select
                  aria-label="Scope branch filter"
                  value={localBranch}
                  onChange={(e) => setLocalBranch(e.target.value)}
                  className={`text-[10.5px] font-medium px-2 py-1 rounded-md border focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer ${controlCls}`}
                >
                  <option value="All">All branches</option>
                  <option value="Addis Ababa">Addis Ababa</option>
                  <option value="Head Office">Head Office</option>
                  <option value="Jimma">Jimma (quiet)</option>
                </select>
                <select
                  aria-label="Scope date window"
                  value={localRange}
                  onChange={(e) => setLocalRange(e.target.value)}
                  className={`text-[10.5px] font-medium px-2 py-1 rounded-md border focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer ${controlCls}`}
                >
                  <option value="All">All windows</option>
                  <option value="1h">Last 1h</option>
                  <option value="7d">Last 7d</option>
                </select>
                <select
                  aria-label="IFRR language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as IFRRLanguage)}
                  className={`text-[10.5px] font-medium px-1.5 py-1 rounded-md border focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer ${controlCls}`}
                >
                  {IFRR_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="button"
              onClick={() => loadPanel(true)}
              disabled={refreshing}
              title={copy.refresh}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-sky-500 ${controlCls}`}
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{copy.refresh}</span>
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 ${controlCls}`}
            >
              {collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
              <span className="hidden sm:inline">{collapsed ? copy.expand : copy.collapse}</span>
            </button>
          </div>
        </div>

        {/* Chain / Partial / Error Notices */}
        {!collapsed && (selectedChainId || (panel?.partial_sources?.length ?? 0) > 0 || error) && (
          <div className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 text-[11px] ${isDark ? 'bg-white/[0.04] border-b border-white/10' : 'bg-slate-50/90 border-b border-slate-100'}`}>
            <div className="flex flex-wrap items-center gap-3">
              {error && <span className="text-rose-600 font-medium">{error}</span>}
              {!error && panel && panel.partial_sources.length > 0 && (
                <span className={isDark ? 'text-amber-300' : 'text-[#B57C14]'}>
                  {copy.partialPrefix}: {panel.partial_sources.join(', ')}
                </span>
              )}
              {selectedChainId && (
                <span className={`inline-flex items-center gap-1.5 font-semibold ${isDark ? 'text-sky-300' : 'text-[#1A2499]'}`}>
                  <GitBranch className="w-3 h-3" />
                  {copy.chainSelected}: {selectedChainId}
                </span>
              )}
            </div>
            {selectedChainId && (
              <button
                type="button"
                onClick={() => setSelectedChainId(null)}
                className={`text-[10.5px] font-semibold underline cursor-pointer ${isDark ? 'text-slate-300' : 'text-slate-600'}`}
              >
                {copy.clearChain}
              </button>
            )}
          </div>
        )}

        {/* 4 Equal Cards */}
        {!collapsed && (
          <div className="p-3">
            {loading && !panel ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {CATEGORY_ORDER.map((c) => (
                  <div
                    key={c}
                    className={`h-[104px] rounded-lg border animate-pulse ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'}`}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {CATEGORY_ORDER.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const Icon = meta.icon;
                  const items = panel?.groups[cat] ?? [];
                  const maxVisible = expandedCat === cat ? 3 : 1;
                  const visibleItems = items.slice(0, maxVisible);
                  const hasChainHighlight = Boolean(
                    selectedChainId && items.some((i) => i.chain_id === selectedChainId)
                  );

                  return (
                    <div
                      key={cat}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 transition-all ${cardBg} ${
                        !isDark ? meta.lightSurface : ''
                      } ${
                        hasChainHighlight
                          ? isDark
                            ? 'ring-2 ring-[#FDB069] border-[#FDB069]'
                            : 'ring-2 ring-[#15218A]/60 border-[#1A2499]'
                          : isDark
                          ? meta.darkAccent
                          : meta.lightAccent
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className={`flex items-center gap-1.5 text-xs font-bold ${isDark ? meta.darkText : meta.lightText}`}>
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.categories[cat]}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <CategoryMiniViz cat={cat} dark={isDark} />
                          <span className={`text-sm font-bold tabular-nums ${isDark ? meta.countDark : meta.countLight}`}>
                            {items.length}
                          </span>
                        </div>
                      </div>

                      {items.length === 0 ? (
                        <div className="py-1.5 space-y-0.5">
                          <div className={`text-xs font-medium ${mutedText}`}>{copy.empty[cat]}</div>
                          {panel && (
                            <div className={`text-[10.5px] tabular-nums ${mutedText}`}>
                              {copy.evaluated} {formatClock(panel.evaluated_at)} · {copy.dataAsOf} {formatClock(panel.data_as_of)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {visibleItems.map((item) => {
                            const isLinked = Boolean(selectedChainId && item.chain_id === selectedChainId);
                            const isMuted = Boolean(selectedChainId && !isLinked);
                            return (
                              <div
                                key={item.item_id}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleSelectItem(item)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectItem(item);
                                  }
                                }}
                                className={`space-y-1 cursor-pointer transition-opacity focus-visible:outline-2 focus-visible:outline-sky-500 rounded-md ${
                                  isMuted ? 'opacity-45' : 'opacity-100'
                                } ${item.status === 'acknowledged' ? 'opacity-70' : ''}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <SeverityLabel severity={item.severity} dark={isDark} />
                                  <span className={`text-[10.5px] tabular-nums ${mutedText}`}>
                                    {item.key_metric} · {formatAge(item.data_as_of)}
                                  </span>
                                </div>
                                <div className={`text-xs font-semibold leading-snug line-clamp-1 ${isDark ? 'text-white' : 'text-[#010066]'}`}>
                                  {item.title}
                                </div>
                                <div className={`text-[11px] leading-snug line-clamp-1 ${mutedText}`}>
                                  {item.statement}
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span className={`text-[10.5px] truncate ${mutedText}`}>
                                    {item.owner_user ?? item.owner_role}
                                    {item.status === 'acknowledged' ? ` · ${copy.acknowledged}` : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openWhyDrawer(item);
                                    }}
                                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:underline ${
                                      isDark ? 'text-sky-300' : 'text-[#1A2499]'
                                    }`}
                                  >
                                    <Eye className="w-3 h-3" />
                                    {copy.whyAmISeeing}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setExpandedCat((curr) => (curr === cat ? null : cat))}
                          className={`text-left text-[10.5px] font-semibold cursor-pointer hover:underline ${
                            isDark ? 'text-slate-300' : 'text-[#010066]'
                          }`}
                        >
                          {expandedCat === cat ? 'Show less' : `${copy.viewAll} (${items.length})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {panel && panel.recently_resolved.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-200/40">
                <button
                  type="button"
                  onClick={() => setShowResolved((s) => !s)}
                  className={`text-[10.5px] font-medium cursor-pointer hover:underline ${mutedText}`}
                >
                  Recently resolved ({panel.recently_resolved.length})
                </button>
                {showResolved && (
                  <div className={`mt-1 text-[11px] space-y-0.5 ${mutedText}`}>
                    {panel.recently_resolved.map((r) => (
                      <div key={r.item_id}>
                        {r.rule_id} · {r.title}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* "Why am I seeing this?" Detail Drawer */}
      {drawerItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label={copy.whyAmISeeing}
          onClick={() => setDrawerItem(null)}
        >
          <div
            className="w-full max-w-lg h-full bg-white text-[#111633] border-l border-slate-200 shadow-xl overflow-y-auto flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-3 z-10">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-[#010066]">{drawerItem.rule_id} v{drawerItem.rule_version}</span>
                  <span>·</span>
                  <span className="capitalize">{drawerItem.category}</span>
                  <span>·</span>
                  <SeverityLabel severity={drawerItem.severity} dark={false} />
                </div>
                <h2 className="text-base font-bold text-[#010066] leading-snug">{drawerItem.title}</h2>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  SYNTHETIC DATA · {copy.dataAsOf} {formatClock(drawerItem.data_as_of)} · Confidence {Math.round(drawerItem.confidence * 100)}%
                </div>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setDrawerItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 flex-1">
              {/* Statement */}
              <div className="space-y-2">
                <p className="text-sm text-slate-700 leading-relaxed">{drawerItem.statement}</p>
                {drawerItem.data_stale && drawerItem.stale_note && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {drawerItem.stale_note}
                  </div>
                )}
                {drawerItem.exposure && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs space-y-1">
                    <div className="font-semibold text-[#C83D4B] tabular-nums">
                      Quantified exposure: {drawerItem.exposure.unit} {drawerItem.exposure.amount.toLocaleString()}
                      {drawerItem.likelihood_band ? ` · Likelihood: ${drawerItem.likelihood_band}` : ''}
                      {drawerItem.horizon ? ` · Horizon: ${drawerItem.horizon}` : ''}
                    </div>
                    <div className="text-slate-600">Assumptions: {drawerItem.exposure.assumptions}</div>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={actionBusy || drawerItem.status === 'acknowledged'}
                    onClick={() =>
                      runAction(async () => {
                        const res = await apiFetch<{ item: IFRRItem }>(
                          `/api/v1/ifrr/items/${drawerItem.item_id}/acknowledge`,
                          { method: 'POST' }
                        );
                        setDrawerItem(res.item);
                        onToast?.('IFRR item acknowledged.', 'success');
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#010066] cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {drawerItem.status === 'acknowledged' ? copy.acknowledged : copy.acknowledge}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowSnooze((s) => !s);
                      setShowAssign(false);
                      setShowFeedback(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {copy.snooze}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAssign((s) => !s);
                      setShowSnooze(false);
                      setShowFeedback(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {copy.assign}
                  </button>

                  {drawerItem.category === 'recommendation' && (
                    <button
                      type="button"
                      disabled={actionBusy || Boolean(drawerItem.proposal_id)}
                      onClick={() =>
                        runAction(async () => {
                          const res = await apiFetch<{
                            item: IFRRItem;
                            approvalId: string;
                            approvals: ApprovalItem[];
                            auditLogs: AuditLogEntry[];
                          }>(`/api/v1/ifrr/items/${drawerItem.item_id}/promote`, { method: 'POST' });
                          setDrawerItem(res.item);
                          onProposalCreated?.(res.approvals, res.auditLogs);
                          onToast?.(`${copy.proposalCreated}: ${res.approvalId}`, 'success');
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {drawerItem.proposal_id ? `Proposed (${drawerItem.proposal_id})` : copy.createProposal}
                    </button>
                  )}
                </div>

                {showSnooze && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                    {([
                      ['1d', '1 day'],
                      ['7d', '7 days'],
                      ['until_change', 'Until condition changes'],
                    ] as const).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          runAction(async () => {
                            await apiFetch(`/api/v1/ifrr/items/${drawerItem.item_id}/snooze`, {
                              method: 'POST',
                              body: JSON.stringify({ mode }),
                            });
                            setDrawerItem(null);
                            onToast?.(`Item snoozed (${label}).`, 'info');
                          })
                        }
                        className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {showAssign && (
                  <form
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (assignInput.trim().length < 2) return;
                      runAction(async () => {
                        const res = await apiFetch<{ item: IFRRItem }>(
                          `/api/v1/ifrr/items/${drawerItem.item_id}/assign`,
                          { method: 'POST', body: JSON.stringify({ owner: assignInput.trim() }) }
                        );
                        setDrawerItem(res.item);
                        setShowAssign(false);
                        onToast?.(`Assigned to ${assignInput.trim()}.`, 'success');
                      });
                    }}
                  >
                    <input
                      type="text"
                      value={assignInput}
                      onChange={(e) => setAssignInput(e.target.value)}
                      placeholder="Assign owner name..."
                      className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="px-3 py-1.5 rounded-md bg-[#1A2499] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAction(async () => {
                        const res = await apiFetch<{ item: IFRRItem }>(
                          `/api/v1/ifrr/items/${drawerItem.item_id}/feedback`,
                          { method: 'POST', body: JSON.stringify({ rating: 'useful', reason: feedbackReason || 'Actionable' }) }
                        );
                        setDrawerItem(res.item);
                        onToast?.('Marked useful.', 'success');
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-emerald-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                  >
                    <ThumbsUp className="w-3 h-3 text-[#16845B]" /> {copy.useful}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeedback((s) => !s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-rose-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                  >
                    <ThumbsDown className="w-3 h-3 text-[#C83D4B]" /> {copy.notUseful}
                  </button>
                </div>

                {showFeedback && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feedbackReason}
                      onChange={(e) => setFeedbackReason(e.target.value)}
                      placeholder="Reason (e.g., noisy, duplicate, expected)"
                      className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(async () => {
                          const res = await apiFetch<{ item: IFRRItem }>(
                            `/api/v1/ifrr/items/${drawerItem.item_id}/feedback`,
                            { method: 'POST', body: JSON.stringify({ rating: 'not_useful', reason: feedbackReason }) }
                          );
                          setDrawerItem(res.item);
                          setFeedbackReason('');
                          setShowFeedback(false);
                          onToast?.('Feedback recorded.', 'info');
                        })
                      }
                      className="px-3 py-1.5 rounded-md bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Submit
                    </button>
                  </div>
                )}
              </div>

              {/* Linked Chain */}
              {chainSiblings.length > 1 && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="text-xs font-bold text-[#010066]">{copy.chainTitle}</div>
                  <div className="space-y-1.5">
                    {chainSiblings.map((sib) => (
                      <button
                        key={sib.item_id}
                        type="button"
                        onClick={() => setDrawerItem(sib)}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                          sib.item_id === drawerItem.item_id
                            ? 'border-[#1A2499] bg-sky-50/70'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold capitalize text-[#010066]">{sib.category}</span>
                          <span className="text-[10.5px] tabular-nums text-slate-500">{sib.key_metric}</span>
                        </div>
                        <div className="text-slate-600 truncate mt-0.5">{sib.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Rule & Trigger */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-[#010066]">{copy.ruleTitle}</div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <dt className="text-slate-500">Rule / Version</dt>
                  <dd className="font-mono font-medium tabular-nums">{drawerItem.rule_id} v{drawerItem.rule_version}</dd>
                  <dt className="text-slate-500">Trigger Type</dt>
                  <dd className="capitalize">{drawerItem.trigger.type.replace('_', ' ')}</dd>
                  <dt className="text-slate-500">Source</dt>
                  <dd>{drawerItem.trigger.source}</dd>
                  <dt className="text-slate-500">Threshold</dt>
                  <dd className="tabular-nums">{drawerItem.trigger.threshold_label}</dd>
                  <dt className="text-slate-500">Persistence</dt>
                  <dd>{drawerItem.trigger.persistence}</dd>
                  <dt className="text-slate-500">Priority Score</dt>
                  <dd className="font-mono tabular-nums font-semibold">
                    {drawerItem.score.total} (S:{drawerItem.score.severity} C:{drawerItem.score.confidence} E:{drawerItem.score.exposure} U:{drawerItem.score.urgency})
                  </dd>
                </dl>
              </div>

              {/* Variables */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-[#010066]">Computed Variables</div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    {Object.entries(drawerItem.variables).map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-1.5 font-mono text-slate-500">{k}</td>
                        <td className="py-1.5 text-right font-mono font-semibold tabular-nums text-[#010066]">
                          {String(v)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Evidence Ledger Drill-through */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-[#010066]">{copy.evidenceTitle}</div>
                <div className="space-y-2">
                  {drawerItem.evidence.map((ev) => (
                    <div key={ev.evidence_id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#010066]">{ev.label}</span>
                        <span className="font-mono text-[10.5px] text-slate-500">{ev.evidence_id}</span>
                      </div>
                      <div className="text-slate-700 font-medium tabular-nums">{ev.value}</div>
                      <div className="text-[10.5px] font-mono text-slate-500">
                        {ev.tool} · {ev.source_ref} · as of {formatClock(ev.as_of)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-[#010066]">{copy.timelineTitle}</div>
                <div className="space-y-1.5 text-xs">
                  {drawerItem.history.map((h) => (
                    <div key={h.id} className="border-b border-slate-100 pb-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold capitalize text-slate-700">{h.type} · {h.actor}</span>
                        <span className="tabular-nums">{formatClock(h.timestamp)}</span>
                      </div>
                      <div className="text-slate-600 mt-0.5">{h.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
