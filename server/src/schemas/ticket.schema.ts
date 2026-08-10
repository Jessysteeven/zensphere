import { z } from 'zod';

export const createTicketSchema = z.object({
  category: z.enum(['PAYROLL', 'IT_EQUIPMENT', 'HR_POLICY', 'GENERAL']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters.').max(200),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(5000, 'Description must be at most 5000 characters.'),
});

export const ticketQuerySchema = z.object({
  category: z.enum(['PAYROLL', 'IT_EQUIPMENT', 'HR_POLICY', 'GENERAL']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  assignedTo: z.string().min(1).nullable().optional(),
});

export const addCommentSchema = z.object({
  comment: z.string().trim().min(1, 'Comment cannot be empty.').max(5000),
});
