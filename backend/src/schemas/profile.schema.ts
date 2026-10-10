import { z } from 'zod';

export const faceEnrollSchema = z.object({
  faceDescriptor: z
    .array(z.number())
    .length(128, 'A 128-dimensional face descriptor is required.'),
});

export const avatarSchema = z.object({
  avatarImage: z
    .string()
    .max(2_000_000, 'Image size must be under 2 MB.')
    .refine(
      (v) => v === null || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(v),
      'Upload a valid JPEG, PNG or WebP image.',
    )
    .nullable(),
});
