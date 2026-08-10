import { create } from 'zustand';
import type { LeaveRequest, LeaveType } from '@/lib/portal';
import { dstr, fromDstr } from '@/lib/portal';
import { LEAVE_REQUESTS } from '@/mockData/leaves';

export interface ApplyLeaveInput {
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

interface LeaveStore {
  requests: LeaveRequest[];
  applyLeave: (input: ApplyLeaveInput) => LeaveRequest;
  approveLeave: (id: string, note: string) => void;
  rejectLeave: (id: string, note: string) => void;
  reset: () => void;
}

function computeDays(start: string, end: string): number {
  const diff = fromDstr(end).getTime() - fromDstr(start).getTime();
  return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
}

export const useLeaveStore = create<LeaveStore>()((set, get) => ({
  requests: LEAVE_REQUESTS,

  applyLeave: (input) => {
    const request: LeaveRequest = {
      id: `LV-${Math.floor(1034 + Math.random() * 900)}`,
      userId: 'EMP0042',
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      totalDays: computeDays(input.startDate, input.endDate),
      status: 'Pending',
      reason: input.reason,
      approverNotes: '',
      appliedOn: dstr(new Date()),
    };
    set((s) => ({ requests: [request, ...s.requests] }));
    return request;
  },

  approveLeave: (id, note) => {
    set((s) => ({
      requests: s.requests.map((r) =>
        r.id === id
          ? { ...r, status: 'Approved', approverNotes: note || 'Approved.' }
          : r,
      ),
    }));
  },

  rejectLeave: (id, note) => {
    set((s) => ({
      requests: s.requests.map((r) =>
        r.id === id
          ? { ...r, status: 'Rejected', approverNotes: note || 'Rejected.' }
          : r,
      ),
    }));
  },

  reset: () => set({ requests: LEAVE_REQUESTS }),
}));

export function useMyLeaveRequests(): LeaveRequest[] {
  return useLeaveStore((s) =>
    s.requests.filter((r) => r.userId === 'EMP0042'),
  );
}

export function usePendingApprovals(): LeaveRequest[] {
  return useLeaveStore((s) =>
    s.requests.filter((r) => r.userId !== 'EMP0042' && r.status === 'Pending'),
  );
}
