import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import { attendanceQuerySchema, myLogsQuerySchema, facialVerifySchema } from '../schemas/attendance.schema';
import * as attendance from '../controllers/attendance.controller';

const router = Router();

router.use(authMiddleware);

router.post('/facial-verify', validate(facialVerifySchema), attendance.facialVerify);
router.post('/check-in', attendance.checkIn);
router.put('/check-out', attendance.checkOut);
router.get('/today', attendance.today);
router.get('/my-logs', validate(myLogsQuerySchema, 'query'), attendance.myLogs);
router.get('/all', requireRole('ADMIN', 'HR'), validate(attendanceQuerySchema, 'query'), attendance.all);

export default router;
