import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import {
  VeterinarianAccessError,
  VeterinarianEmailConflictError,
  VeterinarianNotFoundError,
  VeterinarianService,
  type CreateVeterinarianData,
} from '../services/veterinarian.service';

class VeterinarianValidationError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const validatePassword = (value: unknown): string => {
  if (
    typeof value !== 'string' ||
    value.length < 8 ||
    Buffer.byteLength(value, 'utf8') > 72
  ) {
    throw new VeterinarianValidationError(
      'La contraseña debe tener al menos 8 caracteres y no superar 72 bytes.'
    );
  }
  return value;
};

const parseCreateData = (body: unknown): CreateVeterinarianData => {
  if (!isRecord(body)) throw new VeterinarianValidationError('Los datos del veterinario no son válidos.');
  const unexpectedField = Object.keys(body).find(
    (field) => !['fullName', 'email', 'password'].includes(field)
  );
  if (unexpectedField) throw new VeterinarianValidationError(`El campo ${unexpectedField} no es válido.`);

  if (typeof body.fullName !== 'string' || !body.fullName.trim()) {
    throw new VeterinarianValidationError('El nombre completo es obligatorio.');
  }
  if (
    typeof body.email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    throw new VeterinarianValidationError('Ingresa un correo electrónico válido.');
  }

  return {
    fullName: body.fullName.trim(),
    email: body.email.trim().toLowerCase(),
    password: validatePassword(body.password),
  };
};

const parseAccessData = (body: unknown): boolean => {
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isActive !== 'boolean') {
    throw new VeterinarianValidationError('Envía únicamente el estado isActive como booleano.');
  }
  return body.isActive;
};

const parsePasswordData = (body: unknown): string => {
  if (!isRecord(body) || Object.keys(body).length !== 1) {
    throw new VeterinarianValidationError('Envía únicamente el campo password.');
  }
  return validatePassword(body.password);
};

const handleError = (res: Response, error: unknown) => {
  if (error instanceof VeterinarianAccessError) {
    return res.status(403).json({ error: error.message });
  }
  if (error instanceof VeterinarianNotFoundError) {
    return res.status(404).json({ error: error.message });
  }
  if (
    error instanceof VeterinarianEmailConflictError ||
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
  ) {
    return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
  }
  if (error instanceof VeterinarianValidationError) {
    return res.status(400).json({ error: error.message });
  }
  console.error('Error en la gestión de veterinarios:', error);
  return res.status(500).json({ error: 'No se pudo completar la operación.' });
};

export class VeterinarianController {
  static async list(_req: Request, res: Response) {
    try {
      const veterinarians = await VeterinarianService.list();
      return res.status(200).json(veterinarians);
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const veterinarian = await VeterinarianService.create(parseCreateData(req.body));
      return res.status(201).json(veterinarian);
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async setAccess(req: Request, res: Response) {
    try {
      const requesterId = req.user?.id;
      if (!requesterId) return res.status(401).json({ error: 'Usuario no autenticado.' });

      const veterinarian = await VeterinarianService.setAccess(
        req.params.id as string,
        parseAccessData(req.body),
        requesterId
      );
      return res.status(200).json(veterinarian);
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async changePassword(req: Request, res: Response) {
    try {
      await VeterinarianService.changePassword(
        req.params.id as string,
        parsePasswordData(req.body)
      );
      return res.status(200).json({ message: 'Contraseña actualizada correctamente.' });
    } catch (error) {
      return handleError(res, error);
    }
  }
}
