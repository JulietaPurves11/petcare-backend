"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MedicalRecordService = exports.MedicalRecordNotFoundError = void 0;
const db_1 = require("../config/db");
class MedicalRecordNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'MedicalRecordNotFoundError';
    }
}
exports.MedicalRecordNotFoundError = MedicalRecordNotFoundError;
class MedicalRecordService {
    // 1. Registrar una consulta, vacuna o tratamiento
    static async createRecord(data) {
        // Verificar que la mascota exista
        const pet = await db_1.prisma.pet.findUnique({
            where: { id: data.petId },
        });
        if (!pet) {
            throw new Error('La mascota especificada no existe.');
        }
        return db_1.prisma.medicalRecord.create({
            data: {
                petId: data.petId,
                type: data.type,
                title: data.title,
                appliedDate: data.appliedDate ? new Date(data.appliedDate) : undefined,
                dueDate: data.dueDate ? new Date(data.dueDate) : null,
                notes: data.notes,
                veterinarian: data.veterinarian,
            },
            include: {
                pet: { select: { name: true, species: true } },
            },
        });
    }
    // 2. Obtener historial médico de una mascota
    static async getRecordsByPet(petId, userId, userRole) {
        // Si el usuario es un cliente, validamos que la mascota sea suya
        if (userRole === 'CLIENT') {
            const pet = await db_1.prisma.pet.findFirst({
                where: { id: petId, ownerId: userId },
            });
            if (!pet) {
                throw new Error('Mascota no encontrada o no tienes permisos para ver su historial.');
            }
        }
        return db_1.prisma.medicalRecord.findMany({
            where: { petId },
            orderBy: { appliedDate: 'desc' },
        });
    }
    static async updateRecord(recordId, data) {
        const record = await db_1.prisma.medicalRecord.findUnique({
            where: { id: recordId },
            select: { id: true },
        });
        if (!record) {
            throw new MedicalRecordNotFoundError('El registro médico no existe.');
        }
        return db_1.prisma.medicalRecord.update({
            where: { id: recordId },
            data: {
                ...data,
                appliedDate: data.appliedDate ? new Date(data.appliedDate) : undefined,
                dueDate: data.dueDate === undefined
                    ? undefined
                    : data.dueDate
                        ? new Date(data.dueDate)
                        : null,
            },
            include: {
                pet: { select: { name: true, species: true } },
            },
        });
    }
    // 3. Eliminar un registro médico (Solo Admin)
    static async deleteRecord(recordId) {
        const record = await db_1.prisma.medicalRecord.findUnique({
            where: { id: recordId },
        });
        if (!record) {
            throw new Error('El registro médico no existe.');
        }
        return db_1.prisma.medicalRecord.delete({
            where: { id: recordId },
        });
    }
}
exports.MedicalRecordService = MedicalRecordService;
