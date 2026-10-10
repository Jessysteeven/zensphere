'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { TopNav } from './layout/TopNav';
import { Sidebar } from './layout/Sidebar';
import { useAuthStore, useAuthReady } from '@/store/portal/useAuthStore';
import { CallProvider } from './call/CallProvider';
import { useChatSync } from '@/hooks/useChatSync';

export function MainLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);
  const ready = useAuthReady();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useChatSync();

  useEffect(() => {
    if (ready && !currentUser) {
      router.replace('/login');
    }
  }, [ready, currentUser, router]);

  if (!ready || !currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <span className="size-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
      </div>
    );
  }

  return (
    <CallProvider>
      <div className="flex min-h-screen flex-col bg-gray-50">
        <TopNav onOpenMobile={() => setMobileOpen(true)} />
        <div className="flex flex-1">
          <Sidebar
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((v) => !v)}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />
          <main className="min-w-0 flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
    </CallProvider>
  );
}
