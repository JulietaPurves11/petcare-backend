"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const appointment_controller_1 = require("../controllers/appointment.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
// Todas las rutas de turnos requieren token JWT
router.use(auth_middleware_1.authenticateToken);
// Consulta de horarios disponibles (Cliente y Admin)
router.get('/available-slots', appointment_controller_1.AppointmentController.getAvailableSlots);
// Rutas de cliente
router.post('/staff', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), appointment_controller_1.AppointmentController.createForStaff);
router.post('/', appointment_controller_1.AppointmentController.create);
router.get('/my-appointments', appointment_controller_1.AppointmentController.getMyAppointments);
// Agenda completa para Admin/Vet; la cancelación de clientes se valida en el controlador y servicio.
router.get('/', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), appointment_controller_1.AppointmentController.getAll);
router.patch('/:id/status', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET, client_1.Role.CLIENT]), appointment_controller_1.AppointmentController.updateStatus);
exports.default = router;
