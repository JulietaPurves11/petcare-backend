"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const pet_controller_1 = require("../controllers/pet.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
// Todas las rutas de mascotas requieren autenticación
router.use(auth_middleware_1.authenticateToken);
router.get('/owners', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), pet_controller_1.PetController.searchOwners);
router.post('/staff', (0, role_middleware_1.requireRole)([client_1.Role.ADMIN, client_1.Role.VET]), pet_controller_1.PetController.createForStaff);
router.post('/', pet_controller_1.PetController.create);
router.get('/', pet_controller_1.PetController.getAll);
router.get('/:id', pet_controller_1.PetController.getById);
router.patch('/:id', pet_controller_1.PetController.patch);
router.put('/:id', pet_controller_1.PetController.update);
router.delete('/:id', pet_controller_1.PetController.delete);
exports.default = router;
