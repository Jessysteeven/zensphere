import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError';

/** 404 handler for unknown routes. */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

/** Centralized error handler — produces structured JSON error responses. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: 'API_ERROR', message: err.message, details: err.details },
    });
  }

  // Body-parser and other http-errors carry a numeric `status`/`statusCode`.
  if (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { status?: unknown }).status === 'number' &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status < 500
  ) {
    const status = (err as { status: number }).status;
    const message =
      typeof (err as { message?: unknown }).message === 'string'
        ? ((err as { message: string }).message as string)
        : 'The request could not be processed.';
    return res.status(status).json({
      success: false,
      error: { code: 'BAD_REQUEST', message },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : '';
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE',
          message: `A record with the same value already exists${target ? ` (${target})` : ''}.`,
        },
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'The requested record could not be found.' },
      });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_REFERENCE', message: 'The request references a record that does not exist.' },
      });
    }
    return res.status(500).json({
      success: false,
      error: { code: 'DATABASE_ERROR', message: err.message },
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong on our end.' },
  });
}
