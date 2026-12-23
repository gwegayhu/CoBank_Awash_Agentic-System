import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { UserRole } from '../types/banking';
import { apiFetch } from '../lib/api';
import { AgenticBankMark } from './BrandMarks';

interface SetupAccount {
  username: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  active: boolean;
  passwordSet: boolean;
}

interface AuthStatusResponse {
  closedSystem: boolean;
  adminPasscodeConfigured: boolean;
  needsPasswordSetup: boolean;
  setupAccounts: SetupAccount[];
}

interface LoginScreenProps {
  onSignIn: (identifier: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  onClearError: () => void;
}

export function LoginScreen({ onSignIn, loading, error, onClearError }: LoginScreenProps) {
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);
  const [adminPasscodeConfigured, setAdminPasscodeConfigured] = useState(false);
  const [setupAccounts, setSetupAccounts] = useState<SetupAccount[]>([]);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [initialPasswords, setInitialPasswords] = useState<Record<string, string>>({});
  const [bulkPassword, setBulkPassword] = useState('');
  const [showSetupPasswords, setShowSetupPasswords] = useState(false);
  const [activating, setActivating] = useState(false);
  const [setupDoneNotice, setSetupDoneNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preferSignInDuringSetup, setPreferSignInDuringSetup] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<AuthStatusResponse>('/api/auth/status')
      .then((res) => {
        if (!active) return;
        setNeedsPasswordSetup(Boolean(res.needsPasswordSetup));
        setAdminPasscodeConfigured(Boolean(res.adminPasscodeConfigured));
        const accounts = Array.isArray(res.setupAccounts) ? res.setupAccounts : [];
        setSetupAccounts(accounts);
        if (accounts.length > 0) {
          const initial: Record<string, string> = {};
          for (const a of accounts) initial[a.username] = '';
          setInitialPasswords(initial);
        }
      })
      .catch(() => {
        // Default to standard Sign In screen if status lookup fails.
      })
      .finally(() => {
        if (active) setStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleError = localError || error;

  async function handleSignInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    setSetupDoneNotice(null);
    if (!identifier.trim() || !password) {
      setLocalError('Enter your username or email and your password.');
      return;
    }
    await onSignIn(identifier.trim(), password);
  }

  function applyBulkPassword() {
    if (bulkPassword.length < 8) {
      setLocalError('Enter at least 8 characters before applying to all accounts.');
      return;
    }
    setLocalError(null);
    const next: Record<string, string> = {};
    for (const acc of setupAccounts) {
      next[acc.username] = bulkPassword;
    }
    setInitialPasswords(next);
  }

  async function handleActivateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    const entries = setupAccounts
      .map((a) => ({ username: a.username, password: initialPasswords[a.username] ?? '' }))
      .filter((entry) => entry.password.length > 0);

    if (entries.length !== setupAccounts.length) {
      setLocalError('Set an initial password for every provisioned user account before continuing.');
      return;
    }
    if (entries.some((entry) => entry.password.length < 8)) {
      setLocalError('Each password must be at least 8 characters long.');
      return;
    }

    setActivating(true);
    try {
      const res = await apiFetch<{ ok: boolean; activatedCount: number }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify({ entries }),
      });
      setNeedsPasswordSetup(false);
      setPreferSignInDuringSetup(false);
      setSetupAccounts([]);
      setInitialPasswords({});
      setBulkPassword('');
      setIdentifier('yohannes.t');
      setSetupDoneNotice(
        `Initial passwords saved securely for ${res.activatedCount} account(s). Sign in below with your username or email.`,
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to save initial passwords.');
    } finally {
      setActivating(false);
    }
  }

  const inputClass =
    'w-full min-h-[42px] rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#111633] placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:border-[#010066] focus-visible:ring-2 focus-visible:ring-[#010066]/20';

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-[#040633]">
      {/* Left Architectural Hero */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-[#040633] via-[#0B125E] to-[#0A1845]">
        <img
          src="/assets/aistudio/image_d4470d6e.png"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top scale-110 blur-2xl opacity-45"
        />
        <div className="absolute inset-y-0 right-0 w-[62%] flex items-center justify-end pointer-events-none">
          <img
            src="/assets/aistudio/image_d4470d6e.png"
            alt="Awash Bank headquarters tower"
            referrerPolicy="no-referrer"
            className="h-full w-auto max-w-full object-contain object-right brightness-95 contrast-105"
          />
        </div>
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
                referrerPolicy="no-referrer"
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
            Closed multi-agent intelligence console with administrator-provisioned access.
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

        <div className="relative z-10 text-xs text-slate-200/80 flex items-center gap-3">
          <span>ALTA Computec</span>
          <span aria-hidden="true" className="text-[#F69139]">·</span>
          <span>Closed Internal System</span>
          <span aria-hidden="true" className="text-[#F69139]">·</span>
          <span>RBAC &amp; Audit Enforced</span>
        </div>
      </div>

      {/* Right Sign-In Panel (Closed System) */}
      <div className="lg:col-span-5 flex flex-col justify-center bg-[#F4F6FA] p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between bg-gradient-to-r from-[#040633] to-[#0D1166] p-4 rounded-xl border border-[#F69139]/35">
            <AgenticBankMark light />
          </div>

          {!statusLoaded && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#010066]" />
              <span>Verifying system access configuration...</span>
            </div>
          )}

          {statusLoaded && needsPasswordSetup && !preferSignInDuringSetup ? (
            <form onSubmit={handleActivateSubmit} noValidate className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#C86512] mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>One-Time Initial Setup</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#010066] [text-wrap:balance]">
                  Set passwords for provisioned users
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  This closed system starts with four user accounts. Assign an initial password (8+ characters) for each account to lock setup and enable Sign In.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="bulk-password" className="text-xs font-semibold text-[#111633]">
                    Optional: apply one initial password to all
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSetupPasswords((p) => !p)}
                    className="text-xs font-medium text-[#010066] hover:underline cursor-pointer"
                  >
                    {showSetupPasswords ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    id="bulk-password"
                    type={showSetupPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={bulkPassword}
                    onChange={(e) => setBulkPassword(e.target.value)}
                    placeholder="Initial password (8+ chars)"
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={applyBulkPassword}
                    className="px-3.5 min-h-[42px] rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#010066] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Apply All
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {setupAccounts.map((acc) => (
                  <div
                    key={acc.username}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#111633]">{acc.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                        <span className="font-mono text-[#010066]">{acc.username}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{acc.role}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {acc.email} · {acc.phone}
                      </div>
                    </div>
                    <input
                      type={showSetupPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      aria-label={`Initial password for ${acc.name}`}
                      value={initialPasswords[acc.username] ?? ''}
                      onChange={(e) =>
                        setInitialPasswords((prev) => ({ ...prev, [acc.username]: e.target.value }))
                      }
                      placeholder={`Password for ${acc.username}`}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              {visibleError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{visibleError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={activating}
                className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-[#010066] hover:bg-[#15218A] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer border-b-2 border-[#F69139] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#010066]/35"
              >
                {activating ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FDB069]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#FDB069]" />
                )}
                <span>{activating ? 'Saving passwords...' : 'Activate Accounts & Continue'}</span>
              </button>

              {adminPasscodeConfigured && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setPreferSignInDuringSetup(true);
                    }}
                    className="text-xs font-medium text-[#010066] hover:underline cursor-pointer"
                  >
                    Sign in with server admin passcode instead
                  </button>
                </div>
              )}
            </form>
          ) : null}

          {statusLoaded && (!needsPasswordSetup || preferSignInDuringSetup) ? (
            <>
              <div className="flex items-center gap-2 text-xs font-medium text-[#C86512] mb-2">
                <Lock className="w-3.5 h-3.5" />
                <span>Authorized Access Only</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-[#010066] [text-wrap:balance]">
                Sign in to Awash Agentic Bank
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {adminPasscodeConfigured
                  ? 'Enter your username or work email and password to access the console.'
                  : 'Enter your assigned username or email and password.'}
              </p>

              {setupDoneNotice && (
                <div
                  role="status"
                  className="mt-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{setupDoneNotice}</span>
                </div>
              )}

              <form onSubmit={handleSignInSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="signin-identifier" className="block text-xs font-semibold text-[#111633] mb-1.5">
                    Username or email
                  </label>
                  <input
                    id="signin-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="username or name@awashbank.example"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="signin-password" className="block text-xs font-semibold text-[#111633] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputClass} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-slate-500 hover:text-[#010066] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#010066]/25"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {visibleError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{visibleError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-[#010066] hover:bg-[#15218A] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer border-b-2 border-[#F69139] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#010066]/35"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#FDB069]" />
                  ) : (
                    <ArrowRight className="w-4 h-4 text-[#FDB069]" />
                  )}
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                </button>

                {needsPasswordSetup && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        onClearError();
                        setPreferSignInDuringSetup(false);
                      }}
                      className="text-xs font-medium text-[#010066] hover:underline cursor-pointer"
                    >
                      Set initial passwords for provisioned accounts
                    </button>
                  </div>
                )}
              </form>
            </>
          ) : null}

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Closed internal system. Accounts are created and managed solely by Platform Administrators.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
