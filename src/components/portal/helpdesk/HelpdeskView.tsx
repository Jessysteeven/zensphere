'use client';

import { useMemo, useState } from 'react';
import { ClipboardList, LifeBuoy, Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { shortDate, TICKET_CATEGORY_LABELS, TICKET_PRIORITY_LABELS } from '@/lib/portal';
import type { Ticket, TicketCategory, TicketPriority, TicketStatus } from '@/lib/portal';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Avatar } from '@/components/portal/common/Avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuthStore, userName } from '@/store/portal/useAuthStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';
import { HelpdeskPageSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { RaiseTicketModal } from './RaiseTicketModal';
import { TicketDetailModal } from './TicketDetailModal';

const MY_STATUS_FILTERS: Array<TicketStatus | 'All'> = ['All', 'Open', 'In Progress', 'Resolved', 'Closed'];

const PRIORITY_DOT: Record<TicketPriority, string> = {
  LOW: 'bg-slate-300',
  MEDIUM: 'bg-sky-400',
  HIGH: 'bg-amber-400',
  URGENT: 'bg-rose-500',
};

export function HelpdeskView() {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const tickets = useHelpdeskStore((s) => s.tickets);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);

  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'All'>('All');
  const [queuePriority, setQueuePriority] = useState<TicketPriority | 'All'>('All');
  const [queueCategory, setQueueCategory] = useState<TicketCategory | 'All'>('All');
  const [queueSearch, setQueueSearch] = useState('');

  const isHR = currentUser?.role === 'hr' || currentUser?.role === 'admin';

  const myTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.userId === 'EMP0042')
        .filter((t) => statusFilter === 'All' || t.status === statusFilter)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [tickets, statusFilter],
  );

  const queueTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.userId !== 'EMP0042')
        .filter((t) => queuePriority === 'All' || t.priority === queuePriority)
        .filter((t) => queueCategory === 'All' || t.category === queueCategory)
        .filter((t) =>
          queueSearch.trim()
            ? `${t.subject} ${t.id} ${userName(users, t.userId)}`
                .toLowerCase()
                .includes(queueSearch.trim().toLowerCase())
            : true,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [tickets, queuePriority, queueCategory, queueSearch, users],
  );

  const loading = usePortalLoading();
  if (loading) return <HelpdeskPageSkeleton />;

  const openCount = tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length;

  return (
    <div>
      <PageHeader
        title="HR Helpdesk & Tickets"
        subtitle={isHR ? 'Manage the employee support queue.' : 'Raise and track your support tickets.'}
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="size-4" /> Raise New Ticket
          </Button>
        }
      />

      {/* Summary chips */}
      <div className="mb-5 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
          <LifeBuoy className="size-3.5" /> {openCount} open across team
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          <ClipboardList className="size-3.5" /> {myTickets.length} of my tickets
        </span>
      </div>

      <Tabs defaultValue={isHR ? 'queue' : 'mine'}>
        <TabsList>
          <TabsTrigger value="mine">My Tickets</TabsTrigger>
          {isHR && <TabsTrigger value="queue">Ticket Queue ({queueTickets.length})</TabsTrigger>}
        </TabsList>

        {/* ===== My Tickets ===== */}
        <TabsContent value="mine">
          <div className="mb-4 flex flex-wrap gap-2">
            {MY_STATUS_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  statusFilter === filter
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50',
                )}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {myTickets.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white p-12 text-center">
                <LifeBuoy className="mx-auto size-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-600">No tickets here</p>
                <p className="text-xs text-slate-400">Try a different filter or raise a new ticket.</p>
              </div>
            )}
            {myTickets.map((ticket) => (
              <Card
                key={ticket.id}
                className="group border-slate-200 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-medium text-indigo-600">{ticket.id}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{ticket.subject}</p>
                    </div>
                    <span className={cn('mt-1 size-2.5 shrink-0 rounded-full', PRIORITY_DOT[ticket.priority])} title={TICKET_PRIORITY_LABELS[ticket.priority]} />
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">{ticket.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{TICKET_CATEGORY_LABELS[ticket.category]}</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-400">Raised {shortDate(ticket.createdAt)}</span>
                    <span className="text-xs text-slate-400">{ticket.responses.length} response{ticket.responses.length === 1 ? '' : 's'}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ===== HR Ticket Queue ===== */}
        {isHR && (
          <TabsContent value="queue">
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search subject, ID or employee…"
                  className="pl-9"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                />
              </div>
              <Select value={queuePriority} onValueChange={(v) => setQueuePriority(v as TicketPriority | 'All')}>
                <SelectTrigger>
                  <SelectValue placeholder="All priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All priorities</SelectItem>
                  <SelectItem value="URGENT">Urgent</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                </SelectContent>
              </Select>
              <Select value={queueCategory} onValueChange={(v) => setQueueCategory(v as TicketCategory | 'All')}>
                <SelectTrigger>
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All categories</SelectItem>
                  <SelectItem value="PAYROLL">Payroll/Payslip</SelectItem>
                  <SelectItem value="IT_EQUIPMENT">IT Equipment</SelectItem>
                  <SelectItem value="HR_POLICY">HR Policy</SelectItem>
                  <SelectItem value="GENERAL">General Inquiry</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3 font-semibold">Ticket</th>
                        <th className="px-4 py-3 font-semibold">Requester</th>
                        <th className="px-4 py-3 font-semibold">Category</th>
                        <th className="px-4 py-3 font-semibold">Priority</th>
                        <th className="px-4 py-3 font-semibold">Raised</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {queueTickets.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                            No tickets match the current filters.
                          </td>
                        </tr>
                      )}
                      {queueTickets.map((ticket) => {
                        const requester = userName(users, ticket.userId);
                        const requesterUser = users.find((u) => u.id === ticket.userId);
                        return (
                          <tr key={ticket.id} className="transition-colors hover:bg-slate-50">
                            <td className="max-w-[16rem] px-4 py-3">
                              <p className="font-mono text-[11px] font-medium text-indigo-600">{ticket.id}</p>
                              <p className="truncate text-sm font-medium text-slate-800">{ticket.subject}</p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <Avatar name={requester} color={requesterUser?.avatarColor} src={requesterUser?.avatarImage} className="size-7" />
                                <span className="text-slate-700">{requester}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-500">{TICKET_CATEGORY_LABELS[ticket.category]}</td>
                            <td className="px-4 py-3">
                              <StatusBadge status={ticket.priority} label={TICKET_PRIORITY_LABELS[ticket.priority]} />
                            </td>
                            <td className="px-4 py-3 text-slate-500">{shortDate(ticket.createdAt)}</td>
                            <td className="px-4 py-3">
                              <StatusBadge status={ticket.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button size="sm" variant="outline" onClick={() => setActiveTicket(ticket)}>
                                Manage
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <RaiseTicketModal open={modalOpen} onOpenChange={setModalOpen} />
      <TicketDetailModal ticket={activeTicket} onClose={() => setActiveTicket(null)} />
    </div>
  );
}
