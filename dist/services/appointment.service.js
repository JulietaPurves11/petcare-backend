"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentService = exports.AppointmentAuthorizationError = void 0;
const db_1 = require("../config/db");
const client_1 = require("@prisma/client");
const email_service_1 = require("./email.service");
const clinic_time_1 = require("../utils/clinic-time");
class AppointmentAuthorizationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'AppointmentAuthorizationError';
    }
}
exports.AppointmentAuthorizationError = AppointmentAuthorizationError;
class AppointmentService {
    // 1. Crear un nuevo turno con validación de horario
    static async createAppointment(userId, data) {
        const pet = await db_1.prisma.pet.findFirst({
            where: { id: data.petId, ownerId: userId },
            select: { id: true, name: true, ownerId: true },
        });
        if (!pet) {
            throw new Error('La mascota seleccionada no existe o no te pertenece.');
        }
        return AppointmentService.createAppointmentForPet(userId, pet, data);
    }
    static async createAppointmentForStaff(data) {
        const pet = await db_1.prisma.pet.findUnique({
            where: { id: data.petId },
            select: { id: true, name: true, ownerId: true },
        });
        if (!pet) {
            throw new Error('La mascota seleccionada no existe.');
        }
        return AppointmentService.createAppointmentForPet(pet.ownerId, pet, data);
    }
    static async createAppointmentForPet(ownerId, pet, data) {
        // Validar que el servicio exista
        const service = await db_1.prisma.service.findUnique({
            where: { id: data.serviceId },
        });
        if (!service) {
            throw new Error('El servicio seleccionado no existe.');
        }
        const requestedDate = (0, clinic_time_1.parseAppointmentDateTime)(data.dateTime);
        if (requestedDate.getTime() <= Date.now()) {
            throw new Error('No se puede reservar un turno en el pasado.');
        }
        const requestedParts = (0, clinic_time_1.getClinicDateTimeParts)(requestedDate);
        const clinicDate = `${requestedParts.year}-${String(requestedParts.month).padStart(2, '0')}-${String(requestedParts.day).padStart(2, '0')}`;
        const requestedSeconds = requestedParts.hour * 3600 + requestedParts.minute * 60 + requestedParts.second;
        const appointmentEnd = new Date(requestedDate.getTime() + service.durationMinutes * 60 * 1000);
        const endParts = (0, clinic_time_1.getClinicDateTimeParts)(appointmentEnd);
        const endDate = `${endParts.year}-${String(endParts.month).padStart(2, '0')}-${String(endParts.day).padStart(2, '0')}`;
        const endSeconds = endParts.hour * 3600 + endParts.minute * 60 + endParts.second;
        if (requestedSeconds < 9 * 3600 ||
            endDate !== clinicDate ||
            endSeconds > 18 * 3600) {
            throw new Error('El turno debe estar dentro del horario de atención (09:00 a 18:00).');
        }
        const { dayStart, dayEnd } = (0, clinic_time_1.getClinicDayBounds)(clinicDate);
        const existingAppointments = await db_1.prisma.appointment.findMany({
            where: {
                dateTime: { gte: dayStart, lt: dayEnd },
                status: {
                    in: [client_1.AppointmentStatus.PENDING, client_1.AppointmentStatus.CONFIRMED],
                },
            },
            include: {
                service: { select: { durationMinutes: true } },
            },
        });
        const requestedStart = requestedDate.getTime();
        const requestedEnd = requestedStart + service.durationMinutes * 60 * 1000;
        const overlaps = existingAppointments.some((appointment) => {
            const existingStart = new Date(appointment.dateTime).getTime();
            const existingEnd = existingStart + appointment.service.durationMinutes * 60 * 1000;
            return requestedStart < existingEnd && requestedEnd > existingStart;
        });
        if (overlaps) {
            throw new Error('El horario seleccionado ya se encuentra ocupado. Por favor elige otro horario.');
        }
        // Guardar el turno en la DB
        const newAppointment = await db_1.prisma.appointment.create({
            data: {
                dateTime: requestedDate,
                notes: data.notes,
                userId: ownerId,
                petId: pet.id,
                serviceId: data.serviceId,
                status: client_1.AppointmentStatus.PENDING,
            },
            include: {
                pet: { select: { name: true, species: true } },
                service: { select: { name: true, price: true, durationMinutes: true } },
            },
        });
        // Enviar notificación por correo al cliente ANTES del return
        const user = await db_1.prisma.user.findUnique({ where: { id: ownerId } });
        if (user) {
            email_service_1.EmailService.sendAppointmentConfirmation(user.email, user.fullName, pet.name, service.name, requestedDate);
        }
        return newAppointment;
    }
    // 2. Listar turnos de un cliente específico
    static async getAppointmentsByUser(userId) {
        return db_1.prisma.appointment.findMany({
            where: { userId },
            include: {
                pet: { select: { name: true, species: true } },
                service: { select: { name: true, price: true, durationMinutes: true } },
            },
            orderBy: { dateTime: 'asc' },
        });
    }
    // 3. Listar agenda completa (Solo para vista Admin / Vet)
    static async getAllAppointments() {
        return db_1.prisma.appointment.findMany({
            include: {
                user: { select: { fullName: true, email: true, phone: true } },
                pet: {
                    select: {
                        name: true,
                        species: true,
                        breed: true,
                        birthDate: true,
                        weight: true,
                        photoUrl: true,
                    },
                },
                service: { select: { name: true, price: true, durationMinutes: true } },
            },
            orderBy: { dateTime: 'asc' },
        });
    }
    // 4. Cambiar estado de un turno
    static async updateAppointmentStatus(appointmentId, status, requester) {
        const appointment = await db_1.prisma.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                pet: { select: { ownerId: true } },
            },
        });
        if (!appointment) {
            throw new Error('El turno solicitado no existe.');
        }
        if (requester.role === client_1.Role.CLIENT) {
            if (status !== client_1.AppointmentStatus.CANCELLED) {
                throw new AppointmentAuthorizationError('Los clientes solo pueden cancelar sus turnos.');
            }
            if (appointment.pet.ownerId !== requester.id) {
                throw new AppointmentAuthorizationError('No tienes permiso para modificar este turno.');
            }
        }
        const updatedAppointment = await db_1.prisma.appointment.update({
            where: { id: appointmentId },
            data: { status },
            include: {
                user: true,
                pet: true,
            },
        });
        if (updatedAppointment.user) {
            email_service_1.EmailService.sendAppointmentStatusUpdate(updatedAppointment.user.email, updatedAppointment.user.fullName, updatedAppointment.pet.name, status);
        }
        return updatedAppointment;
    }
    // 5. Consultar horarios disponibles para una fecha y servicio
    static async getAvailableSlots(dateStr, serviceId) {
        // 1. Obtener la duración del servicio
        const service = await db_1.prisma.service.findUnique({
            where: { id: serviceId },
        });
        if (!service) {
            throw new Error('Servicio no encontrado.');
        }
        const durationMs = service.durationMinutes * 60 * 1000;
        const now = new Date();
        const todayParts = (0, clinic_time_1.getClinicDateTimeParts)(now);
        const today = `${todayParts.year}-${String(todayParts.month).padStart(2, '0')}-${String(todayParts.day).padStart(2, '0')}`;
        const isToday = dateStr === today;
        const { dayStart, dayEnd } = (0, clinic_time_1.getClinicDayBounds)(dateStr);
        const lastStartMinute = 18 * 60;
        const existingAppointments = await db_1.prisma.appointment.findMany({
            where: {
                dateTime: { gte: dayStart, lt: dayEnd },
                status: { in: [client_1.AppointmentStatus.PENDING, client_1.AppointmentStatus.CONFIRMED] },
            },
            include: {
                service: { select: { durationMinutes: true } },
            },
        });
        const availableSlots = [];
        for (let startMinute = 9 * 60; startMinute + service.durationMinutes <= lastStartMinute; startMinute += service.durationMinutes) {
            const currentSlot = (0, clinic_time_1.clinicDateTimeToDate)(dateStr, Math.floor(startMinute / 60), startMinute % 60);
            const slotEndTime = new Date(currentSlot.getTime() + durationMs);
            const isOccupied = existingAppointments.some((app) => {
                const appStart = new Date(app.dateTime).getTime();
                const appEnd = appStart + app.service.durationMinutes * 60 * 1000;
                const slotStart = currentSlot.getTime();
                const slotEnd = slotEndTime.getTime();
                return slotStart < appEnd && slotEnd > appStart;
            });
            if (!isOccupied && (!isToday || currentSlot.getTime() > now.getTime())) {
                availableSlots.push((0, clinic_time_1.formatClinicDateTime)(currentSlot));
            }
        }
        return {
            date: dateStr,
            service: service.name,
            durationMinutes: service.durationMinutes,
            availableSlots,
        };
    }
}
exports.AppointmentService = AppointmentService;
