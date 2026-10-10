import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';
import { dateOnly } from '../utils/dates';

/**
 * GET /api/holidays?region=Hyderabad
 * Returns holidays, optionally filtered by region, oldest first.
 */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const region = req.query.region as string | undefined;

  const holidays = await prisma.holiday.findMany({
    where: region ? { region } : undefined,
    orderBy: { date: 'asc' },
  });

  ok(res, { holidays });
});

/**
 * POST /api/holidays
 * Admin only — adds an official holiday. dayOfWeek is derived from the date.
 */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const { title, date, region, isOptional } = req.body;

  const d = dateOnly(date as string);
  const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'long' });

  const holiday = await prisma.holiday.create({
    data: {
      title: title as string,
      date: d,
      dayOfWeek,
      region: region as string,
      isOptional: isOptional ?? false,
    },
  });

  ok(res, holiday, 201);
});
