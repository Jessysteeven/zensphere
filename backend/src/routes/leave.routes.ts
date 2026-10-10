import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import { createLeaveSchema, updateLeaveStatusSchema } from '../schemas/leave.schema';
import { idParamSchema } from '../schemas/common.schema';
import * as leaves from '../controllers/leave.controller';

const router = Router();

router.use(authMiddleware);

router.post('/', validate(createLeaveSchema), leaves.create);
router.get('/my-requests', leaves.myRequests);
router.get('/pending', requireRole('ADMIN', 'HR'), leaves.pending);
router.patch(
  '/:id/status',
  requireRole('ADMIN', 'HR'),
  validate(idParamSchema, 'params'),
  validate(updateLeaveStatusSchema),
  leaves.updateStatus,
);

export default router;
