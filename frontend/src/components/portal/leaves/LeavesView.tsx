'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Palmtree, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fullDate, shortDate, LEAVE_TYPE_LABELS } from '@/lib/portal';
import type { LeaveType } from '@/lib/portal';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Avatar } from '@/components/portal/common/Avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { useAuthStore, userName } from '@/store/portal/useAuthStore';
import { useLeaveStore } from '@/store/portal/useLeaveStore';
import { LeavesPageSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { LEAVE_BALANCES } from '@/mockData/leaves';
import { ApplyLeaveModal } from './ApplyLeaveModal';

const TYPE_STYLES: Record<LeaveType, string> = {
  SICK: 'bg-amber-100 text-amber-700',
  CASUAL: 'bg-sky-100 text-sky-700',
  EARNED: 'bg-indigo-100 text-indigo-700',
};

export function LeavesView() {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const requests = useLeaveStore((s) => s.requests);
  const approveLeave = useLeaveStore((s) => s.approveLeave);
  const rejectLeave = useLeaveStore((s) => s.rejectLeave);

  const [modalOpen, setModalOpen] = useState(false);
  const isHR = currentUser?.role === 'hr' || currentUser?.role === 'admin';

  const loading = usePortalLoading();
  if (loading) return <LeavesPageSkeleton />;

  const myRequests = requests
    .filter((r) => r.userId === 'EMP0042')
    .sort((a, b) => b.appliedOn.localeCompare(a.appliedOn));

  const teamRequests = requests
    .filter((r) => r.userId !== 'EMP0042')
    .sort((a, b) => b.appliedOn.localeCompare(a.appliedOn));

  function handleApprove(id: string, name: string) {
    approveLeave(id, `Approved by ${currentUser?.firstName} ${currentUser?.lastName}.`);
    toast.success(`Approved leave for ${name}.`);
  }

  function handleReject(id: string, name: string) {
    rejectLeave(id, `Rejected by ${currentUser?.firstName} ${currentUser?.lastName}.`);
    toast.success(`Rejected leave for ${name}.`);
  }

  return (
    <div>
      <PageHeader
        title="Leave Management"
        subtitle="Track balances, history and team approvals."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="size-4" /> Apply Leave
          </Button>
        }
      />

      {/* Balance summary */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {LEAVE_BALANCES.map((balance) => (
          <Card key={balance.type} className="border-slate-200 shadow-sm">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <span className={cn('flex size-7 items-center justify-center rounded-lg', TYPE_STYLES[balance.type])}>
                    <Palmtree className="size-4" />
                  </span>
                  {LEAVE_TYPE_LABELS[balance.type]} Leave
                </p>
                <p className="mt-1 text-xs text-slate-400">{balance.used} used of {balance.total} days</p>
              </div>
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {balance.total - balance.used}
                <span className="text-sm font-normal text-slate-400"> left</span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="mine">
        <TabsList>
          <TabsTrigger value="mine">My Leaves</TabsTrigger>
          {isHR && <TabsTrigger value="approvals">Team Approvals ({teamRequests.filter((r) => r.status === 'Pending').length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="mine">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Dates</th>
                      <th className="px-4 py-3 font-semibold">Total Days</th>
                      <th className="px-4 py-3 font-semibold">Applied On</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Approver Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myRequests.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                          No leave requests yet.
                        </td>
                      </tr>
                    )}
                    {myRequests.map((leave) => (
                      <tr key={leave.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium', TYPE_STYLES[leave.type])}>
                            {LEAVE_TYPE_LABELS[leave.type]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {shortDate(leave.startDate)} → {shortDate(leave.endDate)}
                          <span className="block text-xs text-slate-400">{fullDate(leave.startDate)}</span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{leave.totalDays}</td>
                        <td className="px-4 py-3 text-slate-500">{shortDate(leave.appliedOn)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={leave.status} />
                        </td>
                        <td className="max-w-[14rem] px-4 py-3 text-xs text-slate-500">
                          {leave.approverNotes || <span className="italic text-slate-300">Awaiting approval…</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {isHR && (
          <TabsContent value="approvals">
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3 font-semibold">Employee</th>
                        <th className="px-4 py-3 font-semibold">Type</th>
                        <th className="px-4 py-3 font-semibold">Dates</th>
                        <th className="px-4 py-3 font-semibold">Days</th>
                        <th className="px-4 py-3 font-semibold">Reason</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teamRequests.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                            No team leave requests.
                          </td>
                        </tr>
                      )}
                      {teamRequests.map((leave) => {
                        const requester = userName(users, leave.userId);
                        const requesterUser = users.find((u) => u.id === leave.userId);
                        return (
                          <tr key={leave.id} className="transition-colors hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={requester} color={requesterUser?.avatarColor} src={requesterUser?.avatarImage} className="size-8" />
                                <div>
                                  <p className="font-medium text-slate-800">{requester}</p>
                                  <p className="text-xs text-slate-400">{requesterUser?.department}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium', TYPE_STYLES[leave.type])}>
                                {LEAVE_TYPE_LABELS[leave.type]}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {shortDate(leave.startDate)} → {shortDate(leave.endDate)}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-slate-700">{leave.totalDays}</td>
                            <td className="max-w-[13rem] px-4 py-3 text-xs text-slate-500">
                              <span className="line-clamp-2">{leave.reason}</span>
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={leave.status} />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                {leave.status === 'Pending' ? (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                      onClick={() => handleApprove(leave.id, requester)}
                                    >
                                      <Check className="size-4" /> Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                                      onClick={() => handleReject(leave.id, requester)}
                                    >
                                      <X className="size-4" /> Reject
                                    </Button>
                                  </>
                                ) : (
                                  <span className="px-2 text-xs text-slate-400">{leave.approverNotes}</span>
                                )}
                              </div>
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

      <ApplyLeaveModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}
