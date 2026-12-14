"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VeterinarianController = void 0;
const client_1 = require("@prisma/client");
const veterinarian_service_1 = require("../services/veterinarian.service");
class VeterinarianValidationError extends Error {
}
const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const validatePassword = (value) => {
    if (typeof value !== 'string' ||
        value.length < 8 ||
        Buffer.byteLength(value, 'utf8') > 72) {
        throw new VeterinarianValidationError('La contraseña debe tener al menos 8 caracteres y no superar 72 bytes.');
    }
    return value;
};
const parseCreateData = (body) => {
    if (!isRecord(body))
        throw new VeterinarianValidationError('Los datos del veterinario no son válidos.');
    const unexpectedField = Object.keys(body).find((field) => !['fullName', 'email', 'password'].includes(field));
    if (unexpectedField)
        throw new VeterinarianValidationError(`El campo ${unexpectedField} no es válido.`);
    if (typeof body.fullName !== 'string' || !body.fullName.trim()) {
        throw new VeterinarianValidationError('El nombre completo es obligatorio.');
    }
    if (typeof body.email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
        throw new VeterinarianValidationError('Ingresa un correo electrónico válido.');
    }
    return {
        fullName: body.fullName.trim(),
        email: body.email.trim().toLowerCase(),
        password: validatePassword(body.password),
    };
};
const parseAccessData = (body) => {
    if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isActive !== 'boolean') {
        throw new VeterinarianValidationError('Envía únicamente el estado isActive como booleano.');
    }
    return body.isActive;
};
const parsePasswordData = (body) => {
    if (!isRecord(body) || Object.keys(body).length !== 1) {
        throw new VeterinarianValidationError('Envía únicamente el campo password.');
    }
    return validatePassword(body.password);
};
const handleError = (res, error) => {
    if (error instanceof veterinarian_service_1.VeterinarianAccessError) {
        return res.status(403).json({ error: error.message });
    }
    if (error instanceof veterinarian_service_1.VeterinarianNotFoundError) {
        return res.status(404).json({ error: error.message });
    }
    if (error instanceof veterinarian_service_1.VeterinarianEmailConflictError ||
        (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) {
        return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
    }
    if (error instanceof VeterinarianValidationError) {
        return res.status(400).json({ error: error.message });
    }
    console.error('Error en la gestión de veterinarios:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación.' });
};
class VeterinarianController {
    static async list(_req, res) {
        try {
            const veterinarians = await veterinarian_service_1.VeterinarianService.list();
            return res.status(200).json(veterinarians);
        }
        catch (error) {
            return handleError(res, error);
        }
    }
    static async create(req, res) {
        try {
            const veterinarian = await veterinarian_service_1.VeterinarianService.create(parseCreateData(req.body));
            return res.status(201).json(veterinarian);
        }
        catch (error) {
            return handleError(res, error);
        }
    }
    static async setAccess(req, res) {
        try {
            const requesterId = req.user?.id;
            if (!requesterId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const veterinarian = await veterinarian_service_1.VeterinarianService.setAccess(req.params.id, parseAccessData(req.body), requesterId);
            return res.status(200).json(veterinarian);
        }
        catch (error) {
            return handleError(res, error);
        }
    }
    static async changePassword(req, res) {
        try {
            await veterinarian_service_1.VeterinarianService.changePassword(req.params.id, parsePasswordData(req.body));
            return res.status(200).json({ message: 'Contraseña actualizada correctamente.' });
        }
        catch (error) {
            return handleError(res, error);
        }
    }
}
exports.VeterinarianController = VeterinarianController;
