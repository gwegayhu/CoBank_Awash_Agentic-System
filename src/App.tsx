import { useState, useMemo, useEffect } from 'react';
import {
  Home,
  Cog,
  LineChart,
  Shield,
  ShieldAlert,
  Users,
  Landmark,
  Wallet,
  Scale,
  BookOpen,
  Target,
  Sparkles,
  Bot,
  FileText,
  Settings,
  ShieldCheck,
  ClipboardCheck,
  Network,
  HelpCircle,
  Server,
  Database,
} from 'lucide-react';
import type { AuthUser, NavRoute, PlatformSnapshot } from './types/banking';
import { apiFetch, setApiToken, setUnauthorizedHandler } from './lib/api';
import { AppShell, type NavItemConfig } from './components/AppShell';
import { PageHeader } from './components/ui/DesignSystem';
import { LoginScreen } from './components/LoginScreen';
import { CopilotPanel } from './components/CopilotPanel';
import { ExecutiveCockpitView } from './components/views/ExecutiveCockpitView';
import { DynamicIfrrPanel } from './components/DynamicIfrrPanel';
import { OperationsView } from './components/views/OperationsView';
import { TreasuryView } from './components/views/TreasuryView';
import { CreditView } from './components/views/CreditView';
import { RiskView } from './components/views/RiskView';
import { CustomerView } from './components/views/CustomerView';
import { AgentWorkspaceView } from './components/views/AgentWorkspaceView';
import { FraudGraphView } from './components/views/FraudGraphView';
import { FinancialView, RegulatoryView, StrategicView } from './components/views/DomainViews';
import { KnowledgeView } from './components/views/KnowledgeView';
import { ReportsView } from './components/views/ReportsView';
import { AdminView } from './components/views/AdminView';
import { ScamDefenseView } from './components/views/ScamDefenseView';
import { TracesEvalsView } from './components/views/TracesEvalsView';
import { OntologyWorkflowView } from './components/views/OntologyWorkflowView';
import { InfraIntelligenceView } from './components/views/InfraIntelligenceView';
import { AppDbIntelligenceView } from './components/views/AppDbIntelligenceView';

const NAV_PRIMARY: NavItemConfig[] = [
  { id: 'executive', route: 'executive', label: 'Executive Cockpit', icon: Home },
  { id: 'operations', route: 'operations', label: 'Operations Intelligence', icon: Cog },
  { id: 'infra', route: 'infra', label: 'Infrastructure Intelligence', icon: Server },
  { id: 'appdb', route: 'appdb', label: 'App & Database Intelligence', icon: Database },
  { id: 'financial', route: 'financial', label: 'Financial Intelligence', icon: LineChart },
  { id: 'risk', route: 'risk', label: 'Risk Intelligence', icon: Shield },
  { id: 'fraud', route: 'fraud', label: 'Fraud & Financial Crime', icon: ShieldAlert },
  { id: 'scam', route: 'scam', label: 'Scam Defense', icon: ShieldCheck },
  { id: 'customer', route: 'customer', label: 'Customer Intelligence', icon: Users },
  { id: 'credit', route: 'credit', label: 'Credit Intelligence', icon: Landmark },
  { id: 'treasury', route: 'treasury', label: 'Treasury Intelligence', icon: Wallet },
  { id: 'regulatory', route: 'regulatory', label: 'Regulatory Intelligence', icon: Scale },
  { id: 'strategic', route: 'strategic', label: 'Strategic Intelligence', icon: Target },
];

