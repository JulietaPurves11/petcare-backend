"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const auth_service_1 = require("../services/auth.service");
const passwordResetRequestMessage = 'Si el correo corresponde a una cuenta activa, recibirás un enlace para restablecer la contraseña.';
class InvalidProfileDataError extends Error {
}
const parsePhone = (value) => {
    if (value === null)
        return null;
    if (typeof value !== 'string') {
        throw new InvalidProfileDataError('El teléfono debe ser texto.');
    }
    const phone = value.trim();
    if (!phone)
        return null;
    const digitCount = phone.replace(/\D/g, '').length;
    if (phone.length > 25 ||
        !/^\+?[0-9\s().-]+$/.test(phone) ||
        digitCount < 7 ||
        digitCount > 15) {
        throw new InvalidProfileDataError('Ingresa un teléfono válido con entre 7 y 15 dígitos.');
    }
    return phone;
};
const validateNewPassword = (password) => typeof password === 'string' &&
    password.length >= 8 &&
    Buffer.byteLength(password, 'utf8') <= 72;
class AuthController {
    static async register(req, res) {
        try {
            const { email, password, fullName, phone } = req.body;
            if (!email || !password || !fullName) {
                return res.status(400).json({ error: 'Todos los campos requeridos deben completarse.' });
            }
            const result = await auth_service_1.AuthService.register({ email, password, fullName, phone });
            return res.status(201).json(result);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    static async login(req, res) {
        try {
            const { email, password } = req.body;
            if (!email || !password) {
                return res.status(400).json({ error: 'Email y contraseña son obligatorios.' });
            }
            const result = await auth_service_1.AuthService.login({ email, password });
            return res.status(200).json(result);
        }
        catch (error) {
            if (error instanceof auth_service_1.AccountDisabledError) {
                return res.status(403).json({ error: error.message, code: 'ACCOUNT_DISABLED' });
            }
            return res.status(400).json({ error: error.message });
        }
    }
    static async getProfile(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const profile = await auth_service_1.AuthService.getProfile(userId);
            return res.status(200).json(profile);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    static async updateProfile(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const body = req.body;
            if (!body ||
                typeof body !== 'object' ||
                Array.isArray(body) ||
                Object.keys(body).length !== 1 ||
                !Object.prototype.hasOwnProperty.call(body, 'phone')) {
                throw new InvalidProfileDataError('Envía únicamente el campo phone.');
            }
            const profile = await auth_service_1.AuthService.updatePhone(userId, parsePhone(body.phone));
            return res.status(200).json(profile);
        }
        catch (error) {
            if (error instanceof InvalidProfileDataError) {
                return res.status(400).json({ error: error.message });
            }
            console.error('Error al actualizar perfil:', error);
            return res.status(500).json({ error: 'No se pudo actualizar el perfil.' });
        }
    }
    static async requestPasswordReset(req, res) {
        const email = req.body && typeof req.body.email === 'string' ? req.body.email.trim() : '';
        if (email && email.length <= 254) {
            setImmediate(() => {
                void auth_service_1.AuthService.requestPasswordReset(email).catch((error) => {
                    console.error('Error al procesar solicitud de restablecimiento:', error);
                });
            });
        }
        return res.status(200).json({ message: passwordResetRequestMessage });
    }
    static async resetPassword(req, res) {
        const { token, password } = req.body || {};
        if (typeof token !== 'string' || !validateNewPassword(password)) {
            return res.status(400).json({
                error: 'El enlace o la contraseña no son válidos. La contraseña debe tener entre 8 y 72 bytes.',
            });
        }
        try {
            await auth_service_1.AuthService.resetPassword(token, password);
            return res.status(200).json({ message: 'Contraseña actualizada correctamente.' });
        }
        catch (error) {
            if (error instanceof auth_service_1.InvalidPasswordResetTokenError) {
                return res.status(400).json({ error: error.message });
            }
            console.error('Error al restablecer contraseña:', error);
            return res.status(500).json({ error: 'No se pudo restablecer la contraseña.' });
        }
    }
}
exports.AuthController = AuthController;
