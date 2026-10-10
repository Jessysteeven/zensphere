import { z } from 'zod';

export const createLeaveSchema = z.object({
  type: z.enum(['CASUAL', 'SICK', 'EARNED']),
  startDate: z.string().date('Use YYYY-MM-DD.'),
  endDate: z.string().date('Use YYYY-MM-DD.'),
  reason: z
    .string()
    .trim()
    .min(5, 'Reason must be at least 5 characters.')
    .max(1000, 'Reason must be at most 1000 characters.'),
});

export const updateLeaveStatusSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z
    .string()
    .trim()
    .max(500, 'Rejection reason must be at most 500 characters.')
    .optional(),
});
