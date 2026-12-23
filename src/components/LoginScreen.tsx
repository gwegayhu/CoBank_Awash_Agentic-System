import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { AgenticBankMark } from './BrandMarks';

interface LoginScreenProps {
  onSignIn: (identifier: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  onClearError: () => void;
}

export function LoginScreen({ onSignIn, loading, error, onClearError }: LoginScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const visibleError = localError || error;

  async function handleSignInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    if (!identifier.trim() || !password) {
      setLocalError('Enter your username or email and your password.');
      return;
    }
    await onSignIn(identifier.trim(), password);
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

      {/* Right Sign-In Panel (Sign In Only) */}
      <div className="lg:col-span-5 flex flex-col justify-center bg-[#F4F6FA] p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between bg-gradient-to-r from-[#040633] to-[#0D1166] p-4 rounded-xl border border-[#F69139]/35">
            <AgenticBankMark light />
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#C86512] mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Authorized Access Only</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#010066] [text-wrap:balance]">
            Sign in to Awash Agentic Bank
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Enter your username or email and password to continue.
          </p>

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
          </form>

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
