import { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Check, X, UserPlus, KeyRound } from 'lucide-react';
import type {
  ApprovalItem,
  AuditChainStatus,
  AuthUser,
  ConnectorRecord,
  ModuleLicense,
  PlatformSnapshot,
  UserRole,
} from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';

interface DirectoryUser {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  title: string;
  active: boolean;
  passwordSet: boolean;
  createdAt: string;
}

interface Props {
  currentUser: AuthUser;
  snapshot: PlatformSnapshot;
  onApprovalsChange: (approvals: ApprovalItem[]) => void;
  onConnectorsChange: (connectors: ConnectorRecord[]) => void;
  onModulesChange: (modules: ModuleLicense[]) => void;
  onAuditRefresh: () => void;
}

const USER_ROLE_OPTIONS: UserRole[] = [
  'Executive (CEO Office)',
  'Operations Officer',
  'Risk & Compliance Officer',
  'Platform Administrator',
];

export function AdminView({
  currentUser,
  snapshot,
  onApprovalsChange,
  onConnectorsChange,
  onModulesChange,
  onAuditRefresh,
}: Props) {
  const canManageUsers =
    currentUser.role === 'Platform Administrator' || currentUser.role === 'Executive (CEO Office)';
  const [tab, setTab] = useState<'approvals' | 'users' | 'connectors' | 'modules' | 'audit'>('approvals');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [chainStatus, setChainStatus] = useState<AuditChainStatus | null>(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // User Directory State
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Operations Officer');
  const [newDepartment, setNewDepartment] = useState('');
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'users' || !canManageUsers) return;
    setUsersLoading(true);
    setActionError(null);
    apiFetch<{ users: DirectoryUser[] }>('/api/admin/users')
      .then((res) => setUsers(res.users))
      .catch((err) => setActionError(err instanceof Error ? err.message : 'Unable to load user directory.'))
      .finally(() => setUsersLoading(false));
  }, [tab, canManageUsers]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setUserNotice(null);
    setCreatingUser(true);
    try {
      const res = await apiFetch<{ user: DirectoryUser; users: DirectoryUser[] }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          username: newUsername.trim(),
          email: newEmail.trim(),
          phone: newPhone.trim(),
          password: newPassword,
          role: newRole,
          department: newDepartment.trim() || undefined,
        }),
      });
      setUsers(res.users);
      setNewName('');
      setNewUsername('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setNewDepartment('');
      setUserNotice(`Created account for ${res.user.name} (${res.user.username}).`);
      onAuditRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create user account.');
    } finally {
      setCreatingUser(false);
    }
  }

  async function toggleUserActive(target: DirectoryUser) {
    setActionError(null);
    setUserNotice(null);
    setUpdatingUserId(target.id);
    try {
      const res = await apiFetch<{ user: DirectoryUser; users: DirectoryUser[] }>(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !target.active }),
      });
      setUsers(res.users);
      setUserNotice(
        res.user.active
          ? `Reactivated account ${res.user.username}.`
          : `Deactivated account ${res.user.username} and signed out active sessions.`,
      );
      onAuditRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update user status.');
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleResetPassword(target: DirectoryUser) {
    if (resetPassword.length < 8) {
      setActionError('New password must be at least 8 characters.');
      return;
    }
    setActionError(null);
    setUserNotice(null);
    setUpdatingUserId(target.id);
    try {
      const res = await apiFetch<{ user: DirectoryUser; users: DirectoryUser[] }>(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword }),
      });
      setUsers(res.users);
      setResetUserId(null);
      setResetPassword('');
      setUserNotice(`Password reset for ${target.username}. Previous sessions were revoked.`);
      onAuditRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function decideApproval(id: string, decision: 'Approved' | 'Rejected') {
    setApprovalError(null);
    try {
      const res = await apiFetch<{ approvals: ApprovalItem[] }>(`/api/approvals/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      onApprovalsChange(res.approvals);
      onAuditRefresh();
    } catch (err) {
      setApprovalError(err instanceof Error ? err.message : 'Unable to record approval decision.');
    }
  }

  async function verifyChain() {
    setActionError(null);
    setVerifyingChain(true);
    try {
      const res = await apiFetch<{ chain: AuditChainStatus }>('/api/admin/audit-verify');
      setChainStatus(res.chain);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to verify audit hash chain.');
    } finally {
      setVerifyingChain(false);
    }
  }

  async function syncConnector(id: string) {
    setActionError(null);
    setSyncingId(id);
    try {
      const res = await apiFetch<{ connectors: ConnectorRecord[] }>(`/api/admin/connectors/${id}/sync`, {
        method: 'POST',
      });
      onConnectorsChange(res.connectors);
      onAuditRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to synchronize connector.');
    } finally {
      setSyncingId(null);
    }
  }

  async function toggleModule(mod: ModuleLicense) {
    setActionError(null);
    setTogglingId(mod.id);
    try {
      const res = await apiFetch<{ modules: ModuleLicense[] }>(`/api/admin/modules/${mod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !mod.enabled }),
      });
      onModulesChange(res.modules);
      onAuditRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update module state.');
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Platform Administration & Governance"
        subtitle="Maker-checker approvals, banking system connectors (simulated), module licensing, and immutable execution audit log"
      />

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 w-fit">
        {([
          ['approvals', `Approvals (${snapshot.approvals.filter((a) => a.status === 'Pending').length})`],
          ...(canManageUsers ? ([['users', 'User Accounts']] as const) : []),
          ['connectors', 'Banking Connectors'],
          ['modules', 'Module Licensing'],
          ['audit', 'Execution Audit Log'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setApprovalError(null);
              setActionError(null);
              setUserNotice(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === key ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && canManageUsers && (
        <div className="space-y-4">
          {actionError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {actionError}
            </div>
          )}
          {userNotice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              {userNotice}
            </div>
          )}

          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#010066]">
              <UserPlus className="w-4 h-4 text-[#C86512]" />
              <span>Create User Account</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Full Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Abebe Kebede"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Username</label>
                <input
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="abebe.k"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="abebe.k@awashbank.example"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Phone</label>
                <input
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+251-11-557-0199"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                >
                  {USER_ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Initial Password (8+ chars)</label>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Assign password"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                placeholder="Department (optional)"
                className="w-full sm:w-64 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={creatingUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {creatingUser ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Full Name</th>
                  <th className="py-2.5 px-3 font-semibold">Username</th>
                  <th className="py-2.5 px-3 font-semibold">Email</th>
                  <th className="py-2.5 px-3 font-semibold">Phone</th>
                  <th className="py-2.5 px-3 font-semibold">Role</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersLoading ? (
                  <tr>
                    <td colSpan={7} className="py-6 px-4 text-center text-slate-400">Loading user directory...</td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#111633]">{u.name}</div>
                        <div className="text-[10.5px] text-slate-400">{u.department}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#010066] whitespace-nowrap">{u.username}</td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{u.email}</td>
                      <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">{u.phone || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{u.role}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                        <span className={u.active ? 'text-[#16845B]' : 'text-[#C83D4B]'}>
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                        {!u.passwordSet && (
                          <span className="text-amber-700"> · Password unset</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {resetUserId === u.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="password"
                              value={resetPassword}
                              onChange={(e) => setResetPassword(e.target.value)}
                              placeholder="New 8+ char password"
                              className="w-36 rounded-md border border-slate-200 px-2 py-1 text-[11px]"
                            />
                            <button
                              type="button"
                              disabled={updatingUserId === u.id}
                              onClick={() => handleResetPassword(u)}
                              className="px-2 py-1 rounded-md bg-[#010066] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResetUserId(null);
                                setResetPassword('');
                              }}
                              className="px-2 py-1 rounded-md border border-slate-200 text-slate-600 text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setResetUserId(u.id);
                                setResetPassword('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-medium text-[#010066] cursor-pointer"
                            >
                              <KeyRound className="w-3 h-3" />
                              Reset Password
                            </button>
                            {u.id !== currentUser.id && (
                              <button
                                type="button"
                                disabled={updatingUserId === u.id}
                                onClick={() => toggleUserActive(u)}
                                className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer disabled:opacity-50"
                              >
                                {u.active ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {actionError && tab !== 'approvals' && tab !== 'users' && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {actionError}
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-3">
          {approvalError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              {approvalError}
            </div>
          )}
          {snapshot.approvals.map((item) => (
            <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1A2499]" />
                  <span>{item.type} · {item.domain} · Requested by {item.requestedBy} · {item.createdAt}</span>
                </div>
                <div className="text-sm font-bold text-[#010066]">{item.title}</div>
                <p className="text-xs text-slate-600">{item.rationale}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {item.status === 'Pending' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => decideApproval(item.id, 'Approved')}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#16845B] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => decideApproval(item.id, 'Rejected')}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-[#C83D4B] text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                ) : (
                  <span className={`text-xs font-bold ${item.status === 'Approved' ? 'text-[#16845B]' : 'text-[#C83D4B]'}`}>
                    {item.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'connectors' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Banking System</th>
                <th className="py-3 px-3 font-semibold">Protocol</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-3 font-semibold text-right">Records Synced</th>
                <th className="py-3 px-3 font-semibold">Schedule</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.connectors.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#010066]">{c.name}</div>
                    <div className="text-[10.5px] font-mono text-slate-400">{c.endpointLabel}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{c.mode}</td>
                  <td className={`py-3 px-3 font-semibold ${
                    c.status === 'Degraded' ? 'text-[#C83D4B]' : c.status === 'Paused' ? 'text-slate-400' : 'text-[#16845B]'
                  }`}>{c.status}</td>
                  <td className="py-3 px-3 text-right tabular-nums font-medium">{c.recordsSynced.toLocaleString()}</td>
                  <td className="py-3 px-3 text-slate-500">{c.schedule} · {c.lastSyncAt}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={syncingId === c.id}
                      onClick={() => syncConnector(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${syncingId === c.id ? 'animate-spin' : ''}`} />
                      Sync
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'modules' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {snapshot.modules.map((mod) => (
            <div key={mod.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#010066]">{mod.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {mod.category} · {mod.tier} · {mod.activeAgents} agent(s)
                </div>
              </div>
              <button
                type="button"
                disabled={togglingId === mod.id}
                onClick={() => toggleModule(mod)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                  mod.enabled ? 'bg-emerald-50 text-[#16845B] border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {mod.enabled ? 'Active' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
            <div>
              <div className="font-bold text-[#010066]">SHA-256 Append-Only Audit Chain</div>
              <div className="text-slate-500">
                {chainStatus
                  ? `${chainStatus.valid ? 'VALID INTEGRITY' : `BROKEN AT ${chainStatus.brokenAtId}`} · ${chainStatus.checkedCount} hash-chained entries (${chainStatus.legacyCount} pre-upgrade legacy) · Head: ${chainStatus.headHash}`
                  : 'Verify cryptographic continuity across every recorded agent and human action.'}
              </div>
            </div>
            <button
              type="button"
              onClick={verifyChain}
              disabled={verifyingChain}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#010066] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1A2499] disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {verifyingChain ? 'Verifying...' : 'Verify Hash Chain'}
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-3 font-semibold">Execution</th>
                  <th className="py-2.5 px-3 font-semibold">Actor</th>
                  <th className="py-2.5 px-3 font-semibold">Action &amp; Area</th>
                  <th className="py-2.5 px-3 font-semibold">Detail</th>
                  <th className="py-2.5 px-3 font-semibold">SHA-256 Hash</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#1A2499] whitespace-nowrap">{log.executionId ?? '—'}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[#111633]">{log.actor}</div>
                      <div className="text-[10.5px] text-slate-400">{log.role}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono text-[11px] text-slate-700">{log.action}</div>
                      <div className="text-[10.5px] text-slate-400">{log.domain}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-sm">{log.detail}</td>
                    <td className="py-2.5 px-3 font-mono text-[10.5px] text-slate-400 whitespace-nowrap">
                      {log.hash ? `${log.hash.slice(0, 10)}…` : 'legacy'}
                    </td>
                    <td className={`py-2.5 px-4 text-right font-semibold whitespace-nowrap ${
                      log.outcome === 'Success' ? 'text-[#16845B]' : log.outcome === 'Flagged' || log.outcome === 'Denied' ? 'text-[#C83D4B]' : 'text-[#D99A25]'
                    }`}>
                      {log.outcome}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
