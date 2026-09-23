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

function timeToSeconds(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 3600 + m * 60;
}

function nowSeconds(): number {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

function toSecondsOfDay(value: Date | string): number {
  const d = value instanceof Date ? value : new Date(value);
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

export interface ServerTodayRecord {
  checkIn: string | Date | null;
  checkOut: string | Date | null;
  activeSince: string | Date | null;
  workedSeconds?: number | null;
  durationMinutes?: number | null;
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
        checkIn: existing?.checkIn ?? nowTime(),
        checkOut: existing?.checkOut ?? null,
        activeSince: nowTime(),
        activeSinceSeconds: nowSeconds(),
        workedSeconds: existing?.workedSeconds ?? 0,
        durationMinutes: existing?.durationMinutes ?? 0,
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
      if (!existing?.activeSince) return null;
      const activeStartSeconds = existing.activeSinceSeconds ?? timeToSeconds(existing.activeSince);
      const segmentSeconds = Math.max(0, nowSeconds() - activeStartSeconds);
      const workedSeconds = existing.workedSeconds + segmentSeconds;
      const updated: AttendanceDay = {
        ...existing,
        checkOut: nowTime(),
        activeSince: null,
        activeSinceSeconds: null,
        workedSeconds,
        durationMinutes: Math.round(workedSeconds / 60),
      };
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
      const state = get();
      const today = dstr(new Date());
      const existing = todayLog(state.logs, state.userId);

      if (!record) {
        // No record for today => the previous day's active segment must not
        // carry over. Reset today's entry so the widget shows a fresh Check In.
        if (!existing) return;
        const cleared: AttendanceDay = {
          ...existing,
          date: today,
          checkIn: null,
          checkOut: null,
          activeSince: null,
          activeSinceSeconds: null,
          workedSeconds: 0,
          durationMinutes: 0,
          status: 'absent',
        };
        set((s) => ({
          logs: s.logs.map((l) =>
            l.date === today && l.userId === s.userId ? cleared : l,
          ),
        }));
        return;
      }

      const checkIn = record.checkIn ? toHHMM(record.checkIn) : null;
      const workedSeconds = record.workedSeconds ?? 0;
      const updated: AttendanceDay = {
        id: `${state.userId}-${today}`,
        userId: state.userId,
        date: today,
        checkIn,
        checkOut: record.checkOut ? toHHMM(record.checkOut) : null,
        activeSince: record.activeSince ? toHHMM(record.activeSince) : null,
        activeSinceSeconds: record.activeSince ? toSecondsOfDay(record.activeSince) : null,
        workedSeconds,
        durationMinutes: record.durationMinutes ?? Math.round(workedSeconds / 60),
        status: checkIn ? 'present' : (existing?.status ?? 'absent'),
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
