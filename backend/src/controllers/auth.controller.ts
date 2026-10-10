import type { Request, Response } from 'express';
import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { comparePassword, hashPassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { ok } from '../utils/respond';
import { dateOnly, startOfToday } from '../utils/dates';

type UserWithProfile = Prisma.UserGetPayload<{ include: { profile: true } }>;

function serializeUser(user: UserWithProfile) {
  const profile = user.profile
    ? {
        id: user.profile.id,
        firstName: user.profile.firstName,
        lastName: user.profile.lastName,
        department: user.profile.department,
        designation: user.profile.designation,
        joiningDate: user.profile.joiningDate,
        phone: user.profile.phone,
        region: user.profile.region,
        avatarImage: user.profile.avatarImage,
      }
    : null;
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    profile,
  };
}

/**
 * POST /api/auth/register
 * Admin/HR only. Creates a user + profile inside a transaction.
 */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body;
  const actorRole = req.user!.role;
  const requestedRole = (body.role ?? 'EMPLOYEE') as Role;

  if ((requestedRole === 'ADMIN' || requestedRole === 'HR') && actorRole !== 'ADMIN') {
    throw new ApiError(403, 'Only an admin can create admin or HR accounts.');
  }

  const email = (body.email as string).toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    throw new ApiError(409, 'An account with that email already exists.');
  }

  const passwordHash = await hashPassword(body.password as string);
  const joiningDate = body.joiningDate ? dateOnly(body.joiningDate) : startOfToday();

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: requestedRole,
      profile: {
        create: {
          firstName: body.firstName,
          lastName: body.lastName,
          department: body.department,
          designation: body.designation,
          joiningDate,
          phone: body.phone ?? null,
          region: body.region,
          avatarImage: body.avatarImage ?? null,
        },
      },
    },
    include: { profile: true },
  });

  ok(res, serializeUser(user), 201);
});

/**
 * POST /api/auth/login
 * Verifies credentials and returns a JWT + user payload.
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: (email as string).toLowerCase() },
    include: { profile: true },
  });
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const valid = await comparePassword(password as string, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken({ sub: user.id, role: user.role });
  ok(res, { token, user: serializeUser(user) });
});

/**
 * POST /api/auth/demo-login
 * One-click demo access for portfolio/showcase visitors. Issues a JWT for a
 * seeded demo account of the requested role without a password.
 */
const DEMO_ACCOUNTS: Record<'hr' | 'employee', string> = {
  hr: 'hr@company.com',
  employee: 'employee@company.com',
};

export const demoLogin = asyncHandler(async (req: Request, res: Response) => {
  const role = (req.body?.role ?? 'hr') as 'hr' | 'employee';
  const email = DEMO_ACCOUNTS[role];
  if (!email) {
    throw new ApiError(400, 'Unknown demo role.');
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { profile: true },
  });
  if (!user) {
    throw new ApiError(404, 'Demo account is not provisioned yet. Please contact the owner.');
  }

  const token = signToken({ sub: user.id, role: user.role });
  ok(res, { token, user: serializeUser(user) });
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile and role.
 */
export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { profile: true },
  });
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  ok(res, serializeUser(user));
});
