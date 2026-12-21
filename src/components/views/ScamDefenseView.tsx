import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  GitBranch,
  Globe,
  Layers,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';
import type {
  ApprovalItem,
  AuditLogEntry,
  CorporateBecResult,
  FraudAlert,
  FundFlowResult,
  ScamCheckResult,
  ScamDecisionResult,
  ScamProgrammeResponse,
  StaffGuardEvaluation,
  VerifiedRegistryEntry,
} from '../../types/banking';

interface ScamAgentInfo {
  id: string;
  name: string;
  role: string;
  autonomy: string;
}

interface CampaignInfo {
  id: string;
  name: string;
  vector: string;
  languages: string[];
  velocityPerHr: number;
  reportedLossesETB: string;
  preventedLossesETB: string;
  status: string;
}

interface Props {
  onFraudUpdate: (alerts: FraudAlert[], auditLogs: AuditLogEntry[]) => void;
  onApprovalsUpdate: (approvals: ApprovalItem[], auditLogs: AuditLogEntry[]) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type ScamTab = 'scorer' | 'intake' | 'flow' | 'check' | 'registry' | 'staff' | 'bec' | 'chain' | 'agents';

const FRICTION_LADDER = [
  { level: 'L0', label: 'Allow' },
  { level: 'L1', label: 'Nudge' },
  { level: 'L2', label: 'Warning' },
  { level: 'L3', label: '2h Wait' },
  { level: 'L4', label: '24h Hold' },
  { level: 'L5', label: 'Hard Hold' },
];

export function ScamDefenseView({ onFraudUpdate, onApprovalsUpdate, onToast }: Props) {
  const [tab, setTab] = useState<ScamTab>('scorer');
  const [agents, setAgents] = useState<ScamAgentInfo[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>([]);

  // Real-Time Payment Scorer State
  const [amount, setAmount] = useState(45000);
  const [avgAmount, setAvgAmount] = useState(4500);
  const [language, setLanguage] = useState<'en' | 'am' | 'om' | 'ti' | 'so'>('am');
  const [channel, setChannel] = useState<'Mobile App' | 'USSD' | 'Internet Banking' | 'Branch'>('Mobile App');
  const [isNewPayee, setIsNewPayee] = useState(true);
  const [payeeAgeDays, setPayeeAgeDays] = useState(4);
  const [distinctPayers, setDistinctPayers] = useState(11);
  const [simChangeHours, setSimChangeHours] = useState(12);
  const [simChangeState, setSimChangeState] = useState<'yes' | 'no' | 'unknown'>('yes');
  const [newDeviceHours, setNewDeviceHours] = useState(8);
  const [callActive, setCallActive] = useState(true);
  const [copyPaste, setCopyPaste] = useState(true);
  const [scamReports, setScamReports] = useState(1);
  const [vulnerable, setVulnerable] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [decision, setDecision] = useState<ScamDecisionResult | null>(null);

  // Volume 4 Programme & Agents 11.11–11.15 State
  const [programme, setProgramme] = useState<ScamProgrammeResponse | null>(null);
  const [checkText, setCheckText] = useState('URGENT: Your account will close in 10 minutes. Verify at agentic-verify-bonus.xyz and share your OTP.');
  const [checkChannel, setCheckChannel] = useState('SMS');
  const [checkingScam, setCheckingScam] = useState(false);
  const [checkResult, setCheckResult] = useState<ScamCheckResult | null>(null);

  const [regType, setRegType] = useState<VerifiedRegistryEntry['channel_type']>('phone');
  const [regValue, setRegValue] = useState('+251-11-555-8899');
  const [regOwner, setRegOwner] = useState('SME Support Desk');
  const [regPurpose, setRegPurpose] = useState('Verified outbound callback line for SME customers');
  const [regValidTo, setRegValidTo] = useState('2027-12-31');
  const [proposingReg, setProposingReg] = useState(false);

  const [staffReqType, setStaffReqType] = useState<'phone_change' | 'device_rebind' | 'pin_reset' | 'limit_increase' | 'statement_disclosure' | 'account_unfreeze'>('phone_change');
  const [staffFailedAuth, setStaffFailedAuth] = useState(2);
  const [staffPressure, setStaffPressure] = useState(true);
  const [staffRepeatCaller, setStaffRepeatCaller] = useState(true);
  const [staffOutsidePattern, setStaffOutsidePattern] = useState(true);
  const [staffChecklistDone, setStaffChecklistDone] = useState(false);
  const [staffEval, setStaffEval] = useState<StaffGuardEvaluation | null>(null);
  const [evaluatingStaff, setEvaluatingStaff] = useState(false);

  const [becCompany, setBecCompany] = useState('Abyssinia Agro PLC');
  const [becAmount, setBecAmount] = useState(950000);
  const [becChannel, setBecChannel] = useState<'email' | 'fax' | 'portal' | 'phone'>('email');
  const [becNewBeneficiary, setBecNewBeneficiary] = useState(true);
  const [becMatchesInvoice, setBecMatchesInvoice] = useState(false);
  const [becMatchesVendor, setBecMatchesVendor] = useState(false);
  const [becPrimaryDone, setBecPrimaryDone] = useState(true);
  const [becSecondaryDone, setBecSecondaryDone] = useState(false);
  const [becResult, setBecResult] = useState<CorporateBecResult | null>(null);
  const [evaluatingBec, setEvaluatingBec] = useState(false);

  // Multilingual Intake State
  const [reporterName, setReporterName] = useState('Abebe Kebede');
  const [intakeLang, setIntakeLang] = useState<'en' | 'am' | 'om' | 'ti' | 'so'>('am');
  const [intakeAmount, setIntakeAmount] = useState(28000);
  const [intakeChannel, setIntakeChannel] = useState('Mobile App');
  const [narrative, setNarrative] = useState('Caller claimed to be from bank security asking to move funds to a safe account.');
  const [fundsMovingNow, setFundsMovingNow] = useState(true);
  const [credentialsShared, setCredentialsShared] = useState(false);
  const [submittingIntake, setSubmittingIntake] = useState(false);
  const [intakeResult, setIntakeResult] = useState<{
    caseId: string;
    urgency: string;
    signalId: string | null;
    localizedReassurance: string;
    checklist: string[];
  } | null>(null);

  // Fund-Flow Tracer State
  const [flowMethod, setFlowMethod] = useState<'proportional' | 'fifo'>('proportional');
  const [flowResult, setFlowResult] = useState<FundFlowResult | null>(null);
  const [tracing, setTracing] = useState(false);

  useEffect(() => {
    apiFetch<{ agents: ScamAgentInfo[]; campaigns: CampaignInfo[] }>('/api/scam/overview')
      .then((res) => {
        setAgents(res.agents);
        setCampaigns(res.campaigns);
      })
      .catch(() => {});
    apiFetch<ScamProgrammeResponse>('/api/scam/programme')
      .then((res) => setProgramme(res))
      .catch(() => {});
  }, []);

  const runDecision = async () => {
    setScoring(true);
    try {
      const res = await apiFetch<{ decision: ScamDecisionResult }>('/api/scam/decision', {
        method: 'POST',
        body: JSON.stringify({
          amount,
          currency: 'ETB',
          channel,
          language,
          is_new_payee: isNewPayee,
          payee_account_age_days: payeeAgeDays,
          distinct_payers_24h: distinctPayers,
          payee_forward_ratio: 0.85,
          new_device_hours: newDeviceHours,
          sim_change_hours: simChangeHours,
          sim_change_state: simChangeState,
          call_active: callActive,
          copy_paste_payee: copyPaste,
          payee_scam_reports: scamReports,
          customer_vulnerable: vulnerable,
          customer_avg_amount: avgAmount,
        }),
      });
      setDecision(res.decision);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Scorer failed', 'danger');
    } finally {
      setScoring(false);
    }
  };

  useEffect(() => {
    runDecision();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitIntake = async () => {
    setSubmittingIntake(true);
    try {
      const res = await apiFetch<{
        triage: typeof intakeResult;
        fraudAlerts: FraudAlert[];
        auditLogs: AuditLogEntry[];
      }>('/api/scam/intake', {
        method: 'POST',
        body: JSON.stringify({
          reporterName,
          language: intakeLang,
          amountLost: intakeAmount,
          currency: 'ETB',
          narrative,
          channel: intakeChannel,
          fundsMovingNow,
          credentialsShared,
        }),
      });
      setIntakeResult(res.triage);
      onFraudUpdate(res.fraudAlerts, res.auditLogs);
      onToast(`Created ${res.triage?.urgency} case ${res.triage?.caseId}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to triage scam report', 'danger');
    } finally {
      setSubmittingIntake(false);
    }
  };

  const runFundFlow = async (method: 'proportional' | 'fifo', queueApproval = false) => {
    setTracing(true);
    setFlowMethod(method);
    try {
      const res = await apiFetch<{
        trace: FundFlowResult;
        approvals: ApprovalItem[];
        auditLogs: AuditLogEntry[];
      }>('/api/scam/fund-flow', {
        method: 'POST',
        body: JSON.stringify({ method, queueApproval }),
      });
      setFlowResult(res.trace);
      if (queueApproval) {
        onApprovalsUpdate(res.approvals, res.auditLogs);
        onToast(`Queued freeze proposal for ${res.trace.optimal_intervention_node} (L2 maker-checker)`, 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Fund-flow trace failed', 'danger');
    } finally {
      setTracing(false);
    }
  };

  useEffect(() => {
    if (tab === 'flow' && !flowResult) {
      runFundFlow('proportional', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const runScamCheck = async () => {
    setCheckingScam(true);
    try {
      const res = await apiFetch<ScamCheckResult>('/api/scam/check', {
        method: 'POST',
        body: JSON.stringify({ text: checkText, channel: checkChannel }),
      });
      setCheckResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Scam Check failed', 'danger');
    } finally {
      setCheckingScam(false);
    }
  };

  const submitRegistryProposal = async () => {
    setProposingReg(true);
    try {
      const res = await apiFetch<{
        entry: VerifiedRegistryEntry;
        registry: VerifiedRegistryEntry[];
        approvals: ApprovalItem[];
        auditLogs: AuditLogEntry[];
      }>('/api/scam/registry/propose', {
        method: 'POST',
        body: JSON.stringify({
          channel_type: regType,
          value: regValue,
          owner: regOwner,
          purpose: regPurpose,
          valid_to: regValidTo,
        }),
      });
      setProgramme((prev) => (prev ? { ...prev, registry: res.registry } : prev));
      onApprovalsUpdate(res.approvals, res.auditLogs);
      onToast(`Queued ${res.entry.id} for maker-checker approval`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Registry proposal failed', 'danger');
    } finally {
      setProposingReg(false);
    }
  };

  const runStaffGuard = async () => {
    setEvaluatingStaff(true);
    try {
      const res = await apiFetch<{ evaluation: StaffGuardEvaluation; auditLogs?: AuditLogEntry[] }>('/api/scam/staff-guard', {
        method: 'POST',
        body: JSON.stringify({
          requestType: staffReqType,
          failedAuthCount: staffFailedAuth,
          headOfficePressureClaimed: staffPressure,
          repeatedCallerNumber: staffRepeatCaller,
          outsideCustomerPattern: staffOutsidePattern,
          checklistCompleted: staffChecklistDone,
        }),
      });
      setStaffEval(res.evaluation);
      if (res.auditLogs) onToast(`Staff guard triggered ${res.evaluation.action}`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Staff guard check failed', 'danger');
    } finally {
      setEvaluatingStaff(false);
    }
  };

  const runBecCheck = async () => {
    setEvaluatingBec(true);
    try {
      const res = await apiFetch<{ result: CorporateBecResult; auditLogs: AuditLogEntry[] }>('/api/scam/bec-check', {
        method: 'POST',
        body: JSON.stringify({
          companyName: becCompany,
          amountETB: becAmount,
          requestChannel: becChannel,
          newBeneficiary: becNewBeneficiary,
          matchesInvoiceHistory: becMatchesInvoice,
          matchesVendorMaster: becMatchesVendor,
          primaryCallbackDone: becPrimaryDone,
          secondaryCallbackDone: becSecondaryDone,
        }),
      });
      setBecResult(res.result);
      onToast(`BEC check: ${res.result.verdict}`, res.result.verdict === 'BLOCK_PENDING_CALLBACK' ? 'danger' : 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'BEC check failed', 'danger');
    } finally {
      setEvaluatingBec(false);
    }
  };

  const bandColor = (band?: string) => {
    if (band === 'critical' || band === 'high') return 'text-rose-700 bg-rose-50 border-rose-200';
    if (band === 'elevated') return 'text-amber-700 bg-amber-50 border-amber-200';
    if (band === 'guarded') return 'text-blue-700 bg-blue-50 border-blue-200';
    return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        variant="hero"
        eyebrow="Customer Protection · Scam Defense"
        title="Scam Defense & Real-Time Intervention"
      />

      <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 w-fit">
        {(
          [
            ['scorer', 'Real-Time Scorer', Zap],
            ['intake', 'Multilingual Intake', Globe],
            ['flow', 'Fund-Flow Tracer', GitBranch],
            ['check', 'Scam Check (11.11)', SearchCheck],
            ['registry', 'Registry (11.12)', FileCheck2],
            ['staff', 'Staff & Agents (11.13–14)', UserCheck],
            ['bec', 'Corporate BEC (11.15)', Building2],
            ['chain', 'Attack Chain', Layers],
            ['agents', `${agents.length || 15} Agents & Campaigns`, ShieldCheck],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === id
                ? 'bg-white text-[#010066] shadow-xs'
                : 'text-slate-600 hover:text-[#010066]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <DynamicIfrrPanel
        domain="scam"
        scope={{ view: tab }}
        onProposalCreated={(approvals, auditLogs) => {
          if (approvals && auditLogs) onApprovalsUpdate(approvals, auditLogs);
        }}
        onToast={onToast}
      />

      {/* Tab 1: Real-Time Payment Scorer */}
      {tab === 'scorer' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Simulated Payment Telemetry</h3>
              <span className="text-[11px] font-medium text-slate-500">No LLM · Target p95 &lt; 300ms</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-600">
                Amount (ETB)
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold tabular-nums text-slate-900"
                />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Avg Baseline (ETB)
                <input
                  type="number"
                  value={avgAmount}
                  onChange={(e) => setAvgAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold tabular-nums text-slate-900"
                />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Channel
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as typeof channel)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                >
                  <option>Mobile App</option>
                  <option>USSD</option>
                  <option>Internet Banking</option>
                  <option>Branch</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">
                Customer Language
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as typeof language)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                >
                  <option value="en">English (en)</option>
                  <option value="am">Amharic (am)</option>
                  <option value="om">Afaan Oromo (om)</option>
                  <option value="ti">Tigrinya (ti)</option>
                  <option value="so">Somali (so)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-medium text-slate-600">
              <label>
                Payee Age: <span className="font-bold tabular-nums text-slate-900">{payeeAgeDays}d</span>
                <input
                  type="range"
                  min={1}
                  max={365}
                  value={payeeAgeDays}
                  onChange={(e) => setPayeeAgeDays(Number(e.target.value))}
                  className="mt-1 w-full accent-[#010066]"
                />
              </label>
              <label>
                Distinct Payers 24h: <span className="font-bold tabular-nums text-slate-900">{distinctPayers}</span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={distinctPayers}
                  onChange={(e) => setDistinctPayers(Number(e.target.value))}
                  className="mt-1 w-full accent-[#010066]"
                />
              </label>
              <label>
                SIM Change: <span className="font-bold tabular-nums text-slate-900">{simChangeHours}h ago</span>
                <input
                  type="range"
                  min={1}
                  max={240}
                  value={simChangeHours}
                  onChange={(e) => setSimChangeHours(Number(e.target.value))}
                  className="mt-1 w-full accent-[#010066]"
                />
              </label>
              <label>
                New Device: <span className="font-bold tabular-nums text-slate-900">{newDeviceHours}h ago</span>
                <input
                  type="range"
                  min={1}
                  max={240}
                  value={newDeviceHours}
                  onChange={(e) => setNewDeviceHours(Number(e.target.value))}
                  className="mt-1 w-full accent-[#010066]"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-600">
              SIM-Swap Feed (Tri-State · Agent 11.5)
              <select
                value={simChangeState}
                onChange={(e) => setSimChangeState(e.target.value as 'yes' | 'no' | 'unknown')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              >
                <option value="yes">yes — SIM swap detected in trailing window</option>
                <option value="no">no — Telecom confirmed no recent swap</option>
                <option value="unknown">unknown — Missing telecom feed (precautionary)</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              {[
                { label: 'New payee', checked: isNewPayee, set: setIsNewPayee },
                { label: 'Active phone call', checked: callActive, set: setCallActive },
                { label: 'Copy-pasted account', checked: copyPaste, set: setCopyPaste },
                { label: 'Vulnerability safeguard', checked: vulnerable, set: setVulnerable },
              ].map((t) => (
                <label
                  key={t.label}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-slate-700 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={t.checked}
                    onChange={(e) => t.set(e.target.checked)}
                    className="accent-[#010066]"
                  />
                  {t.label}
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                Prior Scam Reports
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={scamReports}
                  onChange={(e) => setScamReports(Number(e.target.value))}
                  className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-bold tabular-nums text-slate-900"
                />
              </label>
              <button
                onClick={runDecision}
                disabled={scoring}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Activity className="h-3.5 w-3.5" />
                {scoring ? 'Scoring...' : 'Evaluate Payment'}
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {decision && (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        {decision.decision_id} · {decision.engine} · {decision.model_version}
                      </div>
                      <div className="mt-1 flex items-baseline gap-3">
                        <span className="text-3xl font-bold tabular-nums text-slate-900">
                          {(decision.probability * 100).toFixed(1)}%
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Scam Probability
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">Latency</div>
                        <div className="text-sm font-bold tabular-nums text-emerald-700">{decision.latency_ms} ms</div>
                      </div>
                      <div className={`rounded-lg border px-3 py-1.5 text-xs font-bold uppercase ${bandColor(decision.score_band)}`}>
                        {decision.friction_level} · {decision.score_band}
                      </div>
                    </div>
                  </div>

                  {/* Friction Ladder L0-L5 */}
                  <div className="mt-4">
                    <div className="mb-2 text-xs font-semibold text-slate-700">Friction Ladder (L0–L5)</div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {FRICTION_LADDER.map((step) => {
                        const active = decision.friction_level === step.level;
                        return (
                          <div
                            key={step.level}
                            className={`rounded-lg border px-2 py-2 text-center text-[11px] ${
                              active
                                ? 'border-slate-900 bg-slate-900 font-bold text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            <div>{step.level}</div>
                            <div className="truncate font-normal opacity-90">{step.label}</div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">{decision.friction_label}:</span>{' '}
                      {decision.action_summary}
                      {decision.delay_minutes > 0 ? ` (Delay: ${decision.delay_minutes} min)` : ''}
                    </p>
                  </div>
                </div>

                {/* Localized Non-Blaming Warning Template */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      Approved Localized Customer Warning ({decision.template_id})
                    </h4>
                    <span className="text-[11px] font-medium text-emerald-700">Never asks PIN/OTP</span>
                  </div>
                  <div className="mt-2.5 rounded-lg border border-[#FBD5B0] bg-[#FFF4EA]/70 p-3.5 text-sm leading-relaxed text-slate-900">
                    {decision.localized_message}
                  </div>
                </div>

                {/* Feature Contributions */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Top Risk Factor Contributions (Log-Odds)
                  </h4>
                  <div className="mt-3 space-y-2.5">
                    {decision.top_reasons.length === 0 ? (
                      <div className="text-xs text-slate-500">No elevated scam indicators triggered.</div>
                    ) : (
                      decision.top_reasons.map((r) => (
                        <div key={r.feature} className="grid grid-cols-12 items-center gap-2 text-xs">
                          <div className="col-span-4 font-semibold text-slate-800">{r.feature}</div>
                          <div className="col-span-4">
                            <div className="h-2 w-full rounded-full bg-slate-100">
                              <div
                                className="h-2 rounded-full bg-rose-500"
                                style={{ width: `${Math.min(100, (r.contribution / 2.2) * 100)}%` }}
                              />
                            </div>
                          </div>
                          <div className="col-span-4 text-right text-slate-600">
                            <span className="font-bold tabular-nums text-rose-700">+{r.contribution}</span> · {r.detail}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Multilingual Scam Intake */}
      {tab === 'intake' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
            <h3 className="text-sm font-bold text-slate-900">Report Suspected Scam (Multilingual Triage)</h3>
            <p className="text-xs text-slate-500">
              Trauma-informed intake creates a P1/P2 case in Fraud Alerts and publishes a <span className="font-mono">scam.reported</span> signal on the bus.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="text-xs font-medium text-slate-600">
                Customer Name
                <input
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Language
                <select
                  value={intakeLang}
                  onChange={(e) => setIntakeLang(e.target.value as typeof intakeLang)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                >
                  <option value="en">English</option>
                  <option value="am">Amharic</option>
                  <option value="om">Afaan Oromo</option>
                  <option value="ti">Tigrinya</option>
                  <option value="so">Somali</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">
                Amount at Risk (ETB)
                <input
                  type="number"
                  value={intakeAmount}
                  onChange={(e) => setIntakeAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold tabular-nums text-slate-900"
                />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Channel
                <select
                  value={intakeChannel}
                  onChange={(e) => setIntakeChannel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                >
                  <option>Mobile App</option>
                  <option>USSD</option>
                  <option>Internet Banking</option>
                  <option>Phone Impersonation</option>
                </select>
              </label>
            </div>
            <label className="block text-xs font-medium text-slate-600">
              Incident Narrative
              <textarea
                rows={3}
                value={narrative}
                onChange={(e) => setNarrative(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </label>
            <div className="flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-700">
                <input type="checkbox" checked={fundsMovingNow} onChange={(e) => setFundsMovingNow(e.target.checked)} className="accent-rose-600" />
                Funds moving right now (P1 trigger)
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-700">
                <input type="checkbox" checked={credentialsShared} onChange={(e) => setCredentialsShared(e.target.checked)} className="accent-rose-600" />
                PIN / Password / OTP shared
              </label>
            </div>
            <button
              onClick={submitIntake}
              disabled={submittingIntake}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {submittingIntake ? 'Triaging...' : 'Submit & Trigger Priority Case'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
            <h3 className="text-sm font-bold text-slate-900">Triage Outcome & Customer Safety Checklist</h3>
            {!intakeResult ? (
              <div className="mt-8 text-center text-xs text-slate-500">
                Submit a report to generate an immediate case ID, localized reassurance, and containment checklist.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs">
                  <div className="font-bold text-rose-800">{intakeResult.caseId} · {intakeResult.urgency}</div>
                  <div className="font-mono text-rose-700">Signal: {intakeResult.signalId ?? 'deduped'}</div>
                </div>
                <div className="rounded-lg border border-[#FBD5B0] bg-[#FFF4EA]/70 p-3 text-sm text-slate-800">
                  {intakeResult.localizedReassurance}
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">Immediate Victim Protection Steps</div>
                  {intakeResult.checklist.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Mule & Fund-Flow Tracer */}
      {tab === 'flow' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <div className="text-xs text-slate-500">Flow-Conservation Multi-Hop Tracer · Synthetic Case (100,000.00 ETB)</div>
              <div className="mt-0.5 text-sm font-bold text-slate-900">
                Optimal Freeze Point:{' '}
                <span className="font-mono text-[#010066]">{flowResult?.optimal_intervention_node ?? '—'}</span>
                {flowResult && (
                  <span className="ml-3 text-xs font-semibold text-emerald-700">
                    Recoverable: {Number(flowResult.estimated_recoverable).toLocaleString()} ETB ({flowResult.recovery_rate_pct}%)
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                <button
                  onClick={() => runFundFlow('proportional')}
                  className={`rounded-md px-3 py-1 font-semibold ${flowMethod === 'proportional' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
                >
                  Proportional
                </button>
                <button
                  onClick={() => runFundFlow('fifo')}
                  className={`rounded-md px-3 py-1 font-semibold ${flowMethod === 'fifo' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
                >
                  FIFO
                </button>
              </div>
              <button
                onClick={() => runFundFlow(flowMethod, true)}
                disabled={tracing}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Queue Freeze Proposal (L2)
              </button>
            </div>
          </div>

          {flowResult && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Hop</th>
                    <th className="px-4 py-3">Account Node</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Mule Score</th>
                    <th className="px-4 py-3 text-right">Inflow (ETB)</th>
                    <th className="px-4 py-3 text-right">Current Bal</th>
                    <th className="px-4 py-3 text-right">Recoverable</th>
                    <th className="px-4 py-3">Innocent-Party Risk</th>
                    <th className="px-4 py-3">Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {flowResult.nodes.map((n) => {
                    const isOptimal = n.id === flowResult.optimal_intervention_node;
                    return (
                      <tr key={n.id} className={isOptimal ? 'bg-[#FFF4EA]/60' : ''}>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-700">H{n.hop}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {n.label}
                          <div className="font-mono text-[10px] font-normal text-slate-500">{n.id}</div>
                        </td>
                        <td className="px-4 py-3 uppercase text-slate-600">{n.role}</td>
                        <td className={`px-4 py-3 text-right font-bold tabular-nums ${n.mule_score >= 80 ? 'text-rose-700' : 'text-slate-700'}`}>
                          {n.mule_score}/100
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">{Number(n.inflow).toLocaleString()}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">{Number(n.current_balance).toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                          {Number(n.recoverable_share).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className={n.innocent_party_risk === 'High' ? 'font-bold text-amber-700' : 'text-slate-600'}>
                            {n.innocent_party_risk}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {isOptimal ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[#010066]">
                              <ArrowRight className="h-3.5 w-3.5" /> Freeze Target (Propose L2)
                            </span>
                          ) : n.innocent_party_risk === 'High' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5" /> Avoid Freeze — Verify Merchant
                            </span>
                          ) : (
                            <span className="text-slate-500">Monitor</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: 11.11 Scam Check Assistant */}
      {tab === 'check' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Scam Check Assistant (11.11)</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Checks messages, phone numbers, web addresses, and handles against the signed registry and scam indicators. Strictly never outputs &quot;safe&quot;.
              </p>
            </div>
            <label className="block text-xs font-medium text-slate-600">
              Channel
              <select
                value={checkChannel}
                onChange={(e) => setCheckChannel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option>SMS</option>
                <option>Phone Call</option>
                <option>Telegram</option>
                <option>WhatsApp</option>
                <option>Email</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Message, Sender, Phone, or Link
              <textarea
                rows={4}
                value={checkText}
                onChange={(e) => setCheckText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
              />
            </label>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setCheckText('8812')}
                className="whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
              >
                Test Official (8812)
              </button>
              <button
                type="button"
                onClick={() => setCheckText('Please share your OTP to unlock prize at agentic-verify-bonus.xyz')}
                className="whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
              >
                Test Lookalike
              </button>
              <button
                type="button"
                onClick={() => setCheckText('Hi, are you available to confirm an account detail?')}
                className="whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
              >
                Test Unknown
              </button>
            </div>
            <button
              type="button"
              onClick={runScamCheck}
              disabled={checkingScam}
              className="w-full whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {checkingScam ? 'Checking...' : 'Check Against Registry'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            {!checkResult ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Paste a suspicious message or contact and run the check to see a graded verdict (never &quot;safe&quot;).
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {checkResult.check_id} · lang={checkResult.detected_language} · rate limit left: {checkResult.rate_limit_remaining}/20
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900">{checkResult.typology}</div>
                  </div>
                  <div
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                      checkResult.verdict === 'official_confirmed'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : checkResult.verdict === 'known_scam'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : checkResult.verdict === 'high_risk_patterns'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-slate-100 text-slate-800'
                    }`}
                  >
                    {checkResult.verdict}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">{checkResult.explanation}</p>
                <div className="rounded-lg border border-[#FBD5B0] bg-[#FFF4EA]/70 p-3 text-xs text-slate-900">
                  <span className="font-bold">Safe Next Step: </span>
                  {checkResult.safe_next_step} (Verified hotline: <span className="font-mono font-bold">{checkResult.verified_contact}</span>)
                </div>
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="font-semibold text-slate-700">Pressure Cues</div>
                    <div className="mt-1 text-slate-600">
                      {checkResult.extracted_indicators.pressure_cues.length
                        ? checkResult.extracted_indicators.pressure_cues.join(' · ')
                        : 'None detected'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="font-semibold text-slate-700">Extracted Indicators</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-600">
                      URLs: {checkResult.extracted_indicators.urls.join(', ') || '—'} · Phones: {checkResult.extracted_indicators.phones.join(', ') || '—'} · Handles: {checkResult.extracted_indicators.handles.join(', ') || '—'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: 11.12 Verified Communications Registry */}
      {tab === 'registry' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Signed Verified Communications Registry (11.12)</h3>
              <p className="text-xs text-slate-500">Single source of truth for official short codes, web addresses, sender IDs, and callback numbers.</p>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Official Value</th>
                  <th className="px-4 py-2.5">Owner & Purpose</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(programme?.registry ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">{r.id}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{r.channel_type}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{r.value}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-800">{r.owner}</div>
                      <div className="text-[11px] text-slate-500">{r.purpose}</div>
                    </td>
                    <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${r.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {r.status}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500">{r.signed_hash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900">Propose New Entry (Maker-Checker)</h3>
            <label className="block text-xs font-medium text-slate-600">
              Channel Type
              <select
                value={regType}
                onChange={(e) => setRegType(e.target.value as VerifiedRegistryEntry['channel_type'])}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="phone">phone</option>
                <option value="short_code">short_code</option>
                <option value="sms_sender_id">sms_sender_id</option>
                <option value="domain">website / URL</option>
                <option value="telegram">telegram</option>
                <option value="whatsapp">whatsapp</option>
                <option value="email_domain">email_domain</option>
                <option value="rm_endpoint">rm_endpoint</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Endpoint / Value
              <input value={regValue} onChange={(e) => setRegValue(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900" />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Owning Unit
              <input value={regOwner} onChange={(e) => setRegOwner(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900" />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Purpose
              <input value={regPurpose} onChange={(e) => setRegPurpose(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900" />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Valid Until
              <input type="date" value={regValidTo} onChange={(e) => setRegValidTo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900" />
            </label>
            <button
              type="button"
              onClick={submitRegistryProposal}
              disabled={proposingReg}
              className="w-full whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {proposingReg ? 'Submitting...' : 'Queue Pending Approval'}
            </button>
          </div>
        </div>
      )}

      {/* Tab: 11.13 Staff Social-Engineering Guard & 11.14 Agent Network Integrity */}
      {tab === 'staff' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
              <h3 className="text-sm font-bold text-slate-900">Staff & Call-Centre Guard (11.13)</h3>
              <p className="text-xs text-slate-500">Non-punitive safeguard: equips staff with a safe refusal script when pressured by social engineers.</p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="font-medium text-slate-600">
                  Request Type
                  <select
                    value={staffReqType}
                    onChange={(e) => setStaffReqType(e.target.value as typeof staffReqType)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-slate-900"
                  >
                    <option value="phone_change">phone_change</option>
                    <option value="device_rebind">device_rebind</option>
                    <option value="pin_reset">pin_reset</option>
                    <option value="limit_increase">limit_increase</option>
                    <option value="statement_disclosure">statement_disclosure</option>
                    <option value="account_unfreeze">account_unfreeze</option>
                  </select>
                </label>
                <label className="font-medium text-slate-600">
                  Failed Auth Count
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={staffFailedAuth}
                    onChange={(e) => setStaffFailedAuth(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums text-xs text-slate-900"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'Head-office pressure claimed', checked: staffPressure, set: setStaffPressure },
                  { label: 'Repeated caller number', checked: staffRepeatCaller, set: setStaffRepeatCaller },
                  { label: 'Outside customer pattern', checked: staffOutsidePattern, set: setStaffOutsidePattern },
                  { label: 'Checklist completed', checked: staffChecklistDone, set: setStaffChecklistDone },
                ].map((c) => (
                  <label key={c.label} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-slate-700">
                    <input type="checkbox" checked={c.checked} onChange={(e) => c.set(e.target.checked)} className="accent-[#010066]" />
                    {c.label}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={runStaffGuard}
                disabled={evaluatingStaff}
                className="w-full whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {evaluatingStaff ? 'Evaluating...' : 'Evaluate Service Request'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              {!staffEval ? (
                <div className="py-10 text-center text-xs text-slate-500">Run an evaluation to view risk score, triggered flags, and safe refusal script.</div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-slate-500">Non-Punitive Staff Guardrail</div>
                      <div className="text-lg font-bold tabular-nums text-slate-900">Risk {staffEval.riskScore}/100</div>
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-1.5 font-mono font-bold ${
                        staffEval.action === 'HOLD_AND_ESCALATE'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : staffEval.action === 'STEP_UP_VERIFY'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {staffEval.action}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#FBD5B0] bg-[#FFF4EA]/70 p-3 text-slate-900">
                    <div className="font-bold">Safe Refusal Script:</div>
                    <p className="mt-1 leading-relaxed">{staffEval.safeRefusalScript}</p>
                  </div>
                  <div className="space-y-1">
                    {staffEval.flags.map((f) => (
                      <div key={f} className="text-rose-700">· {f}</div>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 pt-2 space-y-1 text-slate-600">
                    {staffEval.requiredVerificationSteps.map((s) => (
                      <div key={s} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 11.14 Agent-Banking Network Integrity */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Agent-Banking Network Integrity (11.14)</h3>
                <p className="text-xs text-slate-500">
                  Market-day & seasonal adjusted cash-out velocity anomalies across {programme?.agentNetwork.totalRegisteredOutlets ?? 420} registered outlets ({programme?.agentNetwork.label ?? 'MOCK_SYNTHETIC_BENCHMARK'}).
                </p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Outlet</th>
                  <th className="px-4 py-2.5">Region</th>
                  <th className="px-4 py-2.5 text-right">Velocity Z</th>
                  <th className="px-4 py-2.5 text-right">Victims</th>
                  <th className="px-4 py-2.5">Anomaly Detail</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(programme?.agentNetwork.flaggedOutlets ?? []).map((o) => (
                  <tr key={o.outletId}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{o.name}</div>
                      <div className="font-mono text-[10px] text-slate-500">{o.outletId}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{o.region}</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700">
                      {o.cashOutVelocityZ ? `${o.cashOutVelocityZ}σ` : 'Unreg.'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-slate-800">{o.linkedScamVictims}</td>
                    <td className="px-4 py-2.5 text-slate-600">{o.floatAnomaly}</td>
                    <td className="px-4 py-2.5 font-semibold text-amber-800">{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: 11.15 Corporate Payee-Change (BEC) Guard */}
      {tab === 'bec' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <h3 className="text-sm font-bold text-slate-900">Corporate Payee-Change / BEC Guard (11.15)</h3>
            <p className="text-xs text-slate-500">Enforces registered KYC callback and dual independent contacts for payments ≥ ETB 500,000.</p>
            <label className="block text-xs font-medium text-slate-600">
              Corporate Client
              <input value={becCompany} onChange={(e) => setBecCompany(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900" />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="font-medium text-slate-600">
                Amount (ETB)
                <input type="number" value={becAmount} onChange={(e) => setBecAmount(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums font-semibold text-slate-900" />
              </label>
              <label className="font-medium text-slate-600">
                Request Channel
                <select value={becChannel} onChange={(e) => setBecChannel(e.target.value as typeof becChannel)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900">
                  <option value="email">email</option>
                  <option value="fax">fax</option>
                  <option value="portal">portal</option>
                  <option value="phone">phone</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 text-xs">
              {[
                { label: 'New / changed beneficiary details', checked: becNewBeneficiary, set: setBecNewBeneficiary },
                { label: 'Matches historical invoice disbursements', checked: becMatchesInvoice, set: setBecMatchesInvoice },
                { label: 'Matches verified Vendor Master', checked: becMatchesVendor, set: setBecMatchesVendor },
                { label: 'Primary registered KYC callback completed', checked: becPrimaryDone, set: setBecPrimaryDone },
                { label: 'Secondary independent registered contact confirmed', checked: becSecondaryDone, set: setBecSecondaryDone },
              ].map((c) => (
                <label key={c.label} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-slate-700">
                  <input type="checkbox" checked={c.checked} onChange={(e) => c.set(e.target.checked)} className="accent-[#010066]" />
                  {c.label}
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={runBecCheck}
              disabled={evaluatingBec}
              className="w-full whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {evaluatingBec ? 'Checking...' : 'Run Corporate BEC Check'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            {!becResult ? (
              <div className="py-12 text-center text-xs text-slate-500">Submit a corporate payee-change request to verify dual-contact callback enforcement.</div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-slate-500">{becResult.companyName} · ETB {becResult.amountETB.toLocaleString()} {becResult.isHighValue ? '(High-Value)' : ''}</div>
                    <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">BEC Risk {becResult.riskScore}/100</div>
                  </div>
                  <div
                    className={`rounded-lg border px-3 py-1.5 font-mono font-bold ${
                      becResult.verdict === 'BLOCK_PENDING_CALLBACK'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : becResult.verdict === 'COOLING_OFF_24H'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {becResult.verdict}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-slate-500">Dual Authorization</div>
                    <div className="font-bold text-slate-900">{becResult.dualAuthRequired ? 'Mandatory' : 'Standard'}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-slate-500">Cooling-Off Delay</div>
                    <div className="font-bold tabular-nums text-slate-900">{becResult.coolingOffHours}h</div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Findings & Required Controls</div>
                  {becResult.findings.map((f) => (
                    <div key={f} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">{f}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Attack Chain, Psychological Levers & §1.5 Message Rule */}
      {tab === 'chain' && (
        <div className="space-y-5">
          {programme?.sampleTemplate && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-emerald-900">§1.5 Compliant Customer Warning Template ({programme.sampleTemplate.word_count} words · max 40)</div>
                <div className="font-mono text-emerald-800">
                  Checks Passed: {programme.sampleTemplate.checks_passed ? 'Yes' : 'No'} · Verified Contact: {programme.sampleTemplate.verified_contact}
                </div>
              </div>
              <div className="mt-2 rounded-lg border border-emerald-200 bg-white p-3 text-sm text-slate-900">{programme.sampleTemplate.text}</div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">7-Stage Social-Engineering Attack Chain → Defensive Controls</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5">Attacker Activity</th>
                  <th className="px-4 py-2.5">Defensive Control</th>
                  <th className="px-4 py-2.5">Owning Agents</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(programme?.attackChain ?? []).map((s) => (
                  <tr key={s.stage}>
                    <td className="px-4 py-2.5 font-bold whitespace-nowrap text-slate-900">{s.stage}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.happening}</td>
                    <td className="px-4 py-2.5 text-slate-800">{s.control}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#010066]">{s.agents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(programme?.levers ?? []).map((l) => (
              <div key={l.lever} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-bold text-slate-900">{l.lever}</div>
                <div className="mt-1 text-xs italic text-slate-500">{l.example}</div>
                <div className="mt-2.5 border-t border-slate-100 pt-2 text-xs text-slate-700">{l.response}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: 15 Scam Defense Agents & Campaigns */}
      {tab === 'agents' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">15 Specialized Scam-Defense Agents</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {agents.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{a.name}</div>
                    <div className="text-xs text-slate-500">{a.role}</div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-xs font-bold text-[#010066]">{a.autonomy}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5">
            <h3 className="px-1 text-sm font-bold text-slate-900">Emerging Scam Campaigns</h3>
            {campaigns.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span className="font-mono">{c.id}</span>
                  <span>{c.status}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">{c.name}</div>
                <div className="mt-1 text-xs text-slate-600">
                  {c.vector} · Languages: {c.languages.map((l) => l.toUpperCase()).join(', ')} · {c.velocityPerHr}/hr
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                  <div>
                    <div className="text-slate-500">Reported Loss</div>
                    <div className="font-bold tabular-nums text-rose-700">ETB {c.reportedLossesETB}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Prevented</div>
                    <div className="font-bold tabular-nums text-emerald-700">ETB {c.preventedLossesETB}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
