import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import { createHolidaySchema, holidayQuerySchema } from '../schemas/holiday.schema';
import * as holidays from '../controllers/holiday.controller';

const router = Router();

router.get('/', validate(holidayQuerySchema, 'query'), holidays.list);
router.post('/', authMiddleware, requireRole('ADMIN'), validate(createHolidaySchema), holidays.create);

export default router;
