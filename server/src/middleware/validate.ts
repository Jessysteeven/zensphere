import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from '../utils/ApiError';

type RequestSource = 'body' | 'query' | 'params';

/**
 * Validates a request part against a Zod schema.
 * On success the parsed (coerced/trimmed/defaulted) value replaces the original.
 */
export function validate(schema: ZodTypeAny, source: RequestSource = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed.', details));
    }
    (req as unknown as Record<string, unknown>)[source] = result.data;
    next();
  };
}
