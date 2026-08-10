import type { Response } from 'express';

export type OkData<T> = T;

/** Standard success envelope: { success: true, data }. */
export function ok<T>(res: Response, data: OkData<T>, status = 200) {
  return res.status(status).json({ success: true, data });
}
