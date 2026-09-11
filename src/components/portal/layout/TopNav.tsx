'use client';

import { Menu } from 'lucide-react';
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

      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <NotificationsDropdown />
        <ProfileDropdown />
      </div>
    </header>
  );
}
