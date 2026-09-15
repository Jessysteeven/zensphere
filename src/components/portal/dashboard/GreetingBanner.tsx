'use client';

import { Building2, Fingerprint, Sparkles } from 'lucide-react';
import type { Employee } from '@/lib/portal';
import { getGreeting, formatLong } from '@/lib/portal';
import { Avatar } from '@/components/portal/common/Avatar';

interface GreetingBannerProps {
  user: Employee;
}

export function GreetingBanner({ user }: GreetingBannerProps) {
  const hour = new Date().getHours();
  const fullName = `${user.firstName} ${user.lastName}`;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-6 text-white shadow-lg md:p-8">
      <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-24 size-64 rounded-full bg-violet-500/15 blur-3xl" />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-200 backdrop-blur">
            <Sparkles className="size-3.5" /> {formatLong(new Date())}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {getGreeting(hour)}, {user.firstName} 👋
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-300">
            <span className="font-medium text-slate-100">{user.designation}</span>
            <span className="hidden h-1 w-1 rounded-full bg-slate-500 sm:block" />
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4 text-indigo-300" /> {user.department}
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-slate-500 sm:block" />
            <span className="inline-flex items-center gap-1.5">
              <Fingerprint className="size-4 text-indigo-300" /> {user.employeeId}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-3 pr-6 backdrop-blur">
          <Avatar name={fullName} color={user.avatarColor} src={user.avatarImage} className="size-14" textClassName="text-lg" />
          <div>
            <p className="text-sm font-semibold text-white">{fullName}</p>
            <p className="text-xs text-slate-300">{user.department} · {user.location}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
