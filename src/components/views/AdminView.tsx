import { useState } from 'react';
import { RefreshCw, ShieldCheck, Check, X } from 'lucide-react';
import type { ApprovalItem, AuditChainStatus, ConnectorRecord, ModuleLicense, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onApprovalsChange: (approvals: ApprovalItem[]) => void;
  onConnectorsChange: (connectors: ConnectorRecord[]) => void;
  onModulesChange: (modules: ModuleLicense[]) => void;
  onAuditRefresh: () => void;
}

export function AdminView({
  snapshot,
  onApprovalsChange,
  onConnectorsChange,
  onModulesChange,
  onAuditRefresh,
}: Props) {
  const [tab, setTab] = useState<'approvals' | 'connectors' | 'modules' | 'audit'>('approvals');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [chainStatus, setChainStatus] = useState<AuditChainStatus | null>(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === key ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {actionError && tab !== 'approvals' && (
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
