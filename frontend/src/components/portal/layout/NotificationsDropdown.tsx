'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  LifeBuoy,
  Palmtree,
  type LucideIcon,
} from 'lucide-react';
import { useClickOutside } from '@/hooks/useClickOutside';
import { cn } from '@/lib/utils';
import { dstr, relativeTime } from '@/lib/portal';
import type { AttendanceDay, LeaveRequest, Ticket } from '@/lib/portal';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';
import { useLeaveStore } from '@/store/portal/useLeaveStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';
import type { Employee } from '@/lib/portal';

interface NotificationItem {
  id: string;
  icon: LucideIcon;
  iconClass: string;
  title: string;
  meta: string;
  href: string;
}

function buildNotifications(
  currentUser: Employee | null,
  logs: AttendanceDay[],
  leaves: LeaveRequest[],
  tickets: Ticket[],
) {
  if (!currentUser) return [];
  const isHR = currentUser.role === 'hr' || currentUser.role === 'admin';

  const items: NotificationItem[] = [];

  const todayLog = logs.find(
    (l) => l.userId === currentUser.id && l.date === dstr(new Date()),
  );
  if (todayLog) {
    items.push({
      id: 'att-1',
      icon: CalendarCheck,
      iconClass: 'bg-emerald-100 text-emerald-600',
      title: todayLog.activeSince
        ? `Checked in at ${todayLog.activeSince}`
        : todayLog.checkOut
          ? `Checked out at ${todayLog.checkOut}`
          : `Checked in at ${todayLog.checkIn ?? '—'}`,
      meta: 'Today',
      href: '/attendance',
    });
  }

  if (isHR) {
    const pending = leaves.filter((r) => r.userId !== 'EMP0042' && r.status === 'Pending');
    if (pending.length > 0) {
      items.push({
        id: 'lv-pending',
        icon: Palmtree,
        iconClass: 'bg-amber-100 text-amber-600',
        title: `${pending.length} leave request${pending.length > 1 ? 's' : ''} awaiting approval`,
        meta: 'Action needed',
        href: '/leaves',
      });
    }
  } else {
    const myPending = leaves.filter((r) => r.userId === 'EMP0042' && r.status === 'Pending');
    const updated = leaves.find((r) => r.userId === 'EMP0042' && r.status !== 'Pending');
    if (myPending.length > 0) {
      items.push({
        id: 'lv-mine',
        icon: Palmtree,
        iconClass: 'bg-amber-100 text-amber-600',
        title: `${myPending.length} leave request${myPending.length > 1 ? 's' : ''} under review`,
        meta: 'Pending',
        href: '/leaves',
      });
    } else if (updated) {
      items.push({
        id: 'lv-done',
        icon: Palmtree,
        iconClass: 'bg-indigo-100 text-indigo-600',
        title: `Leave ${updated.status.toLowerCase()}: ${updated.id}`,
        meta: relativeTime(updated.appliedOn),
        href: '/leaves',
      });
    }
  }

  const openTickets = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress',
  );
  if (openTickets.length > 0) {
    items.push({
      id: 'tk-open',
      icon: LifeBuoy,
      iconClass: 'bg-sky-100 text-sky-600',
      title: isHR
        ? `${openTickets.length} ticket${openTickets.length > 1 ? 's' : ''} in the queue`
        : `${openTickets.length} of your ticket${openTickets.length > 1 ? 's' : ''} still open`,
      meta: 'Active',
      href: '/helpdesk',
    });
  }

  return items;
}

export function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const router = useRouter();

  const currentUser = useAuthStore((s) => s.currentUser);
  const logs = useAttendanceStore((s) => s.logs);
  const leaves = useLeaveStore((s) => s.requests);
  const tickets = useHelpdeskStore((s) => s.tickets);
  const notifications = useMemo(
    () => buildNotifications(currentUser, logs, leaves, tickets),
    [currentUser, logs, leaves, tickets],
  );

  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));
  const unread = cleared ? 0 : notifications.length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        aria-label="Notifications"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-80 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => setCleared(true)}
                  className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <CheckCheck className="size-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">
                  You&apos;re all caught up.
                </p>
              ) : (
                <ul>
                  {notifications.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id} className="border-b border-slate-50 last:border-0">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push(item.href);
                          }}
                          className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                        >
                          <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', item.iconClass)}>
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium leading-snug text-slate-800">{item.title}</span>
                            <span className="mt-0.5 block text-xs text-slate-400">{item.meta}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
