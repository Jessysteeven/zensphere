import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { faceEnrollSchema, avatarSchema } from '../schemas/profile.schema';
import * as profile from '../controllers/profile.controller';

const router = Router();

router.use(authMiddleware);

router.get('/me', profile.me);
router.post('/enroll-face', validate(faceEnrollSchema), profile.enrollFace);
router.patch('/avatar', validate(avatarSchema), profile.updateAvatar);

export default router;
