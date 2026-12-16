"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentController = void 0;
const appointment_service_1 = require("../services/appointment.service");
const client_1 = require("@prisma/client");
class AppointmentController {
    // Crear turno
    static async create(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const { petId, serviceId, dateTime, notes } = req.body;
            if (typeof petId !== 'string' ||
                !petId ||
                typeof serviceId !== 'string' ||
                !serviceId ||
                typeof dateTime !== 'string' ||
                !dateTime) {
                return res.status(400).json({ error: 'La mascota, el servicio y la fecha son obligatorios.' });
            }
            const newAppointment = await appointment_service_1.AppointmentService.createAppointment(userId, { petId, serviceId, dateTime, notes });
            return res.status(201).json(newAppointment);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Crear un turno desde el panel staff, asociado al dueño de la mascota
    static async createForStaff(req, res) {
        try {
            if (!req.user)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const { petId, serviceId, dateTime, notes } = req.body;
            if (typeof petId !== 'string' ||
                !petId ||
                typeof serviceId !== 'string' ||
                !serviceId ||
                typeof dateTime !== 'string' ||
                !dateTime) {
                return res.status(400).json({ error: 'La mascota, el servicio y la fecha son obligatorios.' });
            }
            const newAppointment = await appointment_service_1.AppointmentService.createAppointmentForStaff({
                petId,
                serviceId,
                dateTime,
                notes,
            });
            return res.status(201).json(newAppointment);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Listar mis turnos (Cliente)
    static async getMyAppointments(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const appointments = await appointment_service_1.AppointmentService.getAppointmentsByUser(userId);
            return res.status(200).json(appointments);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Listar todos los turnos (Admin/Vet)
    static async getAll(_req, res) {
        try {
            const appointments = await appointment_service_1.AppointmentService.getAllAppointments();
            return res.status(200).json(appointments);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Cambiar estado del turno
    static async updateStatus(req, res) {
        try {
            const id = req.params.id;
            const { status } = req.body;
            const requester = req.user;
            if (!status || !Object.values(client_1.AppointmentStatus).includes(status)) {
                return res.status(400).json({ error: 'El estado enviado no es válido.' });
            }
            if (!requester) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            if (requester.role === client_1.Role.CLIENT && status !== client_1.AppointmentStatus.CANCELLED) {
                return res.status(403).json({ error: 'Los clientes solo pueden cancelar sus turnos.' });
            }
            const updatedAppointment = await appointment_service_1.AppointmentService.updateAppointmentStatus(id, status, requester);
            return res.status(200).json(updatedAppointment);
        }
        catch (error) {
            if (error instanceof appointment_service_1.AppointmentAuthorizationError) {
                return res.status(403).json({ error: error.message });
            }
            return res.status(400).json({ error: error.message });
        }
    }
    // Consultar horarios disponibles
    static async getAvailableSlots(req, res) {
        try {
            const date = req.query.date;
            const serviceId = req.query.serviceId;
            if (!date || !serviceId) {
                return res.status(400).json({ error: 'La fecha (date) y el serviceId son parámetros requeridos.' });
            }
            const slots = await appointment_service_1.AppointmentService.getAvailableSlots(date, serviceId);
            return res.status(200).json(slots);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
}
exports.AppointmentController = AppointmentController;
