import { create } from 'zustand';
import type {
  AttendanceDay,
  RegularizationRequest,
  WorkMode,
} from '@/lib/portal';
import { dstr, pad } from '@/lib/portal';
import { buildAttendanceForMonth } from '@/mockData/attendance';

function nowTime(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toHHMM(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface ServerTodayRecord {
  checkIn: string | Date | null;
  checkOut: string | Date | null;
}

export interface RegularizationInput {
  date: string;
  checkIn: string;
  checkOut: string;
  reason: string;
}

interface AttendanceStore {
  userId: string;
  logs: AttendanceDay[];
  regularizations: RegularizationRequest[];
  checkIn: (workMode?: WorkMode) => AttendanceDay;
  checkOut: () => AttendanceDay | null;
  setWorkMode: (workMode: WorkMode) => void;
  syncTodayFromServer: (record: ServerTodayRecord | null) => void;
  submitRegularization: (input: RegularizationInput) => void;
  reset: () => void;
}

function todayLog(logs: AttendanceDay[], userId: string): AttendanceDay | null {
  const today = dstr(new Date());
  return logs.find((l) => l.userId === userId && l.date === today) ?? null;
}

export const useAttendanceStore = create<AttendanceStore>()((set, get) => {
  const now = new Date();
  const initialLogs = buildAttendanceForMonth('EMP0042', now.getFullYear(), now.getMonth(), now);

  return {
    userId: 'EMP0042',
    logs: initialLogs,
    regularizations: [
      {
        id: 'REG-201',
        date: '2026-07-30',
        checkIn: '09:02',
        checkOut: '18:10',
        reason: 'Missed check-in punch while onboarding a new hire.',
        status: 'Approved',
      },
    ],

    checkIn: (workMode = 'Office') => {
      const state = get();
      const today = dstr(new Date());
      const existing = todayLog(state.logs, state.userId);
      const updated: AttendanceDay = {
        id: `${state.userId}-${today}`,
        userId: state.userId,
        date: today,
        checkIn: nowTime(),
        checkOut: null,
        status: 'present',
        workMode: existing?.workMode ?? workMode,
      };
      set((s) => ({
        logs: existing
          ? s.logs.map((l) => (l.date === today && l.userId === s.userId ? updated : l))
          : [...s.logs, updated],
      }));
      return updated;
    },

    checkOut: () => {
      const state = get();
      const existing = todayLog(state.logs, state.userId);
      if (!existing) return null;
      const updated: AttendanceDay = { ...existing, checkOut: nowTime() };
      set((s) => ({
        logs: s.logs.map((l) =>
          l.date === updated.date && l.userId === s.userId ? updated : l,
        ),
      }));
      return updated;
    },

    setWorkMode: (workMode) => {
      const state = get();
      const existing = todayLog(state.logs, state.userId);
      if (!existing) return;
      const updated: AttendanceDay = { ...existing, workMode };
      set((s) => ({
        logs: s.logs.map((l) =>
          l.date === updated.date && l.userId === s.userId ? updated : l,
        ),
      }));
    },

    syncTodayFromServer: (record) => {
      if (!record) return;
      const state = get();
      const today = dstr(new Date());
      const existing = todayLog(state.logs, state.userId);
      const checkIn = record.checkIn ? toHHMM(record.checkIn) : (existing?.checkIn ?? null);
      const checkOut = record.checkOut ? toHHMM(record.checkOut) : (existing?.checkOut ?? null);
      const updated: AttendanceDay = {
        id: `${state.userId}-${today}`,
        userId: state.userId,
        date: today,
        checkIn,
        checkOut,
        status: checkIn ? 'present' : 'absent',
        workMode: existing?.workMode ?? 'Office',
      };
      set((s) => ({
        logs: existing
          ? s.logs.map((l) => (
              l.date === today && l.userId === s.userId ? updated : l
            ))
          : [...s.logs, updated],
      }));
    },

    submitRegularization: (input) => {
      const id = `REG-${String(get().regularizations.length + 202)}`;
      set((s) => ({
        regularizations: [
          {
            id,
            date: input.date,
            checkIn: input.checkIn,
            checkOut: input.checkOut,
            reason: input.reason,
            status: 'Pending',
          },
          ...s.regularizations,
        ],
      }));
    },

    reset: () => {
      const nowDate = new Date();
      set({
        logs: buildAttendanceForMonth(
          'EMP0042',
          nowDate.getFullYear(),
          nowDate.getMonth(),
          nowDate,
        ),
        regularizations: [],
      });
    },
  };
});
