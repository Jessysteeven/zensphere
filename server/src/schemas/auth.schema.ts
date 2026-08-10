import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  firstName: z.string().trim().min(1, 'First name is required.'),
  lastName: z.string().trim().min(1, 'Last name is required.'),
  department: z.string().trim().min(1, 'Department is required.'),
  designation: z.string().trim().min(1, 'Designation is required.'),
  joiningDate: z.string().date('Use YYYY-MM-DD.').optional(),
  phone: z.string().trim().optional().nullable(),
  region: z.string().trim().min(1).default('Hyderabad - India'),
  role: z.enum(['ADMIN', 'HR', 'EMPLOYEE']).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});
