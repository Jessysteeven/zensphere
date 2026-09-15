'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';
import { useClickOutside } from '@/hooks/useClickOutside';
import { Avatar } from '@/components/portal/common/Avatar';
import { useAuthStore } from '@/store/portal/useAuthStore';

export function ProfileDropdown() {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));

  if (!currentUser) return null;

  const name = `${currentUser.firstName} ${currentUser.lastName}`;
  const roleLabel = currentUser.role === 'hr' ? 'HR / Admin' : 'Employee';

  function handleLogout() {
    logout();
    router.replace('/login');
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-white/10"
      >
        <Avatar name={name} color={currentUser.avatarColor} src={currentUser.avatarImage} className="size-8" />
        <span className="hidden text-left md:block">
          <span className="block text-sm font-medium leading-tight text-white">{name}</span>
          <span className="block text-xs leading-tight text-slate-400">{roleLabel}</span>
        </span>
        <ChevronDown className="size-4 text-slate-400" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
              <Avatar name={name} color={currentUser.avatarColor} src={currentUser.avatarImage} className="size-10" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
                <p className="truncate text-xs text-slate-500">{currentUser.email}</p>
              </div>
            </div>

            <div className="px-4 py-2">
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {roleLabel}
              </span>
            </div>

            <div className="border-t border-slate-100 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push('/settings');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
              >
                <UserRound className="size-4 text-slate-400" /> My Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push('/settings');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Settings className="size-4 text-slate-400" /> Settings
              </button>
            </div>

            <div className="border-t border-slate-100 p-1.5">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 transition-colors hover:bg-rose-50"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
