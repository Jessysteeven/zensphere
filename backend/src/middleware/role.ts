import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';

export type AllowedRole = 'ADMIN' | 'HR' | 'EMPLOYEE';

/** Restricts a route to the given roles based on `req.user.role`. */
export function requireRole(...roles: AllowedRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'You do not have permission to perform this action.'),
      );
    }
    next();
  };
}
