import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';

const ticketInclude = {
  user: {
    select: {
      id: true,
      email: true,
      profile: { select: { firstName: true, lastName: true, department: true, designation: true } },
    },
  },
  assignee: {
    select: {
      id: true,
      email: true,
      profile: { select: { firstName: true, lastName: true, department: true, designation: true } },
    },
  },
  _count: { select: { comments: true } },
  comments: {
    orderBy: { createdAt: 'asc' },
    include: {
      author: {
        select: {
          id: true,
          email: true,
          role: true,
          profile: { select: { firstName: true, lastName: true } },
        },
      },
    },
  },
} as const;

/**
 * POST /api/tickets
 * Creates a new support ticket as the current user.
 */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const { category, priority, subject, description } = req.body;

  const ticket = await prisma.ticket.create({
    data: {
      userId: req.user!.id,
      category,
      priority,
      subject: subject as string,
      description: description as string,
    },
    include: ticketInclude,
  });

  ok(res, ticket, 201);
});

/**
 * GET /api/tickets/my-tickets
 * Returns the current user's raised tickets, newest first.
 */
export const myTickets = asyncHandler(async (req: Request, res: Response) => {
  const tickets = await prisma.ticket.findMany({
    where: { userId: req.user!.id },
    include: ticketInclude,
    orderBy: { createdAt: 'desc' },
  });
  ok(res, { tickets });
});

/**
 * GET /api/tickets/all?category=&priority=&status=
 * Admin/HR view — all tickets with optional filters.
 */
export const all = asyncHandler(async (req: Request, res: Response) => {
  const { category, priority, status } = req.query as {
    category?: string;
    priority?: string;
    status?: string;
  };

  const where: Prisma.TicketWhereInput = {};
  if (category) where.category = category as Prisma.TicketWhereInput['category'];
  if (priority) where.priority = priority as Prisma.TicketWhereInput['priority'];
  if (status) where.status = status as Prisma.TicketWhereInput['status'];

  const tickets = await prisma.ticket.findMany({
    where,
    include: ticketInclude,
    orderBy: { createdAt: 'desc' },
  });

  ok(res, { tickets });
});

/**
 * PATCH /api/tickets/:id/status
 * Admin/HR view — updates ticket status and/or assignment.
 */
export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, assignedTo } = req.body;

  const existing = await prisma.ticket.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (assignedTo !== undefined && assignedTo !== null) {
    const assignee = await prisma.user.findUnique({ where: { id: assignedTo } });
    if (!assignee) {
      throw new ApiError(400, 'The assigned user does not exist.');
    }
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      status: status as Prisma.TicketUpdateInput['status'],
      assignedTo: assignedTo ?? existing.assignedTo,
    },
    include: ticketInclude,
  });

  ok(res, ticket);
});

/**
 * POST /api/tickets/:id/comments
 * Appends a response comment to a ticket thread.
 */
export const addComment = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { comment } = req.body;

  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const created = await prisma.ticketComment.create({
    data: {
      ticketId: id,
      authorId: req.user!.id,
      comment: comment as string,
    },
    include: {
      author: {
        select: {
          id: true,
          email: true,
          role: true,
          profile: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });

  ok(res, created, 201);
});
