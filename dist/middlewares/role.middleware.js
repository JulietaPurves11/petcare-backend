"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = void 0;
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        const userRole = req.user?.role;
        if (!userRole || !allowedRoles.includes(userRole)) {
            return res.status(403).json({
                error: 'Acceso denegado. No tienes permisos para realizar esta acción.',
            });
        }
        next();
    };
};
exports.requireRole = requireRole;
