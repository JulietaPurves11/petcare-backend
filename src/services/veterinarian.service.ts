import { Role } from '@prisma/client';
import { prisma } from '../config/db';
import { hashPassword } from '../utils/auth';

const veterinarianSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class VeterinarianNotFoundError extends Error {
  constructor() {
    super('No se encontró el veterinario.');
    this.name = 'VeterinarianNotFoundError';
  }
}

export class VeterinarianEmailConflictError extends Error {
  constructor() {
    super('El correo electrónico ya está registrado.');
    this.name = 'VeterinarianEmailConflictError';
  }
}

export class VeterinarianAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VeterinarianAccessError';
  }
}

export interface CreateVeterinarianData {
  fullName: string;
  email: string;
  password: string;
}

export class VeterinarianService {
  static async list() {
    return prisma.user.findMany({
      where: { role: Role.VET },
      select: veterinarianSelect,
      orderBy: [{ fullName: 'asc' }, { email: 'asc' }],
    });
  }

  static async create(data: CreateVeterinarianData) {
    const existing = await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });
    if (existing) throw new VeterinarianEmailConflictError();

    const password = await hashPassword(data.password);
    return prisma.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        password,
        role: Role.VET,
        isActive: true,
      },
      select: veterinarianSelect,
    });
  }

  static async setAccess(veterinarianId: string, isActive: boolean, requesterId: string) {
    if (!isActive && veterinarianId === requesterId) {
      throw new VeterinarianAccessError('No puedes deshabilitar tu propio acceso.');
    }

    const result = await prisma.user.updateMany({
      where: { id: veterinarianId, role: Role.VET },
      data: { isActive },
    });
    if (result.count === 0) throw new VeterinarianNotFoundError();

    return prisma.user.findUniqueOrThrow({
      where: { id: veterinarianId },
      select: veterinarianSelect,
    });
  }

  static async changePassword(veterinarianId: string, password: string) {
    const hashedPassword = await hashPassword(password);
    const result = await prisma.user.updateMany({
      where: { id: veterinarianId, role: Role.VET },
      data: { password: hashedPassword },
    });
    if (result.count === 0) throw new VeterinarianNotFoundError();
  }
}
