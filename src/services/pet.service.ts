import { prisma } from '../config/db';
import { Role } from '@prisma/client';
import { randomBytes } from 'crypto';
import { hashPassword } from '../utils/auth';

export interface PetCreateData {
  name: string;
  species: string;
  breed?: string | null;
  birthDate?: string | null;
  weight?: number | null;
  photoUrl?: string | null;
}

export interface CreateStaffPatientData {
  ownerId?: string;
  newOwner?: {
    fullName: string;
    email: string;
    phone?: string | null;
  };
  pet: PetCreateData;
}

export interface PetUpdateData {
  name?: string;
  species?: string;
  breed?: string | null;
  birthDate?: string | null;
  weight?: number | null;
  photoUrl?: string | null;
}

export class PetAuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PetAuthorizationError';
  }
}

export class PetOwnerNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PetOwnerNotFoundError';
  }
}

export class PetEmailConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PetEmailConflictError';
  }
}

export class PetService {
  // 1. Crear mascota vinculada al dueño
  static async createPet(ownerId: string, data: PetCreateData) {
    return prisma.pet.create({
      data: {
        name: data.name,
        species: data.species,
        breed: data.breed,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        weight: data.weight,
        photoUrl: data.photoUrl,
        ownerId: ownerId,
      },
    });
  }

  // 2. Obtener todas las mascotas del usuario
  static async getPetsByOwner(ownerId: string) {
    return prisma.pet.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 3. Obtener todas las mascotas para el personal de la clínica
  static async getAllPets() {
    return prisma.pet.findMany({
      include: {
        owner: {
          select: {
            fullName: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async searchClientOwners(search: string) {
    return prisma.user.findMany({
      where: {
        role: Role.CLIENT,
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      },
      select: { id: true, fullName: true, email: true, phone: true },
      orderBy: { fullName: 'asc' },
      take: 10,
    });
  }

  static async createStaffPatient(data: CreateStaffPatientData) {
    if (Boolean(data.ownerId) === Boolean(data.newOwner)) {
      throw new Error('Selecciona un tutor existente o completa los datos de un nuevo tutor.');
    }

    const temporaryPassword = data.newOwner ? randomBytes(18).toString('hex') : null;
    const hashedPassword = temporaryPassword ? await hashPassword(temporaryPassword) : null;

    const result = await prisma.$transaction(async (transaction) => {
      const owner = data.ownerId
        ? await transaction.user.findFirst({
            where: { id: data.ownerId, role: Role.CLIENT },
            select: { id: true, fullName: true, email: true, phone: true },
          })
        : await (async () => {
            if (!data.newOwner || !hashedPassword) {
              throw new Error('Los datos del nuevo tutor son obligatorios.');
            }

            const existingUser = await transaction.user.findUnique({
              where: { email: data.newOwner.email },
              select: { id: true },
            });
            if (existingUser) {
              throw new PetEmailConflictError(
                'Ya existe una cuenta con ese correo. Busca al tutor y selecciónalo.'
              );
            }

            return transaction.user.create({
              data: {
                fullName: data.newOwner.fullName,
                email: data.newOwner.email,
                phone: data.newOwner.phone || null,
                password: hashedPassword,
                role: Role.CLIENT,
              },
              select: { id: true, fullName: true, email: true, phone: true },
            });
          })();

      if (!owner) {
        throw new PetOwnerNotFoundError('El tutor seleccionado no existe o no es un cliente.');
      }

      const pet = await transaction.pet.create({
        data: {
          name: data.pet.name,
          species: data.pet.species,
          breed: data.pet.breed,
          birthDate: data.pet.birthDate ? new Date(data.pet.birthDate) : null,
          weight: data.pet.weight,
          photoUrl: data.pet.photoUrl,
          ownerId: owner.id,
        },
        include: {
          owner: { select: { fullName: true, email: true, phone: true } },
        },
      });

      return { pet, owner };
    });

    return { ...result, temporaryPassword };
  }

  // 4. Obtener una mascota por ID (verificando que pertenezca al usuario)
  static async getPetById(petId: string, ownerId: string) {
    const pet = await prisma.pet.findFirst({
      where: {
        id: petId,
        ownerId: ownerId,
      },
      include: {
        medicalRecords: true, // Incluimos su historial si lo tuviera
      },
    });

    if (!pet) {
      throw new Error('Mascota no encontrada o no tienes permisos para verla.');
    }

    return pet;
  }

  // 5. Actualizar datos de una mascota
  static async updatePet(petId: string, ownerId: string, data: PetUpdateData) {
    const pet = await prisma.pet.findFirst({
      where: { id: petId, ownerId },
      select: { id: true },
    });
    if (!pet) {
      throw new PetAuthorizationError('Mascota no encontrada o no tienes permisos para editarla.');
    }

    return PetService.persistPetUpdate(petId, data);
  }

  static async updatePetForStaff(petId: string, data: PetUpdateData) {
    const pet = await prisma.pet.findUnique({
      where: { id: petId },
      select: { id: true },
    });

    if (!pet) {
      throw new Error('Mascota no encontrada.');
    }

    return PetService.persistPetUpdate(petId, data);
  }

  private static async persistPetUpdate(petId: string, data: PetUpdateData) {
    return prisma.pet.update({
      where: { id: petId },
      data: {
        ...data,
        birthDate:
          data.birthDate === undefined
            ? undefined
            : data.birthDate === null
              ? null
              : new Date(data.birthDate),
      },
    });
  }

  // 6. Eliminar mascota
  static async deletePet(petId: string, ownerId: string) {
    await PetService.getPetById(petId, ownerId);

    return prisma.pet.delete({
      where: { id: petId },
    });
  }
}