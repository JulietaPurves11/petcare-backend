"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServiceService = void 0;
const db_1 = require("../config/db");
class ServiceService {
    // 1. Obtener catálogo completo de servicios
    static async getAllServices() {
        return db_1.prisma.service.findMany({
            orderBy: { name: 'asc' },
        });
    }
    // 2. Obtener un servicio por ID
    static async getServiceById(id) {
        const service = await db_1.prisma.service.findUnique({
            where: { id },
        });
        if (!service) {
            throw new Error('Servicio no encontrado.');
        }
        return service;
    }
    // 3. Crear un nuevo servicio (solo Admin/Vet)
    static async createService(data) {
        return db_1.prisma.service.create({
            data,
        });
    }
    // 4. Actualizar servicio (solo Admin/Vet)
    static async updateService(id, data) {
        await ServiceService.getServiceById(id);
        return db_1.prisma.service.update({
            where: { id },
            data,
        });
    }
    // 5. Eliminar servicio (solo Admin/Vet)
    static async deleteService(id) {
        await ServiceService.getServiceById(id);
        return db_1.prisma.service.delete({
            where: { id },
        });
    }
}
exports.ServiceService = ServiceService;
