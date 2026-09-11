import rateLimit from 'express-rate-limit';

/**
 * Login brute-force protection. In a multi-instance deployment this should be
 * backed by a shared store (Redis); the in-memory MemoryStore is correct for
 * the single-instance deployment this app targets.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts. Please try again in a few minutes.',
    },
  },
});