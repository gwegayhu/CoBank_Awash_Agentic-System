import { useState } from 'react';
import { ArrowRight, Lock, ShieldCheck, Building2, Users, Activity, Settings2 } from 'lucide-react';
import type { UserRole } from '../types/banking';
import { AgenticBankMark } from './BrandMarks';

interface LoginScreenProps {
  onLogin: (role: UserRole) => Promise<void>;
  loading: boolean;
  error: string | null;
}

const ROLES: {
  role: UserRole;
  person: string;
  title: string;
  scope: string;
  icon: typeof Building2;
}[] = [
  {
    role: 'Executive (CEO Office)',
    person: 'Sara Alemu',
    title: 'Chief Executive Officer',
    scope: 'Full executive cockpit, confidential RAG & approvals',
    icon: Building2,
  },
  {
    role: 'Operations Officer',
    person: 'Dawit Bekele',
    title: 'Head of Reconciliation',
    scope: 'T24 / EthSwitch recon engine, exception queue & reports',
    icon: Activity,
  },
  {
    role: 'Risk & Compliance Officer',
    person: 'Selamawit Girma',
    title: 'Chief Risk Officer',
    scope: 'ERM heatmap, AML link graph, credit & NBE directives',
    icon: ShieldCheck,
  },
  {
    role: 'Platform Administrator',
    person: 'Yohannes Tesfaye',
    title: 'Platform Architect',
    scope: 'Multi-agent tree, connectors, licensing & audit logs',
    icon: Settings2,
  },
];

export function LoginScreen({ onLogin, loading, error }: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('Executive (CEO Office)');

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-[#040633]">
      {/* Left Architectural Hero */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-[#040633] via-[#0B125E] to-[#0A1845]">
        {/* Ambient blurred sky/tower fill matching Awash Bank tower tones */}
        <img
          src="/assets/aistudio/image_d4470d6e.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-top scale-110 blur-2xl opacity-45"
        />
        {/* Crisp full-height Awash Bank headquarters tower on the right */}
        <div className="absolute inset-y-0 right-0 w-[62%] flex items-center justify-end pointer-events-none">
          <img
            src="/assets/aistudio/image_d4470d6e.png"
            alt="Awash Bank headquarters tower"
            className="h-full w-auto max-w-full object-contain object-right brightness-95 contrast-105"
          />
        </div>
        {/* Clean edge-blending navy scrims keeping left text legible and tower colors true */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(95deg, #040633 0%, rgba(4,6,51,0.92) 38%, rgba(4,6,51,0.38) 64%, rgba(4,6,51,0.06) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#040633]/88 via-transparent to-[#040633]/25 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#010066]/35 via-transparent to-[#F69139]/14 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-start">
          <span className="text-xs font-medium text-[#FDB069] tracking-wide">
            Enterprise Banking Intelligence
          </span>
        </div>

        <div className="relative z-10 max-w-xl">
          <div className="mb-5">
            <div className="w-20 h-20 rounded-full bg-white p-1.5 flex items-center justify-center shadow-[0_8px_28px_rgba(246,145,57,0.38)] ring-2 ring-[#F69139]/45">
              <img
                src="/assets/aistudio/image_ba18fbb9.png"
                alt="Awash Bank logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Awash Agentic Bank
          </h1>
          <p className="mt-2.5 text-lg font-semibold tracking-wide text-[#F69139]">
            Unified Banking Intelligence
          </p>
          <p className="mt-4 text-base text-slate-200/90 leading-relaxed">
            Multi-agent intelligence across every core banking domain.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-6 border-t border-[#F69139]/40 pt-6">
            <div>
              <div className="text-2xl font-bold text-[#FDB069] tabular-nums">10</div>
              <div className="text-xs text-slate-200/85 mt-0.5">Intelligence Areas</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-[#FDB069] tabular-nums">13</div>
              <div className="text-xs text-slate-200/85 mt-0.5">Orchestrated Agents</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-[#FDB069] tabular-nums">100%</div>
              <div className="text-xs text-slate-200/85 mt-0.5">Maker-Checker Audited</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-200/80 flex items-center gap-4">
          <span>ALTA Computec | ALTA AI</span>
          <span aria-hidden="true" className="text-[#F69139]">·</span>
          <span>Synthetic Demonstration Environment</span>
          <span aria-hidden="true" className="text-[#F69139]">·</span>
          <span>RBAC &amp; Audit Enforced</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center bg-[#F4F6FA] p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between bg-gradient-to-r from-[#040633] to-[#0D1166] p-4 rounded-xl border border-[#F69139]/35">
            <AgenticBankMark light />
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#C86512] mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Authorized Workspace Access</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#010066]">
            Sign in to Awash Agentic Bank
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            Select a demonstration persona role to launch the unified banking console with server-enforced RBAC permissions.
          </p>

          <div className="mt-6 space-y-2.5">
            {ROLES.map((item) => {
              const Icon = item.icon;
              const active = selectedRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => setSelectedRole(item.role)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all duration-150 flex items-start gap-3 cursor-pointer ${
                    active
                      ? 'bg-white border-[#010066] shadow-sm ring-2 ring-[#F69139]/30'
                      : 'bg-white/85 border-slate-200 hover:border-[#010066]/35 hover:bg-white'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      active ? 'bg-[#010066] text-[#FDB069]' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111633] truncate">
                        {item.role}
                      </span>
                      <span className="text-xs text-slate-500 shrink-0">{item.person}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">{item.scope}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => onLogin(selectedRole)}
            className="mt-6 w-full py-3 px-5 rounded-xl bg-[#010066] hover:bg-[#15218A] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer border-b-2 border-[#F69139]"
          >
            <span>{loading ? 'Authenticating session...' : 'Enter Workspace'}</span>
            <ArrowRight className="w-4 h-4 text-[#FDB069]" />
          </button>

          <div className="mt-5 pt-4 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-500">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>
              All figures and banking connectors operate on synthetic demonstration data. No production bank systems are accessed.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
