import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';
import { dateOnly, dayCountInclusive, startOfToday } from '../utils/dates';

/**
 * POST /api/leaves
 * Submits a new leave request with date validation.
 */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const { type, startDate, endDate, reason } = req.body;

  const start = dateOnly(startDate as string);
  const end = dateOnly(endDate as string);
  const today = startOfToday();

  if (end < start) {
    throw new ApiError(400, 'End date cannot be before the start date.');
  }
  if (start < today) {
    throw new ApiError(400, 'Leave cannot start in the past.');
  }

  const totalDays = dayCountInclusive(start, end);

  const leave = await prisma.leaveRequest.create({
    data: {
      userId: req.user!.id,
      type,
      startDate: start,
      endDate: end,
      totalDays,
      reason: reason as string,
    },
  });

  ok(res, leave, 201);
});

/**
 * GET /api/leaves/my-requests
 * Returns the current user's submitted leaves, newest first.
 */
export const myRequests = asyncHandler(async (req: Request, res: Response) => {
  const leaves = await prisma.leaveRequest.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });
  ok(res, { leaves });
});

/**
 * GET /api/leaves/pending
 * Admin/HR view — all pending requests across the company.
 */
export const pending = asyncHandler(async (_req: Request, res: Response) => {
  const leaves = await prisma.leaveRequest.findMany({
    where: { status: 'PENDING' },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { firstName: true, lastName: true, department: true, designation: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  ok(res, { leaves });
});

/**
 * PATCH /api/leaves/:id/status
 * Admin/HR view — approve or reject a pending request.
 */
export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, rejectionReason } = req.body;

  const existing = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Leave request not found.');
  }
  if (existing.status !== 'PENDING') {
    throw new ApiError(409, 'Only pending leave requests can be updated.');
  }
  if (status === 'REJECTED' && !rejectionReason) {
    throw new ApiError(400, 'A rejection reason is required when rejecting a request.');
  }

  const leave = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status,
      rejectionReason: status === 'REJECTED' ? rejectionReason : null,
    },
  });

  ok(res, leave);
});
