'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PortalLogo } from '@/components/portal/common/PortalLogo';
import { useAuthReady, useAuthStore } from '@/store/portal/useAuthStore';

const DEMO_ROLES = [
  {
    label: 'Demo Employee',
    email: 'employee@company.com',
    password: 'employee123',
    description: 'Self-service views',
    color: 'bg-indigo-500',
  },
  {
    label: 'Demo HR / Admin',
    email: 'hr@company.com',
    password: 'hr123',
    description: 'Approvals & directory',
    color: 'bg-rose-500',
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

export function LoginForm() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const ready = useAuthReady();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeRole, setActiveRole] = useState<string | null>(null);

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

  function fillRole(roleEmail: string) {
    const role = DEMO_ROLES.find((r) => r.email === roleEmail);
    if (!role) return;
    setActiveRole(roleEmail);
    setEmail(role.email);
    setPassword(role.password);
    setErrors({});
    setServerError(null);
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      {/* Decorative background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 size-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -bottom-32 right-0 size-[28rem] rounded-full bg-violet-600/15 blur-3xl" />
        <div className="absolute left-1/2 top-1/3 size-64 -translate-x-1/2 rounded-full bg-sky-500/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative w-full max-w-md"
      >
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex flex-col items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-8 py-7 text-center">
            <PortalLogo />
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
            <p className="text-sm text-slate-500">Sign in to your PulseHR workspace</p>
          </div>

          <div className="px-8 py-7">
            {/* Demo role cards */}
            <div className="mb-6 grid grid-cols-2 gap-3">
              {DEMO_ROLES.map((role) => (
                <button
                  key={role.email}
                  type="button"
                  onClick={() => fillRole(role.email)}
                  className={cn(
                    'group rounded-xl border-2 p-3 text-left transition-all',
                    activeRole === role.email
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50',
                  )}
                >
                  <span className={cn('mb-2 flex size-8 items-center justify-center rounded-full text-[11px] font-bold text-white', role.color)}>
                    {role.label.split(' ')[1]?.slice(0, 1) ?? 'D'}
                  </span>
                  <span className="block text-sm font-semibold text-slate-800">{role.label}</span>
                  <span className="block text-xs text-slate-400">{role.description}</span>
                  <span className="mt-1 block truncate text-[10px] text-slate-400">{role.email}</span>
                </button>
              ))}
            </div>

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
                <button type="button" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
                  Forgot password?
                </button>
              </div>

              {serverError && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                  {serverError}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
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

            <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
              Demo build — tap a role card to auto-fill credentials.
              <br />© 2026 PulseHR. Signing in with the PulseHR API.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
