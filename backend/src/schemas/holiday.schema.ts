import { z } from 'zod';

export const holidayQuerySchema = z.object({
  region: z.string().trim().min(1).optional(),
});

export const createHolidaySchema = z.object({
  title: z.string().trim().min(1, 'Holiday title is required.'),
  date: z.string().date('Use YYYY-MM-DD.'),
  region: z.string().trim().min(1, 'Region is required.'),
  isOptional: z.boolean().optional(),
});
