import { z } from 'zod';

export const myLogsQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM for the month.')
    .optional(),
});

export const attendanceQuerySchema = z.object({
  date: z.string().date('Use YYYY-MM-DD for the date.').optional(),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM for the month.')
    .optional(),
});
