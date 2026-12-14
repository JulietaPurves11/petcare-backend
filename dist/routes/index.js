"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_routes_1 = __importDefault(require("./auth.routes"));
const pet_routes_1 = __importDefault(require("./pet.routes"));
const service_routes_1 = __importDefault(require("./service.routes"));
const appointment_routes_1 = __importDefault(require("./appointment.routes"));
const medical_record_routes_1 = __importDefault(require("./medical-record.routes"));
const user_routes_1 = __importDefault(require("./user.routes"));
const router = (0, express_1.Router)();
// Ruta de estado
router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'Servidor PetCare API corriendo correctamente 🐾',
        timestamp: new Date(),
    });
});
// Rutas declaradas
router.use('/auth', auth_routes_1.default);
router.use('/pets', pet_routes_1.default);
router.use('/services', service_routes_1.default);
router.use('/appointments', appointment_routes_1.default);
router.use('/medical-records', medical_record_routes_1.default);
router.use('/users', user_routes_1.default);
exports.default = router;
