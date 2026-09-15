import { z } from 'zod';

export const phonePattern = /^\+?[0-9\s()-]{7,15}$/;

export const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  firstName: z
    .string()
    .trim()
    .min(2, 'First name must be at least 2 characters.')
    .regex(/^[A-Za-z][A-Za-z' -]*$/, 'First name can only contain letters.'),
  lastName: z
    .string()
    .trim()
    .min(2, 'Last name must be at least 2 characters.')
    .regex(/^[A-Za-z][A-Za-z' -]*$/, 'Last name can only contain letters.'),
  department: z.string().trim().min(2, 'Department is required.').max(80),
  designation: z.string().trim().min(2, 'Designation is required.').max(80),
  joiningDate: z.string().date('Use YYYY-MM-DD.').optional(),
  phone: z
    .string()
    .trim()
    .regex(phonePattern, 'Enter a valid phone number (7–15 digits, optional +, spaces, dashes).')
    .optional()
    .nullable(),
  region: z.string().trim().min(2).max(120).default('Hyderabad - India'),
  role: z.enum(['ADMIN', 'HR', 'EMPLOYEE']).optional(),
  avatarImage: z
    .string()
    .max(2_000_000, 'Image size must be under 2 MB.')
    .refine(
      (v) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(v),
      'Upload a valid JPEG, PNG or WebP image.',
    )
    .optional()
    .nullable(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});
