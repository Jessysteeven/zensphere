import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';

const userWithProfile = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
  profile: {
    select: {
      firstName: true,
      lastName: true,
      department: true,
      designation: true,
      joiningDate: true,
      phone: true,
      region: true,
      avatarImage: true,
    },
  },
} as const;

/**
 * GET /api/employees?search=&department=&page=&limit=
 * Admin/HR view — searchable, paginated employee directory.
 */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const { search, department, page, limit } = req.query as unknown as {
    search?: string;
    department?: string;
    page: number;
    limit: number;
  };

  const where: Prisma.UserWhereInput = {};

  if (search) {
    where.OR = [
      { email: { contains: search, mode: 'insensitive' } },
      {
        profile: {
          is: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  if (department) {
    where.profile = {
      is: { department: { equals: department, mode: 'insensitive' } },
    };
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userWithProfile,
      orderBy: { createdAt: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  ok(res, {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * GET /api/employees/:id
 * Admin/HR view — detailed profile of one employee.
 */
export const getById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const employee = await prisma.user.findUnique({
    where: { id },
    select: userWithProfile,
  });

  if (!employee) {
    throw new ApiError(404, 'Employee not found.');
  }

  ok(res, employee);
});
