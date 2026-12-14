"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const index_1 = __importDefault(require("./routes/index"));
const app = (0, express_1.default)();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const isProduction = process.env.NODE_ENV === 'production';
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT debe ser un número entero entre 1 y 65535.');
}
const configuredOrigins = (process.env.FRONTEND_URL || (isProduction ? '' : 'http://localhost:5173'))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => {
    try {
        return new URL(origin).origin;
    }
    catch {
        throw new Error(`FRONTEND_URL contiene un origen inválido: ${origin}`);
    }
});
if (isProduction && configuredOrigins.length === 0) {
    throw new Error('FRONTEND_URL es obligatorio en producción.');
}
app.use((0, cors_1.default)({
    origin(origin, callback) {
        if (!origin)
            return callback(null, true);
        let normalizedOrigin;
        try {
            normalizedOrigin = new URL(origin).origin;
        }
        catch {
            return callback(new Error('Origen CORS inválido.'));
        }
        const isLocalDevelopmentOrigin = !isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin);
        if (configuredOrigins.includes(normalizedOrigin) || isLocalDevelopmentOrigin) {
            return callback(null, true);
        }
        return callback(new Error('Origen no permitido por la política CORS.'));
    },
}));
app.use(express_1.default.json()); // Permite recibir datos en formato JSON en el body
// Rutas de la API
app.use('/api', index_1.default);
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor PetCare listo en el puerto ${PORT}.`);
});
