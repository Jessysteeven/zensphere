'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Briefcase, Eye, EyeOff, Fingerprint, Loader2, LockKeyhole, Mail, MessageCircle, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PortalLogo } from '@/components/portal/common/PortalLogo';
import { useAuthReady, useAuthStore } from '@/store/portal/useAuthStore';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

const FEATURES = [
  { icon: Fingerprint, label: 'Face & one-tap attendance tracking' },
  { icon: MessageCircle, label: 'Team chat, group calls, and presence' },
  { icon: ShieldCheck, label: 'Leave, approvals, and HR admin tools' },
];

export function LoginForm() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const loginDemo = useAuthStore((s) => s.loginDemo);
  const ready = useAuthReady();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [demoRole, setDemoRole] = useState<'hr' | 'employee' | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const alreadyAuthed = useAuthStore((s) => s.currentUser);
  useEffect(() => {
    if (ready && alreadyAuthed) router.replace('/dashboard');
  }, [ready, alreadyAuthed, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <span className="size-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
      </div>
    );
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Email is required.';
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;

    setLoading(true);
    const result = await login(email, password);
    setLoading(false);

    if (!result.ok) {
      setServerError(result.error ?? 'Unable to sign in.');
      return;
    }
    const user = useAuthStore.getState().currentUser;
    toast.success(`Welcome back, ${user?.firstName ?? 'there'}!`);
    router.replace('/dashboard');
  }

  async function handleDemo(role: 'hr' | 'employee') {
    if (demoRole) return;
    setDemoRole(role);
    setDemoError(null);
    const result = await loginDemo(role);
    if (!result.ok) {
      setDemoError(result.error ?? 'Unable to enter the demo workspace.');
      setDemoRole(null);
      return;
    }
    const user = useAuthStore.getState().currentUser;
    toast.success(`Welcome to the demo, ${user?.firstName ?? 'there'}!`);
    router.replace('/dashboard');
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 lg:flex-row">
      {/* Brand panel */}
      <div className="relative flex flex-col justify-between overflow-hidden px-8 py-10 lg:w-1/2 lg:px-16 lg:py-14">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-24 size-96 rounded-full bg-indigo-600/25 blur-3xl" />
          <div className="absolute bottom-0 right-0 size-[26rem] rounded-full bg-violet-600/20 blur-3xl" />
          <div className="absolute left-1/3 top-1/2 size-72 -translate-y-1/2 rounded-full bg-sky-500/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.05]"
            style={{
              backgroundImage:
                'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
              backgroundSize: '44px 44px',
            }}
          />
        </div>

        <div className="relative flex items-center gap-4">
          <PortalLogo inverse />
          <span className="hidden text-sm font-medium text-slate-400 sm:block">Enterprise employee portal</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative max-w-md py-12 lg:py-0"
        >
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-indigo-200">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            People operations, simplified
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white lg:text-5xl">
            Work that stays
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent"> in balance.</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Attendance, leave, chat, calls, and HR approvals — one calm workspace for your whole team.
          </p>

          <ul className="mt-8 space-y-3">
            {FEATURES.map((f) => (
              <li key={f.label} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                  <f.icon className="size-4 text-indigo-300" />
                </span>
                {f.label}
              </li>
            ))}
          </ul>
        </motion.div>

        <p className="relative text-xs text-slate-500">© 2026 ZenSphere. All rights reserved.</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center bg-[#f8fafc] px-4 py-10 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="w-full max-w-md"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
            <div className="flex flex-col items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-8 py-7 text-center">
              <PortalLogo />
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
              <p className="text-sm text-slate-500">Sign in to your ZenSphere workspace</p>
            </div>

            <div className="px-8 py-7">
              <form onSubmit={handleSubmit} noValidate>
                {/* Email */}
                <div className="mb-4">
                  <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Work email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="you@company.com"
                      className={cn(
                        'h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2',
                        errors.email
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200',
                      )}
                    />
                  </div>
                  {errors.email && <p className="mt-1.5 text-xs text-rose-600">{errors.email}</p>}
                </div>

                {/* Password */}
                <div className="mb-2">
                  <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                      }}
                      placeholder="••••••••"
                      className={cn(
                        'h-10 w-full rounded-lg border bg-white py-2 pl-9 pr-10 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2',
                        errors.password
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200',
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="mt-1.5 text-xs text-rose-600">{errors.password}</p>}
                </div>

                <div className="mb-5 flex items-center justify-between">
                  <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={remember}
                      onClick={() => setRemember((v) => !v)}
                      className={cn(
                        'flex size-4 items-center justify-center rounded border transition-colors',
                        remember ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300 bg-white',
                      )}
                    >
                      {remember && (
                        <svg viewBox="0 0 12 12" className="size-3 text-white" fill="none">
                          <path d="M2.5 6.5 5 9l4.5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                    Remember me
                  </label>
                  <span className="text-sm text-slate-400">Contact HR to reset access</span>
                </div>

                {serverError && (
                  <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                    {serverError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Signing in…
                    </>
                  ) : (
                    'Sign In'
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-400">
                Secured sign-in · ZenSphere
              </p>
            </div>
          </div>

          {/* Demo access */}
          <div className="mt-6 flex items-center gap-3 text-xs font-medium uppercase tracking-widest text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            Or
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900">Exploring ZenSphere?</h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Jump straight in with a sample workspace — no sign-up or password needed.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleDemo('hr')}
                disabled={demoRole !== null}
                className={cn(
                  'flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-70',
                  'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700',
                )}
              >
                {demoRole === 'hr' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Briefcase className="size-4" />
                )}
                HR Manager view
              </button>
              <button
                type="button"
                onClick={() => handleDemo('employee')}
                disabled={demoRole !== null}
                className={cn(
                  'flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-70',
                  'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700',
                )}
              >
                {demoRole === 'employee' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <UserRound className="size-4" />
                )}
                Employee view
              </button>
            </div>
            {demoError && (
              <p className="mt-3 text-xs text-rose-600">{demoError}</p>
            )}
            <p className="mt-3 text-center text-[11px] text-slate-400">
              Demo workspace — sample data may reset at any time.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}