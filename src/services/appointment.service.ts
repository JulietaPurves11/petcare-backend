import { prisma } from '../config/db';
import { AppointmentStatus, Role } from '@prisma/client';
import { EmailService } from './email.service';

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

    const requestedDate = new Date(data.dateTime);
    if (Number.isNaN(requestedDate.getTime())) {
      throw new Error('La fecha y hora del turno no son válidas.');
    }
    if (requestedDate.getTime() <= Date.now()) {
      throw new Error('No se puede reservar un turno en el pasado.');
    }

    const workdayStart = new Date(requestedDate);
    workdayStart.setHours(9, 0, 0, 0);
    const workdayEnd = new Date(requestedDate);
    workdayEnd.setHours(18, 0, 0, 0);
    const appointmentEnd = new Date(
      requestedDate.getTime() + service.durationMinutes * 60 * 1000
    );
    if (requestedDate < workdayStart || appointmentEnd > workdayEnd) {
      throw new Error('El turno debe estar dentro del horario de atención (09:00 a 18:00).');
    }

    const dayStart = new Date(requestedDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(requestedDate);
    dayEnd.setHours(23, 59, 59, 999);

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        dateTime: { gte: dayStart, lte: dayEnd },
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

    // 2. Definir rango de horario laboral para la fecha local dada (09:00 a 18:00)
    const [year, month, day] = dateStr.split('-').map(Number);
    const baseDate = new Date(year, month - 1, day);
    if (
      Number.isNaN(baseDate.getTime()) ||
      baseDate.getFullYear() !== year ||
      baseDate.getMonth() !== month - 1 ||
      baseDate.getDate() !== day
    ) {
      throw new Error('La fecha solicitada no es válida.');
    }

    const startTime = new Date(baseDate);
    startTime.setHours(9, 0, 0, 0);

    const endTime = new Date(baseDate);
    endTime.setHours(18, 0, 0, 0);
    const now = new Date();
    const isToday =
      baseDate.getFullYear() === now.getFullYear() &&
      baseDate.getMonth() === now.getMonth() &&
      baseDate.getDate() === now.getDate();

    // 3. Obtener turnos ya reservados para ese día
    const dayStart = new Date(baseDate);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(baseDate);
    dayEnd.setHours(23, 59, 59, 999);

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        dateTime: { gte: dayStart, lte: dayEnd },
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
      include: {
    service: { select: { durationMinutes: true } },
      },
    });

    // 4. Generar bloques de horarios y filtrar los ocupados
    const availableSlots: string[] = [];
    let currentSlot = startTime;

    while (currentSlot.getTime() + durationMs <= endTime.getTime()) {
      const slotEndTime = new Date(currentSlot.getTime() + durationMs);

      const isOccupied = existingAppointments.some((app) => {
        const appStart = new Date(app.dateTime).getTime();
        const appEnd = appStart + app.service.durationMinutes * 60 * 1000;
        const slotStart = currentSlot.getTime();
        const slotEnd = slotEndTime.getTime();

        return slotStart < appEnd && slotEnd > appStart;
      });

      if (!isOccupied && (!isToday || currentSlot.getTime() > now.getTime())) {
        const year = currentSlot.getFullYear();
        const month = String(currentSlot.getMonth() + 1).padStart(2, '0');
        const day = String(currentSlot.getDate()).padStart(2, '0');
        const hours = String(currentSlot.getHours()).padStart(2, '0');
        const minutes = String(currentSlot.getMinutes()).padStart(2, '0');
        const seconds = String(currentSlot.getSeconds()).padStart(2, '0');
        availableSlots.push(`${year}-${month}-${day}T${hours}:${minutes}:${seconds}`);
      }

      currentSlot = new Date(currentSlot.getTime() + durationMs);
    }

    return {
      date: dateStr,
      service: service.name,
      durationMinutes: service.durationMinutes,
      availableSlots,
    };
  }
}