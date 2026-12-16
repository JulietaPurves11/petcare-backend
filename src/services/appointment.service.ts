import { prisma } from '../config/db';
import { AppointmentStatus, Role } from '@prisma/client';
import { EmailService } from './email.service';
import {
  clinicDateTimeToDate,
  formatClinicDateTime,
  getClinicDateTimeParts,
  getClinicDayBounds,
  parseAppointmentDateTime,
} from '../utils/clinic-time';

export class AppointmentAuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppointmentAuthorizationError';
  }
}

export class AppointmentService {
  // 1. Crear un nuevo turno con validación de horario
  static async createAppointment(userId: string, data: { petId: string; serviceId: string; dateTime: string; notes?: string }) {
    const pet = await prisma.pet.findFirst({
      where: { id: data.petId, ownerId: userId },
      select: { id: true, name: true, ownerId: true },
    });

    if (!pet) {
      throw new Error('La mascota seleccionada no existe o no te pertenece.');
    }

    return AppointmentService.createAppointmentForPet(userId, pet, data);
  }

  static async createAppointmentForStaff(data: { petId: string; serviceId: string; dateTime: string; notes?: string }) {
    const pet = await prisma.pet.findUnique({
      where: { id: data.petId },
      select: { id: true, name: true, ownerId: true },
    });

    if (!pet) {
      throw new Error('La mascota seleccionada no existe.');
    }

    return AppointmentService.createAppointmentForPet(pet.ownerId, pet, data);
  }

  private static async createAppointmentForPet(
    ownerId: string,
    pet: { id: string; name: string; ownerId: string },
    data: { petId: string; serviceId: string; dateTime: string; notes?: string }
  ) {
    // Validar que el servicio exista
    const service = await prisma.service.findUnique({
      where: { id: data.serviceId },
    });

    if (!service) {
      throw new Error('El servicio seleccionado no existe.');
    }

    const requestedDate = parseAppointmentDateTime(data.dateTime);
    if (requestedDate.getTime() <= Date.now()) {
      throw new Error('No se puede reservar un turno en el pasado.');
    }

    const requestedParts = getClinicDateTimeParts(requestedDate);
    const clinicDate = `${requestedParts.year}-${String(requestedParts.month).padStart(
      2,
      '0'
    )}-${String(requestedParts.day).padStart(2, '0')}`;
    const requestedSeconds =
      requestedParts.hour * 3600 + requestedParts.minute * 60 + requestedParts.second;
    const appointmentEnd = new Date(
      requestedDate.getTime() + service.durationMinutes * 60 * 1000
    );
    const endParts = getClinicDateTimeParts(appointmentEnd);
    const endDate = `${endParts.year}-${String(endParts.month).padStart(
      2,
      '0'
    )}-${String(endParts.day).padStart(2, '0')}`;
    const endSeconds = endParts.hour * 3600 + endParts.minute * 60 + endParts.second;
    if (
      requestedSeconds < 9 * 3600 ||
      endDate !== clinicDate ||
      endSeconds > 18 * 3600
    ) {
      throw new Error('El turno debe estar dentro del horario de atención (09:00 a 18:00).');
    }

    const { dayStart, dayEnd } = getClinicDayBounds(clinicDate);

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        dateTime: { gte: dayStart, lt: dayEnd },
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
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
      const existingEnd =
        existingStart + appointment.service.durationMinutes * 60 * 1000;
      return requestedStart < existingEnd && requestedEnd > existingStart;
    });

    if (overlaps) {
      throw new Error('El horario seleccionado ya se encuentra ocupado. Por favor elige otro horario.');
    }

    // Guardar el turno en la DB
    const newAppointment = await prisma.appointment.create({
      data: {
        dateTime: requestedDate,
        notes: data.notes,
        userId: ownerId,
        petId: pet.id,
        serviceId: data.serviceId,
        status: AppointmentStatus.PENDING,
      },
      include: {
        pet: { select: { name: true, species: true } },
        service: { select: { name: true, price: true, durationMinutes: true } },
      },
    });

    // Enviar notificación por correo al cliente ANTES del return
    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    if (user) {
      EmailService.sendAppointmentConfirmation(
        user.email,
        user.fullName,
        pet.name,
        service.name,
        requestedDate
      );
    }

    return newAppointment;
  }

  // 2. Listar turnos de un cliente específico
  static async getAppointmentsByUser(userId: string) {
    return prisma.appointment.findMany({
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
    return prisma.appointment.findMany({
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
  static async updateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus,
    requester: { id: string; role: Role }
  ) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        pet: { select: { ownerId: true } },
      },
    });

    if (!appointment) {
      throw new Error('El turno solicitado no existe.');
    }

    if (requester.role === Role.CLIENT) {
      if (status !== AppointmentStatus.CANCELLED) {
        throw new AppointmentAuthorizationError('Los clientes solo pueden cancelar sus turnos.');
      }

      if (appointment.pet.ownerId !== requester.id) {
        throw new AppointmentAuthorizationError('No tienes permiso para modificar este turno.');
      }
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status },
      include: {
        user: true,
        pet: true,
      },
    });

    if (updatedAppointment.user) {
      EmailService.sendAppointmentStatusUpdate(
        updatedAppointment.user.email,
        updatedAppointment.user.fullName,
        updatedAppointment.pet.name,
        status
      );
    }

    return updatedAppointment;
  }

  // 5. Consultar horarios disponibles para una fecha y servicio
  static async getAvailableSlots(dateStr: string, serviceId: string) {
    // 1. Obtener la duración del servicio
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      throw new Error('Servicio no encontrado.');
    }

    const durationMs = service.durationMinutes * 60 * 1000;

    const now = new Date();
    const todayParts = getClinicDateTimeParts(now);
    const today = `${todayParts.year}-${String(todayParts.month).padStart(
      2,
      '0'
    )}-${String(todayParts.day).padStart(2, '0')}`;
    const isToday = dateStr === today;
    const { dayStart, dayEnd } = getClinicDayBounds(dateStr);
    const lastStartMinute = 18 * 60;

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        dateTime: { gte: dayStart, lt: dayEnd },
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
      include: {
        service: { select: { durationMinutes: true } },
      },
    });

    const availableSlots: string[] = [];
    for (
      let startMinute = 9 * 60;
      startMinute + service.durationMinutes <= lastStartMinute;
      startMinute += service.durationMinutes
    ) {
      const currentSlot = clinicDateTimeToDate(
        dateStr,
        Math.floor(startMinute / 60),
        startMinute % 60
      );
      const slotEndTime = new Date(currentSlot.getTime() + durationMs);

      const isOccupied = existingAppointments.some((app) => {
        const appStart = new Date(app.dateTime).getTime();
        const appEnd = appStart + app.service.durationMinutes * 60 * 1000;
        const slotStart = currentSlot.getTime();
        const slotEnd = slotEndTime.getTime();

        return slotStart < appEnd && slotEnd > appStart;
      });

      if (!isOccupied && (!isToday || currentSlot.getTime() > now.getTime())) {
        availableSlots.push(formatClinicDateTime(currentSlot));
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