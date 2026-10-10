import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import {
  addCommentSchema,
  createTicketSchema,
  ticketQuerySchema,
  updateTicketStatusSchema,
} from '../schemas/ticket.schema';
import { idParamSchema } from '../schemas/common.schema';
import * as tickets from '../controllers/ticket.controller';

const router = Router();

router.use(authMiddleware);

router.post('/', validate(createTicketSchema), tickets.create);
router.get('/my-tickets', tickets.myTickets);
router.get('/all', requireRole('ADMIN', 'HR'), validate(ticketQuerySchema, 'query'), tickets.all);
router.patch(
  '/:id/status',
  requireRole('ADMIN', 'HR'),
  validate(idParamSchema, 'params'),
  validate(updateTicketStatusSchema),
  tickets.updateStatus,
);
router.post(
  '/:id/comments',
  validate(idParamSchema, 'params'),
  validate(addCommentSchema),
  tickets.addComment,
);

export default router;
