import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createConversationSchema, createMessageSchema } from '../schemas/chat.schema';
import { idParamSchema } from '../schemas/common.schema';
import * as chat from '../controllers/chat.controller';

const router = Router();

router.use(authMiddleware);

router.get('/conversations', chat.list);
router.post('/conversations', validate(createConversationSchema), chat.create);
router.get('/conversations/:id/messages', validate(idParamSchema, 'params'), chat.listMessages);
router.post('/conversations/:id/messages', validate(idParamSchema, 'params'), validate(createMessageSchema), chat.createMessage);
router.post('/conversations/:id/read', validate(idParamSchema, 'params'), chat.markRead);

export default router;