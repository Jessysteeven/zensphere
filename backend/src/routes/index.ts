import { Router } from 'express';
import authRoutes from './auth.routes';
import attendanceRoutes from './attendance.routes';
import leaveRoutes from './leave.routes';
import holidayRoutes from './holiday.routes';
import ticketRoutes from './ticket.routes';
import employeeRoutes from './employee.routes';
import profileRoutes from './profile.routes';
import chatRoutes from './chat.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/leaves', leaveRoutes);
router.use('/holidays', holidayRoutes);
router.use('/tickets', ticketRoutes);
router.use('/employees', employeeRoutes);
router.use('/profile', profileRoutes);
router.use('/chat', chatRoutes);

export default router;
