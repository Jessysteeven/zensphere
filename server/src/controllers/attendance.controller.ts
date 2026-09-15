import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';
import { currentMonth, dateOnly, monthRange, startOfToday } from '../utils/dates';

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

const FACIAL_MATCH_THRESHOLD = 0.6;

/**
 * POST /api/attendance/facial-verify
 * Verifies a face descriptor against the user's enrolled vector,
 * then records a CHECK_IN or CHECK_OUT attendance entry atomically.
 */
export const facialVerify = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { faceDescriptor, action } = req.body as {
    faceDescriptor: number[];
    action: 'CHECK_IN' | 'CHECK_OUT';
  };

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { faceDescriptor: true },
  });

  if (!profile?.faceDescriptor) {
    throw new ApiError(400, 'No face registered. Please contact HR.');
  }

  const stored = profile.faceDescriptor as unknown as number[];
  if (!Array.isArray(stored) || stored.length !== faceDescriptor.length) {
    throw new ApiError(400, 'No face registered. Please contact HR.');
  }

  const distance = euclideanDistance(faceDescriptor, stored);
  if (distance >= FACIAL_MATCH_THRESHOLD) {
    throw new ApiError(401, 'Facial verification failed: Identity mismatch');
  }

  const date = startOfToday();
  const existing = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date } },
  });

  if (action === 'CHECK_IN') {
    if (existing?.checkIn) {
      throw new ApiError(409, 'You have already checked in today.');
    }
    const record = existing
      ? await prisma.attendance.update({
          where: { id: existing.id },
          data: { checkIn: new Date() },
        })
      : await prisma.attendance.create({
          data: { userId, date, checkIn: new Date() },
        });
    ok(res, { success: true, action, timestamp: record.checkIn }, 201);
  } else {
    if (!existing) {
      throw new ApiError(404, 'No check-in found for today.');
    }
    if (existing.checkOut) {
      throw new ApiError(409, 'You have already checked out today.');
    }
    if (!existing.checkIn) {
      throw new ApiError(409, 'Cannot check out before checking in.');
    }
    const checkOutTime = new Date();
    const durationMinutes = Math.max(
      0,
      Math.round((checkOutTime.getTime() - existing.checkIn.getTime()) / 60000),
    );
    const record = await prisma.attendance.update({
      where: { id: existing.id },
      data: { checkOut: checkOutTime, durationMinutes },
    });
    ok(res, { success: true, action, timestamp: record.checkOut });
  }
});

/**
 * POST /api/attendance/check-in
 * Creates today's check-in. Duplicate check-ins are rejected.
 */
export const checkIn = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const date = startOfToday();

  const existing = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date } },
  });

  if (existing?.checkIn) {
    throw new ApiError(409, 'You have already checked in today.');
  }

  const record = existing
    ? await prisma.attendance.update({
        where: { id: existing.id },
        data: { checkIn: new Date() },
      })
    : await prisma.attendance.create({
        data: { userId, date, checkIn: new Date() },
      });

  ok(res, record, 201);
});

/**
 * PUT /api/attendance/check-out
 * Closes today's attendance and computes the elapsed duration.
 */
export const checkOut = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const date = startOfToday();

  const existing = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date } },
  });

  if (!existing) {
    throw new ApiError(404, 'No check-in found for today.');
  }
  if (existing.checkOut) {
    throw new ApiError(409, 'You have already checked out today.');
  }
  if (!existing.checkIn) {
    throw new ApiError(409, 'Cannot check out before checking in.');
  }

  const checkOutTime = new Date();
  const durationMinutes = Math.max(
    0,
    Math.round((checkOutTime.getTime() - existing.checkIn.getTime()) / 60000),
  );

  const record = await prisma.attendance.update({
    where: { id: existing.id },
    data: { checkOut: checkOutTime, durationMinutes },
  });

  ok(res, record);
});

/**
 * GET /api/attendance/today
 * Returns the current user's attendance record for today (may be null).
 */
export const today = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const date = startOfToday();

  const record = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date } },
  });

  ok(res, { record });
});

/**
 * GET /api/attendance/my-logs?month=YYYY-MM
 * Returns the current user's monthly attendance logs + a summary.
 */
export const myLogs = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const month = (req.query.month as string | undefined) ?? currentMonth();
  const [start, end] = monthRange(month);

  const logs = await prisma.attendance.findMany({
    where: { userId, date: { gte: start, lt: end } },
    orderBy: { date: 'asc' },
  });

  const present = logs.filter((l) => l.checkIn);
  const summary = {
    presentDays: present.length,
    totalMinutes: logs.reduce((sum, l) => sum + l.durationMinutes, 0),
    averageMinutes: present.length ? Math.round(logs.reduce((sum, l) => sum + l.durationMinutes, 0) / present.length) : 0,
  };

  ok(res, { month, logs, summary });
});

/**
 * GET /api/attendance/all?date=YYYY-MM-DD | ?month=YYYY-MM
 * Admin/HR view — team attendance filtered by date or month.
 */
export const all = asyncHandler(async (req: Request, res: Response) => {
  const { date, month } = req.query as unknown as { date?: string; month?: string };

  const where: Prisma.AttendanceWhereInput = {};
  if (month) {
    const [start, end] = monthRange(month);
    where.date = { gte: start, lt: end };
  } else {
    where.date = date ? dateOnly(date) : startOfToday();
  }

  const logs = await prisma.attendance.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          profile: {
            select: { firstName: true, lastName: true, department: true, designation: true, region: true, avatarImage: true },
          },
        },
      },
    },
    orderBy: [{ date: 'asc' }, { checkIn: 'asc' }],
  });

  ok(res, { logs });
});
