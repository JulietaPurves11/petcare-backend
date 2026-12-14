"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const medical_record_controller_1 = require("../controllers/medical-record.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
// Todas las rutas requieren token JWT
router.use(auth_middleware_1.authenticateToken);
// Registrar entrada en historia clínica (Solo Vet o Admin)
router.post('/', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), medical_record_controller_1.MedicalRecordController.create);
// Ver historia clínica de una mascota (Cliente dueño o personal)
router.get('/pet/:petId', medical_record_controller_1.MedicalRecordController.getByPet);
// Actualizar un registro (Solo Vet o Admin)
router.patch('/:id', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), medical_record_controller_1.MedicalRecordController.update);
// Eliminar registro (Solo Admin)
router.delete('/:id', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN]), medical_record_controller_1.MedicalRecordController.delete);
exports.default = router;
