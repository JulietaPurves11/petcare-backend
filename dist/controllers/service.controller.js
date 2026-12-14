"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServiceController = void 0;
const service_service_1 = require("../services/service.service");
class ServiceController {
    // Obtener todos los servicios
    static async getAll(_req, res) {
        try {
            const services = await service_service_1.ServiceService.getAllServices();
            return res.status(200).json(services);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Obtener un servicio por ID
    static async getById(req, res) {
        try {
            const id = req.params.id;
            const service = await service_service_1.ServiceService.getServiceById(id);
            return res.status(200).json(service);
        }
        catch (error) {
            return res.status(404).json({ error: error.message });
        }
    }
    // Crear servicio
    static async create(req, res) {
        try {
            const { name, description, price, durationMinutes } = req.body;
            if (typeof name !== 'string' || !name.trim()) {
                return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
            }
            if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
                return res.status(400).json({ error: 'El precio debe ser un número válido mayor o igual a cero.' });
            }
            if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
                return res.status(400).json({ error: 'La duración debe ser un número entero mayor a cero.' });
            }
            if (description !== undefined && typeof description !== 'string') {
                return res.status(400).json({ error: 'La descripción debe ser un texto válido.' });
            }
            const newService = await service_service_1.ServiceService.createService({
                name: name.trim(),
                description,
                price,
                durationMinutes,
            });
            return res.status(201).json(newService);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Actualizar servicio
    static async update(req, res) {
        try {
            const id = req.params.id;
            if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
                return res.status(400).json({ error: 'Envía un objeto con los campos que deseas actualizar.' });
            }
            const body = req.body;
            const updates = {};
            if ('name' in body) {
                if (typeof body.name !== 'string' || !body.name.trim()) {
                    return res.status(400).json({ error: 'El nombre debe ser un texto válido.' });
                }
                updates.name = body.name.trim();
            }
            if ('description' in body) {
                if (body.description !== null && typeof body.description !== 'string') {
                    return res.status(400).json({ error: 'La descripción debe ser un texto válido.' });
                }
                updates.description = body.description;
            }
            if ('price' in body) {
                if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0) {
                    return res.status(400).json({ error: 'El precio debe ser un número válido mayor o igual a cero.' });
                }
                updates.price = body.price;
            }
            if ('durationMinutes' in body) {
                if (!Number.isInteger(body.durationMinutes) || Number(body.durationMinutes) <= 0) {
                    return res.status(400).json({ error: 'La duración debe ser un número entero mayor a cero.' });
                }
                updates.durationMinutes = Number(body.durationMinutes);
            }
            if ('isActive' in body) {
                if (typeof body.isActive !== 'boolean') {
                    return res.status(400).json({ error: 'El estado activo debe ser verdadero o falso.' });
                }
                updates.isActive = body.isActive;
            }
            if (Object.keys(updates).length === 0) {
                return res.status(400).json({ error: 'Debes enviar al menos un campo válido para actualizar.' });
            }
            const updatedService = await service_service_1.ServiceService.updateService(id, updates);
            return res.status(200).json(updatedService);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // Eliminar servicio
    static async delete(req, res) {
        try {
            const id = req.params.id;
            await service_service_1.ServiceService.deleteService(id);
            return res.status(200).json({ message: 'Servicio eliminado correctamente.' });
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
}
exports.ServiceController = ServiceController;
