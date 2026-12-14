"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PetService = exports.PetEmailConflictError = exports.PetOwnerNotFoundError = exports.PetAuthorizationError = void 0;
const db_1 = require("../config/db");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const auth_1 = require("../utils/auth");
class PetAuthorizationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'PetAuthorizationError';
    }
}
exports.PetAuthorizationError = PetAuthorizationError;
class PetOwnerNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'PetOwnerNotFoundError';
    }
}
exports.PetOwnerNotFoundError = PetOwnerNotFoundError;
class PetEmailConflictError extends Error {
    constructor(message) {
        super(message);
        this.name = 'PetEmailConflictError';
    }
}
exports.PetEmailConflictError = PetEmailConflictError;
class PetService {
    // 1. Crear mascota vinculada al dueño
    static async createPet(ownerId, data) {
        return db_1.prisma.pet.create({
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
    static async getPetsByOwner(ownerId) {
        return db_1.prisma.pet.findMany({
            where: { ownerId },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 3. Obtener todas las mascotas para el personal de la clínica
    static async getAllPets() {
        return db_1.prisma.pet.findMany({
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
    static async searchClientOwners(search) {
        return db_1.prisma.user.findMany({
            where: {
                role: client_1.Role.CLIENT,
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
    static async createStaffPatient(data) {
        if (Boolean(data.ownerId) === Boolean(data.newOwner)) {
            throw new Error('Selecciona un tutor existente o completa los datos de un nuevo tutor.');
        }
        const temporaryPassword = data.newOwner ? (0, crypto_1.randomBytes)(18).toString('hex') : null;
        const hashedPassword = temporaryPassword ? await (0, auth_1.hashPassword)(temporaryPassword) : null;
        const result = await db_1.prisma.$transaction(async (transaction) => {
            const owner = data.ownerId
                ? await transaction.user.findFirst({
                    where: { id: data.ownerId, role: client_1.Role.CLIENT },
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
                        throw new PetEmailConflictError('Ya existe una cuenta con ese correo. Busca al tutor y selecciónalo.');
                    }
                    return transaction.user.create({
                        data: {
                            fullName: data.newOwner.fullName,
                            email: data.newOwner.email,
                            phone: data.newOwner.phone || null,
                            password: hashedPassword,
                            role: client_1.Role.CLIENT,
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
    static async getPetById(petId, ownerId) {
        const pet = await db_1.prisma.pet.findFirst({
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
    static async updatePet(petId, ownerId, data) {
        const pet = await db_1.prisma.pet.findFirst({
            where: { id: petId, ownerId },
            select: { id: true },
        });
        if (!pet) {
            throw new PetAuthorizationError('Mascota no encontrada o no tienes permisos para editarla.');
        }
        return PetService.persistPetUpdate(petId, data);
    }
    static async updatePetForStaff(petId, data) {
        const pet = await db_1.prisma.pet.findUnique({
            where: { id: petId },
            select: { id: true },
        });
        if (!pet) {
            throw new Error('Mascota no encontrada.');
        }
        return PetService.persistPetUpdate(petId, data);
    }
    static async persistPetUpdate(petId, data) {
        return db_1.prisma.pet.update({
            where: { id: petId },
            data: {
                ...data,
                birthDate: data.birthDate === undefined
                    ? undefined
                    : data.birthDate === null
                        ? null
                        : new Date(data.birthDate),
            },
        });
    }
    // 6. Eliminar mascota
    static async deletePet(petId, ownerId) {
        await PetService.getPetById(petId, ownerId);
        return db_1.prisma.pet.delete({
            where: { id: petId },
        });
    }
}
exports.PetService = PetService;
