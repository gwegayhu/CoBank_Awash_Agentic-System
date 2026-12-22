import { useState } from 'react';
import { FileText, Fingerprint, ShieldAlert, ShieldCheck, Radar, Bug } from 'lucide-react';
import type { AgentSpecDto } from './AgentSpecMatrix';
import { AgentSpecMatrix } from './AgentSpecMatrix';

export interface CyberSuitePayload {
  classification: 'restricted';
  policy_enforced: string;
  source_label: 'SYNTHETIC';
  threat_intel: {
    daily_brief: string;
    feeds: Array<{ feed: string; tlp: string; reliability: number; active_iocs: number; fp_rate_pct: number }>;
    matches: Array<{ ioc: string; type: string; tlp: string; quality: number; age_days: number; matched_asset: string; mitre_proposed: string; relevance: string; analyst_action: string }>;
  };
  identity_threats: {
    privacy_note: string;
    summary_24h: Record<string, number>;
    findings: Array<{ id: string; pattern: string; scope: string; change_matched: boolean; risk: number; bridge_event: string; analyst_action: string }>;
  };
  network_attack_guard: {
    visibility_limit_note: string;
    events: Array<{ id: string; attack_class: string; target: string; discrimination: string; confidence: number; analyst_menu: string }>;
  };
  vulnerabilities: {
    formula: string;
    patch_sla_met_pct: number;
    items: Array<{ cve: string; asset: string; tier: string; exposure: string; cvss_proposed: number; exploit_band: string; priority_score: number; sla_status: string; compensating: string; rescan_verified: boolean }>;
  };
  ir_advisor: {
    active_case: string;
    attck_phase_proposed: string;
    sla_minutes_remaining: number;
    evidence_preservation_checklist: string[];
    notification_drafts: Array<{ audience: string; subject: string; body: string }>;
    obligations_proposed: string[];
  };
  posture_assurance: {
    disclaimer: string;
    frameworks: Array<{ framework: string; controls_tested: number; passing: number; evidence_complete_pct: number; overdue_exceptions: number }>;
    continuous_controls: Array<{ control: string; actual: string; status: 'pass' | 'warn' }>;
    risk_acceptances: Array<{ id: string; item: string; owner: string; expires_at: string; overdue: boolean }>;
  };
  agent_specs: AgentSpecDto[];
}

type CyberSubTab = 'intel' | 'identity' | 'network' | 'vulns' | 'ir' | 'posture' | 'specs';

