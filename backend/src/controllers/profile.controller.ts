import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { ok } from '../utils/respond';

/**
 * GET /api/profile/me
 * Returns the authenticated user's profile plus Face ID enrollment status.
 */
export const me = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;

  const profile = await prisma.profile.findUnique({ where: { userId } });
  if (!profile) {
    throw new ApiError(404, 'Profile not found.');
  }

  ok(res, {
    id: profile.id,
    firstName: profile.firstName,
    lastName: profile.lastName,
    department: profile.department,
    designation: profile.designation,
    avatarImage: profile.avatarImage,
    faceEnrolled: Array.isArray(profile.faceDescriptor),
  });
});

/**
 * PATCH /api/profile/avatar
 * Updates the authenticated user's profile photo (JPEG/PNG/WebP data URL).
 */
export const updateAvatar = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { avatarImage } = req.body as { avatarImage: string | null };

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) {
    throw new ApiError(404, 'Profile not found.');
  }

  await prisma.profile.update({
    where: { userId },
    data: { avatarImage },
  });

  ok(res, { message: 'Profile photo updated.' });
});

/**
 * POST /api/profile/enroll-face
 * Saves the authenticated user's averaged 128-float baseline face vector.
 */
export const enrollFace = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { faceDescriptor } = req.body as { faceDescriptor: number[] };

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) {
    throw new ApiError(404, 'Profile not found.');
  }

  await prisma.profile.update({
    where: { userId },
    data: { faceDescriptor },
  });

  ok(res, { message: 'Face vector successfully registered.' }, 201);
});
