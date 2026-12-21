import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Cpu,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AuthUser, NavRoute, PlatformSnapshot } from '../types/banking';
import { AwashAgenticBankMark } from './BrandMarks';

export interface NavItemConfig {
  id: string;
  route: NavRoute;
  label: string;
  icon: typeof Settings;
}

interface AppShellProps {
  user: AuthUser;
  snapshot: PlatformSnapshot;
  route: NavRoute;
  onNavigate: (route: NavRoute) => void;
  navPrimary: NavItemConfig[];
  navAdminSubmenus: NavItemConfig[];
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  searchResults: { label: string; sub: string; route: NavRoute }[];
  notifOpen: boolean;
  setNotifOpen: (open: boolean | ((o: boolean) => boolean)) => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean | ((o: boolean) => boolean)) => void;
  totalNotifications: number;
  pendingApprovalsCount: number;
  openFraudCount: number;
  onLogout: () => void;
  onAssistantClick: () => void;
  dockedCopilot?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  user,
  snapshot,
  route,
  onNavigate,
  navPrimary,
  navAdminSubmenus,
  mobileMenuOpen,
  setMobileMenuOpen,
  searchQuery,
  onSearchChange,
  searchOpen,
  setSearchOpen,
  searchResults,
  notifOpen,
  setNotifOpen,
  profileOpen,
  setProfileOpen,
  totalNotifications,
  pendingApprovalsCount,
  openFraudCount,
  onLogout,
  onAssistantClick,
  dockedCopilot,
  children,
}: AppShellProps) {
  const activeAgentCount = snapshot.agents.filter(
    (a) => a.status === 'Running' || a.status === 'Waiting'
  ).length;
  const healthyConnectors = snapshot.connectors.filter((c) => c.status === 'Connected').length;
  const totalConnectors = snapshot.connectors.length;
  const apiHealthy = totalConnectors === 0 || healthyConnectors / totalConnectors >= 0.6;

  const isAdminRouteActive = navAdminSubmenus.some((item) => item.route === route);
  const [domainsOpen, setDomainsOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(isAdminRouteActive);
  const [sidebarHidden, setSidebarHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cbe_sidebar_hidden') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebarHidden = () => {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cbe_sidebar_hidden', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Auto-expand Platform Admin & Governance when navigating to one of its submenus
  useEffect(() => {
    if (isAdminRouteActive) {
      setAdminOpen(true);
    }
  }, [isAdminRouteActive]);

  const allCollapsed = !domainsOpen && !adminOpen;

  const toggleAllVertical = () => {
    if (allCollapsed) {
      setDomainsOpen(true);
      setAdminOpen(true);
    } else {
      setDomainsOpen(false);
      setAdminOpen(false);
    }
  };

  const renderPrimaryBtn = (item: NavItemConfig) => {
    const Icon = item.icon;
    const active = route === item.route;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onNavigate(item.route);
          setMobileMenuOpen(false);
        }}
        className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium transition-all whitespace-nowrap cursor-pointer ${
          active
            ? 'bg-[#141A7A]/90 text-white border border-[#F69139]/45 shadow-xs'
            : 'text-[#CBD1EA] border border-transparent hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#F69139]"
          />
        )}
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FDB069]' : 'text-[#9EA8D4]'}`} />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const renderSubmenuBtn = (item: NavItemConfig) => {
    const Icon = item.icon;
    const active = route === item.route && item.id === item.route;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onNavigate(item.route);
          setMobileMenuOpen(false);
        }}
        className={`relative w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all whitespace-nowrap cursor-pointer ${
          active
            ? 'bg-[#141A7A]/90 text-white border border-[#F69139]/45 shadow-xs'
            : 'text-[#BFC7E3] border border-transparent hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1 bottom-1 w-[2.5px] rounded-r-full bg-[#F69139]"
          />
        )}
        <Icon
          className={`w-3.5 h-3.5 shrink-0 ${
            active
              ? 'text-[#FDB069]'
              : item.id === 'copilot'
              ? 'text-[#F69139]'
              : 'text-[#949EC9]'
          }`}
        />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const sidebarContent = (
    <div
      className="flex flex-col h-full text-[#E6E9F5] select-none border-r border-[#1E2478]"
      style={{
        background: 'linear-gradient(180deg, #05073A 0%, #080B4F 52%, #0D1166 100%)',
      }}
    >
      {/* Brand Header */}
      <div className="px-3.5 h-[58px] shrink-0 border-b border-[#1E2478]/90 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <AwashAgenticBankMark light />
        </div>
        <button
          type="button"
          onClick={toggleSidebarHidden}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[#CBD1EA] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          title="Hide navigation menu"
          aria-label="Hide navigation menu"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-[#CBD1EA] hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Vertical Collapse / Expand All Bar */}
      <div className="px-3 pt-2.5 pb-1 flex items-center justify-between text-[10.5px] text-[#949EC9]">
        <span className="uppercase tracking-wider font-semibold">Navigation</span>
        <button
          type="button"
          onClick={toggleAllVertical}
          title={allCollapsed ? 'Expand all menu sections' : 'Collapse all menu sections'}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/[0.08] text-[#CBD1EA] hover:text-white transition-colors cursor-pointer"
        >
          {allCollapsed ? (
            <>
              <ChevronsUpDown className="w-3 h-3" />
              <span>Expand</span>
            </>
          ) : (
            <>
              <ChevronsDownUp className="w-3 h-3" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>

      {/* Vertically Collapsible Navigation Groups */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto dark-scrollbar px-2.5 py-1.5 space-y-2">
        {/* Section 1: Intelligence Domains */}
        <div>
          <button
            type="button"
            onClick={() => setDomainsOpen((o) => !o)}
            aria-expanded={domainsOpen}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider text-[#9EA8D4] hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <span className="truncate">Intelligence Areas</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                domainsOpen ? 'rotate-0' : '-rotate-90'
              }`}
            />
          </button>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
              domainsOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden space-y-0.5">
              {navPrimary.map(renderPrimaryBtn)}
            </div>
          </div>
        </div>

        <div className="border-t border-[#1E2478]" />

        {/* Section 2: Platform Admin & Governance (Parent Menu with Submenus) */}
        <div>
          <button
            type="button"
            onClick={() => setAdminOpen((o) => !o)}
            aria-expanded={adminOpen}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer ${
              isAdminRouteActive && !adminOpen
                ? 'bg-[#141A7A]/90 text-white border border-[#F69139]/45'
                : 'text-[#DCE1F5] border border-transparent hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Settings className={`w-4 h-4 shrink-0 ${isAdminRouteActive ? 'text-[#FDB069]' : 'text-[#F69139]'}`} />
              <span className="truncate text-left">Platform Admin &amp; Gov.</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-white/[0.08] text-[#CBD1EA]">
                {navAdminSubmenus.length}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  adminOpen ? 'rotate-0' : '-rotate-90'
                }`}
              />
            </span>
          </button>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
              adminOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="ml-4 pl-2.5 border-l border-[#2A3291]/80 space-y-0.5 py-0.5">
                {navAdminSubmenus.map(renderSubmenuBtn)}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Bottom Governance Status Card */}
      <div className="px-2.5 py-2.5 border-t border-[#1E2478]">
        <button
          type="button"
          onClick={() => {
            onNavigate('admin');
            setMobileMenuOpen(false);
          }}
          className="w-full text-left rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-[#2A3291]/70 px-3 py-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11.5px] font-semibold text-white truncate">ALTA Account · Synthetic Demo</div>
              <div className="text-[10px] text-emerald-300/90 tabular-nums">
                {pendingApprovalsCount} pending approvals
              </div>
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#F4F6FA]">
      {/* Desktop Sidebar (Horizontally Hideable) */}
      <aside
        aria-hidden={sidebarHidden}
        className={`hidden lg:block shrink-0 h-full overflow-hidden transition-[width,opacity] duration-200 ease-in-out ${
          sidebarHidden ? 'w-0 opacity-0 pointer-events-none' : 'w-[240px] opacity-100'
        }`}
      >
        <div className="w-[240px] h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[264px] max-w-[84vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#040633]/65 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Elevated Dark Navy Top Utility Bar */}
        <header className="h-[58px] shrink-0 bg-[#060840] border-b border-[#1E2478] px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 max-w-md min-w-0">
            <button
              type="button"
              onClick={toggleSidebarHidden}
              className="hidden lg:inline-flex p-1.5 rounded-lg hover:bg-white/10 text-[#E6E9F5] transition-colors cursor-pointer shrink-0"
              title={sidebarHidden ? 'Show navigation menu' : 'Hide navigation menu'}
              aria-label={sidebarHidden ? 'Show navigation menu' : 'Hide navigation menu'}
              aria-expanded={!sidebarHidden}
            >
              {sidebarHidden ? <PanelLeftOpen className="w-4 h-4 text-[#FDB069]" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-[#E6E9F5] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#949EC9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search customers, transactions, insights..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-full bg-white/[0.07] border border-[#2A3291]/80 text-white placeholder:text-[#949EC9] focus:bg-white/[0.12] focus:outline-none focus:border-[#F69139]"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-10 z-50 bg-white rounded-xl border border-[#E4E7F0] shadow-xl py-1.5">
                  {searchResults.length > 0 ? (
                    searchResults.map((res, i) => (
                      <button
                        key={i}
                        type="button"
                        onMouseDown={() => {
                          onNavigate(res.route);
                          onSearchChange('');
                          setSearchOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[#FFF4EA] flex flex-col cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-[#010066] truncate">{res.label}</span>
                        <span className="text-[11px] text-slate-500">{res.sub}</span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3.5 py-2 text-xs text-slate-500">No matches found.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Live Status Pills */}
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E1366] border border-[#2A3291] hover:border-[#F69139]/70 text-[11px] font-medium text-[#E6E9F5] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              title="View Multi-Agent Tree"
            >
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span>Active AI Agents</span>
              <span className="text-emerald-300 font-semibold">{activeAgentCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('traces')}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E1366] border border-[#2A3291] hover:border-[#F69139]/70 text-[11px] font-medium text-[#E6E9F5] transition-colors cursor-pointer whitespace-nowrap"
              title="View Traces & API Health"
            >
              <Activity className={`w-3.5 h-3.5 ${apiHealthy ? 'text-[#FDB069]' : 'text-amber-400'}`} />
              <span>API Health</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-full hover:bg-white/10 text-[#E6E9F5] cursor-pointer"
              >
                <Bell className="w-[17px] h-[17px]" />
                {totalNotifications > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E11D48] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {totalNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 bg-white rounded-xl border border-[#E4E7F0] shadow-2xl p-3 space-y-2">
                  <div className="text-xs font-bold text-[#010066] px-1">Alerts &amp; Pending Actions</div>
                  {snapshot.approvals
                    .filter((a) => a.status === 'Pending')
                    .map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          onNavigate('admin');
                          setNotifOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg hover:bg-[#FFF4EA] text-xs cursor-pointer"
                      >
                        <div className="font-semibold text-[#111633]">{a.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.domain} · {a.createdAt}
                        </div>
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('fraud');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2 rounded-lg hover:bg-rose-50 text-xs border-t border-slate-100 cursor-pointer"
                  >
                    <div className="font-semibold text-[#C83D4B]">
                      {openFraudCount} active AML / Fraud case(s)
                    </div>
                    <div className="text-[11px] text-slate-500">Review Bluestone CBS entity graph</div>
                  </button>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-[#1E2478] hidden sm:block" />

            {/* User Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
              >
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#F69139]/60"
                />
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-white whitespace-nowrap">{user.name}</div>
                  <div className="text-[10.5px] text-[#BFC7E3] whitespace-nowrap">{user.role}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#949EC9] hidden md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 z-50 w-56 bg-white rounded-xl border border-[#E4E7F0] shadow-2xl py-1.5 text-xs">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <div className="font-semibold text-[#010066]">{user.name}</div>
                    <div className="text-[11px] text-slate-500">{user.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('admin');
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[#FFF4EA] text-slate-700 cursor-pointer"
                  >
                    Audit Trail &amp; Settings
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-[#C83D4B] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out / Switch Role
                  </button>
                </div>
              )}
            </div>

            {/* Primary AI Assistant Trigger */}
            <button
              type="button"
              onClick={onAssistantClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] border border-[#FDB069]/60 text-[#05073A] text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Assistant</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace + Optional Right Docked Copilot */}
        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 overflow-y-auto p-4 sm:p-5 min-w-0">
            {children}
          </main>
          {dockedCopilot}
        </div>
      </div>
    </div>
  );
}
