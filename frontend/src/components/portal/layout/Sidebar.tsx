'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChevronsLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_GROUPS } from './nav';
import { PortalLogo } from '@/components/portal/common/PortalLogo';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useLeaveStore } from '@/store/portal/useLeaveStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';
import { useChatStore } from '@/store/portal/useChatStore';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isHR = currentUser?.role === 'hr' || currentUser?.role === 'admin';
  const isActive = (href: string) => pathname === href;

  const openTickets = useHelpdeskStore(
    (s) => s.tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
  );
  const pendingApprovals = useLeaveStore(
    (s) => s.requests.filter((r) => r.userId !== 'EMP0042' && r.status === 'Pending').length,
  );
  const unreadMessages = useChatStore((s) =>
    s.conversations.reduce((sum, c) => sum + c.unreadCount, 0),
  );

  const badgeFor = (key?: 'pendingApprovals' | 'openTickets' | 'unreadMessages') =>
    key === 'openTickets'
      ? openTickets
      : key === 'unreadMessages'
        ? unreadMessages
        : key === 'pendingApprovals' && isHR
          ? pendingApprovals
          : 0;

  const nav = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => !item.hrOnly || isHR);
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.title}>
            {!collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {visibleItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const count = badgeFor(item.badgeKey);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        if (mobileOpen) onCloseMobile();
                      }}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg text-sm font-medium transition-colors',
                        collapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-2',
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-5 shrink-0',
                          active ? 'text-white' : 'text-slate-400 group-hover:text-slate-600',
                        )}
                      />
                      {!collapsed && <span className="flex-1">{item.label}</span>}
                      {!collapsed && count > 0 && (
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-700',
                          )}
                        >
                          {count}
                        </span>
                      )}
                      {collapsed && count > 0 && (
                        <span
                          className={cn(
                            'absolute right-1.5 top-1.5 size-2 rounded-full',
                            active ? 'bg-white' : 'bg-amber-500',
                          )}
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const collapseButton = (
    <div className={cn('border-t border-slate-200 p-3', collapsed && 'flex justify-center')}>
      <button
        type="button"
        onClick={onToggleCollapse}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900',
          collapsed ? 'justify-center px-0' : 'w-full',
        )}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <ChevronsLeft
          className={cn('size-5 text-slate-400 transition-transform', collapsed && 'rotate-180')}
        />
        {!collapsed && <span>Collapse</span>}
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 border-r border-slate-200 bg-white transition-[width] duration-300 lg:flex lg:flex-col',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        {nav}
        {collapseButton}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onCloseMobile} />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: 'spring', stiffness: 350, damping: 32 }}
            className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <PortalLogo />
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            {nav}
          </motion.aside>
        </div>
      )}
    </>
  );
}