export function CyberDefenceSuiteSection({ suite }: { suite: CyberSuitePayload }) {
  const [sub, setSub] = useState<CyberSubTab>('intel');

  const tabs: Array<{ id: CyberSubTab; label: string; icon: typeof ShieldAlert }> = [
    { id: 'intel', label: '12.10 Threat Intel', icon: Radar },
    { id: 'identity', label: '12.11 Identity & Priv', icon: Fingerprint },
    { id: 'network', label: '12.12 Network Guard', icon: ShieldAlert },
    { id: 'vulns', label: '12.13 Vulns & Exposure', icon: Bug },
    { id: 'ir', label: '12.14 IR Advisor', icon: FileText },
    { id: 'posture', label: '12.15 Posture', icon: ShieldCheck },
    { id: 'specs', label: 'Cyber Specs (12.9–12.15)', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = sub === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSub(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition ${
                active
                  ? 'bg-[#010066] text-white border-[#010066]'
                  : 'bg-white text-slate-700 border-[#E4E7F0] hover:border-[#010066]/40'
              }`}
            >
              <Icon className="w-3 h-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {sub === 'intel' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-[#E4E7F0] p-4">
            <div className="text-xs font-bold text-[#010066]">Daily Threat Intelligence Brief (No Auto-Blocking)</div>
            <p className="text-xs text-slate-700 mt-1">{suite.threat_intel.daily_brief}</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {suite.threat_intel.feeds.map((f) => (
              <div key={f.feed} className="bg-white rounded-xl border border-[#E4E7F0] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#010066]">{f.feed}</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono text-[10px] font-semibold text-amber-800">{f.tlp}</span>
                </div>
                <div className="mt-2 font-mono text-[11px] text-slate-600">
                  Reliability {(f.reliability * 100).toFixed(0)}% · {f.active_iocs} IOCs · FP {f.fp_rate_pct}%
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
            <div className="text-xs font-bold text-[#010066] mb-2">Internal Telemetry IOC Matches</div>
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
                <tr>
                  <th className="py-1.5 pr-3">IOC</th>
                  <th className="py-1.5 pr-3">Asset</th>
                  <th className="py-1.5 pr-3">Quality / Age</th>
                  <th className="py-1.5 pr-3">ATT&amp;CK (PROPOSED)</th>
                  <th className="py-1.5">Analyst Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7F0]">
                {suite.threat_intel.matches.map((m) => (
                  <tr key={m.ioc}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#010066]">{m.ioc}<div className="text-[10px] text-amber-800">{m.tlp} · {m.type}</div></td>
                    <td className="py-2 pr-3 font-mono">{m.matched_asset}</td>
                    <td className="py-2 pr-3 font-mono">{(m.quality * 100).toFixed(0)}% · {m.age_days}d</td>
                    <td className="py-2 pr-3 font-mono text-[#9A4A06]">{m.mitre_proposed}</td>
                    <td className="py-2 text-slate-700">{m.analyst_action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === 'identity' && (
        <div className="space-y-3">
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900">
            <strong>Privacy Guardrail:</strong> {suite.identity_threats.privacy_note}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {Object.entries(suite.identity_threats.summary_24h).map(([k, v]) => (
              <div key={k} className="bg-white rounded-lg border border-[#E4E7F0] p-2.5 text-center">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">{k.replace(/_/g, ' ')}</div>
                <div className="text-lg font-bold font-mono text-[#010066] mt-0.5">{v}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {suite.identity_threats.findings.map((f) => (
              <div key={f.id} className="bg-white rounded-xl border border-[#E4E7F0] p-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#010066]">{f.id} · {f.pattern}</div>
                  <span className="font-mono font-bold text-rose-700">Risk {f.risk}/100</span>
                </div>
                <div className="text-slate-600">Scope: {f.scope} · Change matched: <strong>{f.change_matched ? 'Yes' : 'No'}</strong> · Bridge: <span className="font-mono text-[#9A4A06]">{f.bridge_event}</span></div>
                <div className="text-[#010066] font-medium">Analyst action: {f.analyst_action}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'network' && (
        <div className="space-y-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700">
            <strong>Visibility Note:</strong> {suite.network_attack_guard.visibility_limit_note}
          </div>
          {suite.network_attack_guard.events.map((ev) => (
            <div key={ev.id} className="bg-white rounded-xl border border-[#E4E7F0] p-4 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#010066]">{ev.id} · {ev.attack_class}</span>
                <span className="font-mono text-slate-500">Target: {ev.target} · Conf {(ev.confidence * 100).toFixed(0)}%</span>
              </div>
              <div className="text-slate-700">{ev.discrimination}</div>
              <div className="text-[#9A4A06] font-medium">{ev.analyst_menu}</div>
            </div>
          ))}
        </div>
      )}

      {sub === 'vulns' && (
        <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#010066]">Vulnerability &amp; Exposure Priority Queue</div>
              <div className="font-mono text-[10.5px] text-slate-500">{suite.vulnerabilities.formula}</div>
            </div>
            <span className="text-xs font-mono font-bold text-[#C86512]">Patch SLA Met: {suite.vulnerabilities.patch_sla_met_pct}%</span>
          </div>
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
              <tr>
                <th className="py-1.5 pr-2">CVE (PROPOSED)</th>
                <th className="py-1.5 pr-2">Asset / Exposure</th>
                <th className="py-1.5 pr-2">Score</th>
                <th className="py-1.5 pr-2">SLA</th>
                <th className="py-1.5 pr-2">Compensating Control</th>
                <th className="py-1.5">Re-scan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7F0]">
              {suite.vulnerabilities.items.map((v) => (
                <tr key={v.cve}>
                  <td className="py-2 pr-2 font-mono font-semibold text-[#010066]">{v.cve}<div className="text-[10px] text-slate-500">CVSS {v.cvss_proposed} · {v.exploit_band}</div></td>
                  <td className="py-2 pr-2"><span className="font-mono font-semibold">{v.asset}</span><div className="text-[10.5px] text-slate-600">{v.tier} · {v.exposure}</div></td>
                  <td className="py-2 pr-2 font-mono font-bold text-rose-700">{v.priority_score}</td>
                  <td className="py-2 pr-2 font-medium text-amber-800">{v.sla_status}</td>
                  <td className="py-2 pr-2 text-slate-600">{v.compensating}</td>
                  <td className="py-2 font-mono text-[10.5px]">{v.rescan_verified ? 'VERIFIED' : 'PENDING'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'ir' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[#010066]">Active Playbook: {suite.ir_advisor.active_case}</div>
              <span className="font-mono font-bold text-rose-700">SLA: {suite.ir_advisor.sla_minutes_remaining}m left</span>
            </div>
            <div className="text-slate-600">Phase: <span className="font-mono font-semibold text-[#9A4A06]">{suite.ir_advisor.attck_phase_proposed}</span></div>
            <div className="pt-2">
              <div className="text-[10.5px] uppercase font-bold text-slate-500 mb-1">Evidence Preservation Checklist (Complete Before Any Change)</div>
              <ul className="space-y-1 text-slate-700">
                {suite.ir_advisor.evidence_preservation_checklist.map((item, i) => <li key={i}>[ ] {item}</li>)}
              </ul>
            </div>
            <div className="pt-2">
              <div className="text-[10.5px] uppercase font-bold text-slate-500 mb-1">Obligation Reminders (PROPOSED — Human Compliance Decision)</div>
              <ul className="space-y-1 text-amber-900">
                {suite.ir_advisor.obligations_proposed.map((o, i) => <li key={i}>• {o}</li>)}
              </ul>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {suite.ir_advisor.notification_drafts.map((d) => (
              <div key={d.audience} className="bg-white rounded-xl border border-amber-200 p-3.5 text-xs space-y-1">
                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[10px] font-bold">{d.audience}</span>
                <div className="font-bold text-[#010066] pt-1">{d.subject}</div>
                <p className="text-slate-600">{d.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'posture' && (
        <div className="space-y-3">
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 text-xs text-amber-900">{suite.posture_assurance.disclaimer}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {suite.posture_assurance.frameworks.map((fw) => (
              <div key={fw.framework} className="bg-white rounded-xl border border-[#E4E7F0] p-3.5 text-xs space-y-1">
                <div className="font-bold text-[#010066]">{fw.framework}</div>
                <div className="font-mono text-lg font-bold text-[#010066]">{fw.passing}/{fw.controls_tested}</div>
                <div className="text-[11px] text-slate-600">Evidence: {fw.evidence_complete_pct}% · Overdue exc: <strong className={fw.overdue_exceptions > 0 ? 'text-rose-700' : 'text-emerald-700'}>{fw.overdue_exceptions}</strong></div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
              <div className="font-bold text-[#010066]">Continuous Control Tests</div>
              {suite.posture_assurance.continuous_controls.map((c) => (
                <div key={c.control} className="flex items-center justify-between gap-2 border-b border-[#E4E7F0] pb-1.5 last:border-0">
                  <span className="text-slate-700">{c.control}</span>
                  <span className={`font-mono font-semibold ${c.status === 'pass' ? 'text-emerald-700' : 'text-amber-700'}`}>{c.actual}</span>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-2 text-xs">
              <div className="font-bold text-[#010066]">Risk Acceptances &amp; Exceptions</div>
              {suite.posture_assurance.risk_acceptances.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 border-b border-[#E4E7F0] pb-1.5 last:border-0">
                  <div>
                    <div className="font-mono font-semibold text-[#010066]">{r.id} · {r.item}</div>
                    <div className="text-[10.5px] text-slate-500">Owner: {r.owner}</div>
                  </div>
                  <span className={`font-mono text-[10.5px] font-bold ${r.overdue ? 'text-rose-700' : 'text-slate-600'}`}>
                    {r.overdue ? 'OVERDUE' : `Exp ${r.expires_at}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {sub === 'specs' && (
        <AgentSpecMatrix title="Part B — Cyber Defence Agent Specifications (12.9–12.15)" specs={suite.agent_specs} handoffs={[]} />
      )}
    </div>
  );
}
