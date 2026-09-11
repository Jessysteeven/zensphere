import { z } from 'zod';

export const faceEnrollSchema = z.object({
  faceDescriptor: z
    .array(z.number())
    .length(128, 'A 128-dimensional face descriptor is required.'),
});
