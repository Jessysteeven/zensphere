import { Router } from 'express';
import { loginLimiter } from '../middleware/rateLimit';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import { registerSchema, loginSchema } from '../schemas/auth.schema';
import * as auth from '../controllers/auth.controller';

const router = Router();

router.post('/register', authMiddleware, requireRole('ADMIN', 'HR'), validate(registerSchema), auth.register);
router.post('/login', loginLimiter, validate(loginSchema), auth.login);
router.get('/me', authMiddleware, auth.me);

export default router;