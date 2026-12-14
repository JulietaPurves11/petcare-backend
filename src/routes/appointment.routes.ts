import { Router } from 'express';
import { AppointmentController } from '../controllers/appointment.controller';
import { authenticateToken } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { Role } from '@prisma/client';

const router = Router();

// Todas las rutas de turnos requieren token JWT
router.use(authenticateToken);

// Consulta de horarios disponibles (Cliente y Admin)
router.get('/available-slots', AppointmentController.getAvailableSlots);

// Rutas de cliente
router.post('/staff', requireRole([Role.ADMIN, Role.VET]), AppointmentController.createForStaff);
router.post('/', AppointmentController.create);
router.get('/my-appointments', AppointmentController.getMyAppointments);

// Agenda completa para Admin/Vet; la cancelación de clientes se valida en el controlador y servicio.
router.get('/', requireRole([Role.ADMIN, Role.VET]), AppointmentController.getAll);
router.patch(
  '/:id/status',
  requireRole([Role.ADMIN, Role.VET, Role.CLIENT]),
  AppointmentController.updateStatus
);

export default router;