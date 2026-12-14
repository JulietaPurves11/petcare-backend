"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// Rutas públicas
router.post('/register', auth_controller_1.AuthController.register);
router.post('/login', auth_controller_1.AuthController.login);
router.post('/password/forgot', auth_controller_1.AuthController.requestPasswordReset);
router.post('/password/reset', auth_controller_1.AuthController.resetPassword);
// Ruta privada (requiere token JWT)
router.get('/me', auth_middleware_1.authenticateToken, auth_controller_1.AuthController.getProfile);
router.patch('/me', auth_middleware_1.authenticateToken, auth_controller_1.AuthController.updateProfile);
exports.default = router;
