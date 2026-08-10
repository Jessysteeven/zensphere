'use client';

import { Menu, Search } from 'lucide-react';
import { PortalLogo } from '@/components/portal/common/PortalLogo';
import { NotificationsDropdown } from './NotificationsDropdown';
import { ProfileDropdown } from './ProfileDropdown';

interface TopNavProps {
  onOpenMobile: () => void;
}

export function TopNav({ onOpenMobile }: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 md:px-6">
      <button
        type="button"
        onClick={onOpenMobile}
        className="rounded-lg p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>

      <PortalLogo inverse className="lg:hidden" />

      <div className="relative hidden max-w-md flex-1 items-center md:flex">
        <Search className="pointer-events-none absolute left-3 size-4 text-slate-400" />
        <input
          type="search"
          placeholder="Search employees, tickets, holidays…"
          className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800/60 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
      </div>

      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <NotificationsDropdown />
        <ProfileDropdown />
      </div>
    </header>
  );
}
