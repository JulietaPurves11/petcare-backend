"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VeterinarianService = exports.VeterinarianAccessError = exports.VeterinarianEmailConflictError = exports.VeterinarianNotFoundError = void 0;
const client_1 = require("@prisma/client");
const db_1 = require("../config/db");
const auth_1 = require("../utils/auth");
const veterinarianSelect = {
    id: true,
    email: true,
    fullName: true,
    phone: true,
    role: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
};
class VeterinarianNotFoundError extends Error {
    constructor() {
        super('No se encontró el veterinario.');
        this.name = 'VeterinarianNotFoundError';
    }
}
exports.VeterinarianNotFoundError = VeterinarianNotFoundError;
class VeterinarianEmailConflictError extends Error {
    constructor() {
        super('El correo electrónico ya está registrado.');
        this.name = 'VeterinarianEmailConflictError';
    }
}
exports.VeterinarianEmailConflictError = VeterinarianEmailConflictError;
class VeterinarianAccessError extends Error {
    constructor(message) {
        super(message);
        this.name = 'VeterinarianAccessError';
    }
}
exports.VeterinarianAccessError = VeterinarianAccessError;
class VeterinarianService {
    static async list() {
        return db_1.prisma.user.findMany({
            where: { role: client_1.Role.VET },
            select: veterinarianSelect,
            orderBy: [{ fullName: 'asc' }, { email: 'asc' }],
        });
    }
    static async create(data) {
        const existing = await db_1.prisma.user.findUnique({
            where: { email: data.email },
            select: { id: true },
        });
        if (existing)
            throw new VeterinarianEmailConflictError();
        const password = await (0, auth_1.hashPassword)(data.password);
        return db_1.prisma.user.create({
            data: {
                fullName: data.fullName,
                email: data.email,
                password,
                role: client_1.Role.VET,
                isActive: true,
            },
            select: veterinarianSelect,
        });
    }
    static async setAccess(veterinarianId, isActive, requesterId) {
        if (!isActive && veterinarianId === requesterId) {
            throw new VeterinarianAccessError('No puedes deshabilitar tu propio acceso.');
        }
        const result = await db_1.prisma.user.updateMany({
            where: { id: veterinarianId, role: client_1.Role.VET },
            data: { isActive },
        });
        if (result.count === 0)
            throw new VeterinarianNotFoundError();
        return db_1.prisma.user.findUniqueOrThrow({
            where: { id: veterinarianId },
            select: veterinarianSelect,
        });
    }
    static async changePassword(veterinarianId, password) {
        const hashedPassword = await (0, auth_1.hashPassword)(password);
        const result = await db_1.prisma.user.updateMany({
            where: { id: veterinarianId, role: client_1.Role.VET },
            data: { password: hashedPassword },
        });
        if (result.count === 0)
            throw new VeterinarianNotFoundError();
    }
}
exports.VeterinarianService = VeterinarianService;
