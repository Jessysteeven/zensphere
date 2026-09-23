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

/**
 * Lighter limiter for the public contactless demo-login endpoint so it
 * cannot be spammed without consuming the regular login budget.
 */
export const demoLoginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many demo logins. Please try again in a few minutes.',
    },
  },
});