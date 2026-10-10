import { z } from 'zod';

export const createConversationSchema = z.object({
  memberEmails: z.array(z.string().email()).min(1).max(10),
});

export const createMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});