"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateToken = void 0;
const auth_1 = require("../utils/auth");
const db_1 = require("../config/db");
const authenticateToken = async (req, res, next) => {
    // El token suele enviarse en el header: Authorization = "Bearer <TOKEN>"
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
    }
    let decoded;
    try {
        decoded = (0, auth_1.verifyToken)(token);
    }
    catch (error) {
        return res.status(403).json({ error: 'Token inválido o expirado.' });
    }
    const user = await db_1.prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, role: true, isActive: true },
    });
    if (!user) {
        return res.status(401).json({ error: 'La cuenta asociada al token no existe.' });
    }
    if (!user.isActive) {
        return res.status(403).json({
            error: 'La cuenta está deshabilitada.',
            code: 'ACCOUNT_DISABLED',
        });
    }
    req.user = { id: user.id, role: user.role };
    return next();
};
exports.authenticateToken = authenticateToken;