const NAV_ADMIN_SUBMENUS: NavItemConfig[] = [
  { id: 'copilot', route: 'copilot', label: 'Agentic Copilot', icon: Sparkles },
  { id: 'knowledge', route: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'agents', route: 'agents', label: 'Agent Management', icon: Bot },
  { id: 'traces', route: 'traces', label: 'Traces & Evals', icon: ClipboardCheck },
  { id: 'ontology', route: 'ontology', label: 'Ontology & Workflows', icon: Network },
  { id: 'reports', route: 'reports', label: 'Reports', icon: FileText },
  { id: 'admin', route: 'admin', label: 'Platform Administration', icon: Settings },
  { id: 'settings', route: 'admin', label: 'Settings', icon: Settings },
  { id: 'governance-support', route: 'reports', label: 'Governance Support', icon: HelpCircle },
];

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [snapshot, setSnapshot] = useState<PlatformSnapshot | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [route, setRoute] = useState<NavRoute>('executive');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copilotDocked, setCopilotDocked] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'success' | 'danger' } | null>(null);

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      setUser(null);
      setSnapshot(null);
      setProfileOpen(false);
      setNotifOpen(false);
      setAuthError(message || 'Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  function showToast(message: string, tone: 'info' | 'success' | 'danger' = 'info') {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4200);
  }

  async function completeSessionLogin(token: string) {
    setApiToken(token);
    const boot = await apiFetch<{ user: AuthUser; snapshot: PlatformSnapshot }>('/api/bootstrap');
    setUser(boot.user);
    setSnapshot(boot.snapshot);
    setRoute('executive');
  }

  async function handleSignIn(identifier: string, password: string) {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const loginRes = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      await completeSessionLogin(loginRes.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid username, email, or password.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network hiccup
    }
    setApiToken(null);
    setUser(null);
    setSnapshot(null);
    setProfileOpen(false);
  }

  async function refreshBootstrap() {
    try {
      const boot = await apiFetch<{ user: AuthUser; snapshot: PlatformSnapshot }>('/api/bootstrap');
      setSnapshot(boot.snapshot);
    } catch {
      // Keep current state on background refresh failure
    }
  }

  const searchResults = useMemo(() => {
    if (!snapshot || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const results: { label: string; sub: string; route: NavRoute }[] = [];

    for (const a of snapshot.agents) {
      if (a.name.toLowerCase().includes(q) || a.domain.toLowerCase().includes(q)) {
        results.push({ label: a.name, sub: `Agent · ${a.domain}`, route: 'agents' });
      }
    }
    for (const e of snapshot.exceptions) {
      if (e.description.toLowerCase().includes(q) || e.ref.toLowerCase().includes(q)) {
        results.push({ label: e.description, sub: `Exception · ${e.ref}`, route: 'operations' });
      }
    }
    for (const f of snapshot.fraudAlerts) {
      if (f.title.toLowerCase().includes(q) || f.entityName.toLowerCase().includes(q)) {
        results.push({ label: f.title, sub: `AML Alert · ${f.caseId}`, route: 'fraud' });
      }
    }
    for (const d of snapshot.documents) {
      if (d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)) {
        results.push({ label: d.title, sub: `Knowledge Base · ${d.category}`, route: 'knowledge' });
      }
    }
    for (const b of snapshot.branches) {
      if (b.name.toLowerCase().includes(q)) {
        results.push({ label: b.name, sub: `Branch · ${b.profitability}% ROE`, route: 'financial' });
      }
    }
    return results.slice(0, 7);
  }, [snapshot, searchQuery]);

  if (!user || !snapshot) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  const pendingApprovalsCount = snapshot.approvals.filter((a) => a.status === 'Pending').length;
  const openFraudCount = snapshot.fraudAlerts.filter((f) => f.status === 'Open' || f.status === 'Investigating').length;
  const totalNotifications = pendingApprovalsCount + (openFraudCount > 0 ? 1 : 0);

  const showDockedCopilot = route === 'executive' && copilotDocked;

  const handleAssistantClick = () => {
    if (route === 'executive') {
      setCopilotDocked((prev) => !prev);
    } else {
      setRoute('copilot');
    }
  };

  return (
    <>
      <AppShell
        user={user}
        snapshot={snapshot}
        route={route}
        onNavigate={setRoute}
        navPrimary={NAV_PRIMARY}
        navAdminSubmenus={NAV_ADMIN_SUBMENUS}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        searchResults={searchResults}
        notifOpen={notifOpen}
        setNotifOpen={setNotifOpen}
        profileOpen={profileOpen}
        setProfileOpen={setProfileOpen}
        totalNotifications={totalNotifications}
        pendingApprovalsCount={pendingApprovalsCount}
        openFraudCount={openFraudCount}
        onLogout={handleLogout}
        onAssistantClick={handleAssistantClick}
        dockedCopilot={
          showDockedCopilot ? (
            <aside className="hidden xl:flex w-[320px] shrink-0 p-4 pl-0 h-full overflow-hidden">
              <div className="w-full h-full">
                <CopilotPanel
                  user={user}
                  messages={snapshot.copilotMessages}
                  onMessagesUpdate={(copilotMessages) =>
                    setSnapshot((s) => (s ? { ...s, copilotMessages } : s))
                  }
                  onAuditRefresh={refreshBootstrap}
                  mode="docked"
                  onToggleExpand={() => setRoute('copilot')}
                  onCollapse={() => setCopilotDocked(false)}
                  onNavigate={setRoute}
                />
              </div>
            </aside>
          ) : undefined
        }
      >
        {route === 'executive' && (
          <ExecutiveCockpitView
            snapshot={snapshot}
            onNavigate={setRoute}
            onProposalCreated={refreshBootstrap}
            onToast={showToast}
          />
        )}
        {route === 'operations' && (
          <OperationsView
            snapshot={snapshot}
            onExceptionsChange={(exceptions) => setSnapshot((s) => (s ? { ...s, exceptions } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
        {route === 'infra' && (
          <InfraIntelligenceView
            onAuditRefresh={refreshBootstrap}
            onToast={showToast}
          />
        )}
        {route === 'appdb' && (
          <AppDbIntelligenceView
            onAuditRefresh={refreshBootstrap}
            onToast={showToast}
          />
        )}
        {route === 'financial' && <FinancialView snapshot={snapshot} />}
        {route === 'risk' && <RiskView snapshot={snapshot} />}
        {route === 'fraud' && (
          <FraudGraphView
            snapshot={snapshot}
            onFraudUpdate={(fraudAlerts) => setSnapshot((s) => (s ? { ...s, fraudAlerts } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
        {route === 'scam' && (
          <ScamDefenseView
            onFraudUpdate={(fraudAlerts, auditLogs) =>
              setSnapshot((s) => (s ? { ...s, fraudAlerts, auditLogs } : s))
            }
            onApprovalsUpdate={(approvals, auditLogs) =>
              setSnapshot((s) => (s ? { ...s, approvals, auditLogs } : s))
            }
            onToast={showToast}
          />
        )}
        {route === 'customer' && <CustomerView snapshot={snapshot} />}
        {route === 'credit' && (
          <CreditView snapshot={snapshot} onAuditRefresh={refreshBootstrap} />
        )}
        {route === 'treasury' && <TreasuryView snapshot={snapshot} />}
        {route === 'regulatory' && <RegulatoryView snapshot={snapshot} />}
        {route === 'knowledge' && (
          <KnowledgeView
            snapshot={snapshot}
            onDocumentsChange={(documents) => setSnapshot((s) => (s ? { ...s, documents } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
        {route === 'strategic' && (
          <StrategicView snapshot={snapshot} onNavigate={setRoute} />
        )}
        {route === 'copilot' && (
          <div className="space-y-4">
            <PageHeader
              variant="hero"
              eyebrow="AI Intelligence Workbench"
              title="Agentic Copilot"
              subtitle="Multi-agent executive assistant grounded strictly in validated banking data, policy citations, and maker-checker guardrails."
            />
            <DynamicIfrrPanel
              domain="copilot"
              onProposalCreated={refreshBootstrap}
              onToast={showToast}
            />
            <CopilotPanel
              user={user}
              messages={snapshot.copilotMessages}
              onMessagesUpdate={(copilotMessages) =>
                setSnapshot((s) => (s ? { ...s, copilotMessages } : s))
              }
              onAuditRefresh={refreshBootstrap}
              mode="full"
              onNavigate={setRoute}
            />
          </div>
        )}
        {route === 'agents' && (
          <AgentWorkspaceView
            snapshot={snapshot}
            onAgentsChange={(agents) => setSnapshot((s) => (s ? { ...s, agents } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
        {route === 'traces' && (
          <TracesEvalsView
            onAuditUpdate={(auditLogs) => setSnapshot((s) => (s ? { ...s, auditLogs } : s))}
            onToast={showToast}
          />
        )}
        {route === 'ontology' && (
          <OntologyWorkflowView
            onAuditUpdate={(auditLogs) => setSnapshot((s) => (s ? { ...s, auditLogs } : s))}
            onToast={showToast}
          />
        )}
        {route === 'reports' && (
          <ReportsView
            snapshot={snapshot}
            onReportsChange={(reports) => setSnapshot((s) => (s ? { ...s, reports } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
        {route === 'admin' && (
          <AdminView
            currentUser={user}
            snapshot={snapshot}
            onApprovalsChange={(approvals) => setSnapshot((s) => (s ? { ...s, approvals } : s))}
            onConnectorsChange={(connectors) => setSnapshot((s) => (s ? { ...s, connectors } : s))}
            onModulesChange={(modules) => setSnapshot((s) => (s ? { ...s, modules } : s))}
            onAuditRefresh={refreshBootstrap}
          />
        )}
      </AppShell>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : toast.tone === 'danger'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-[#E4E7F0] bg-white text-[#010066]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </>
  );
}
