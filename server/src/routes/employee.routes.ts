import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import { validate } from '../middleware/validate';
import { employeeListQuerySchema } from '../schemas/employee.schema';
import { idParamSchema } from '../schemas/common.schema';
import * as employees from '../controllers/employee.controller';

const router = Router();

router.use(authMiddleware, requireRole('ADMIN', 'HR'));

router.get('/', validate(employeeListQuerySchema, 'query'), employees.list);
router.get('/:id', validate(idParamSchema, 'params'), employees.getById);

export default router;
