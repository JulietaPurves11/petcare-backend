import { Request, Response } from 'express';
import { ServiceService } from '../services/service.service';

export class ServiceController {
  // Obtener todos los servicios
  static async getAll(_req: Request, res: Response) {
    try {
      const services = await ServiceService.getAllServices();
      return res.status(200).json(services);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  // Obtener un servicio por ID
  static async getById(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const service = await ServiceService.getServiceById(id);
      return res.status(200).json(service);
    } catch (error: any) {
      return res.status(404).json({ error: error.message });
    }
  }

  // Crear servicio
  static async create(req: Request, res: Response) {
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

      const newService = await ServiceService.createService({
        name: name.trim(),
        description,
        price,
        durationMinutes,
      });
      return res.status(201).json(newService);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  // Actualizar servicio
  static async update(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Envía un objeto con los campos que deseas actualizar.' });
      }
      const body = req.body as Record<string, unknown>;
      const updates: {
        name?: string;
        description?: string | null;
        price?: number;
        durationMinutes?: number;
        isActive?: boolean;
      } = {};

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

      const updatedService = await ServiceService.updateService(id, updates);
      return res.status(200).json(updatedService);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  // Eliminar servicio
  static async delete(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      await ServiceService.deleteService(id);
      return res.status(200).json({ message: 'Servicio eliminado correctamente.' });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}