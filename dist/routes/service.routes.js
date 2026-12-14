"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const service_controller_1 = require("../controllers/service.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
// Rutas públicas / de consulta (cualquier cliente o visitante autenticado)
router.get('/', service_controller_1.ServiceController.getAll);
router.get('/:id', service_controller_1.ServiceController.getById);
// Rutas protegidas exclusivamente para Administradores o Veterinarios
router.post('/', auth_middleware_1.authenticateToken, (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), service_controller_1.ServiceController.create);
router.put('/:id', auth_middleware_1.authenticateToken, (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), service_controller_1.ServiceController.update);
router.patch('/:id', auth_middleware_1.authenticateToken, (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), service_controller_1.ServiceController.update);
router.delete('/:id', auth_middleware_1.authenticateToken, (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), service_controller_1.ServiceController.delete);
exports.default = router;
