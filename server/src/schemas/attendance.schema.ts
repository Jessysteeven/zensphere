import { z } from 'zod';

export const facialVerifySchema = z.object({
  faceDescriptor: z
    .array(z.number())
    .length(128, 'A 128-dimensional face descriptor is required.'),
  action: z.enum(['CHECK_IN', 'CHECK_OUT'], { required_error: 'Action is required.' }),
});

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
