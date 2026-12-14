import { Request, Response } from 'express';
import {
  MedicalRecordNotFoundError,
  MedicalRecordService,
  type MedicalRecordUpdateData,
} from '../services/medical-record.service';
import { RecordType } from '@prisma/client';

const isValidDateInput = (value: string) => {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const [year, month, day] = dateOnly.slice(1).map(Number);
    const parsedDate = new Date(year, month - 1, day);
    return (
      parsedDate.getFullYear() === year &&
      parsedDate.getMonth() === month - 1 &&
      parsedDate.getDate() === day
    );
  }
  return !Number.isNaN(new Date(value).getTime());
};

const parseUpdateData = (body: unknown): MedicalRecordUpdateData => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Los datos del registro médico no son válidos.');
  }

  const values = body as Record<string, unknown>;
  const allowedFields = ['type', 'title', 'appliedDate', 'dueDate', 'notes', 'veterinarian'];
  const unknownField = Object.keys(values).find((field) => !allowedFields.includes(field));
  if (unknownField) throw new Error(`El campo ${unknownField} no se puede actualizar.`);
  if (Object.keys(values).length === 0) {
    throw new Error('Envía al menos un campo para actualizar.');
  }

  const data: MedicalRecordUpdateData = {};

  if ('type' in values) {
    if (typeof values.type !== 'string' || !Object.values(RecordType).includes(values.type as RecordType)) {
      throw new Error('El tipo de registro no es válido (VACCINE, DEWORMING, CONSULTATION, SURGERY).');
    }
    data.type = values.type as RecordType;
  }

  if ('title' in values) {
    if (typeof values.title !== 'string' || !values.title.trim()) {
      throw new Error('El título del registro no puede estar vacío.');
    }
    data.title = values.title.trim();
  }

  if ('appliedDate' in values) {
    if (typeof values.appliedDate !== 'string' || !isValidDateInput(values.appliedDate)) {
      throw new Error('La fecha aplicada no es válida.');
    }
    data.appliedDate = values.appliedDate;
  }

  if ('dueDate' in values) {
    if (values.dueDate === null || values.dueDate === '') {
      data.dueDate = null;
    } else if (typeof values.dueDate !== 'string' || !isValidDateInput(values.dueDate)) {
      throw new Error('La fecha de vencimiento no es válida.');
    } else {
      data.dueDate = values.dueDate;
    }
  }

  for (const field of ['notes', 'veterinarian'] as const) {
    if (field in values) {
      if (values[field] !== null && typeof values[field] !== 'string') {
        throw new Error(`El campo ${field} debe ser texto.`);
      }
      data[field] = typeof values[field] === 'string' ? values[field].trim() || null : null;
    }
  }

  return data;
};

export class MedicalRecordController {
  // Crear registro médico
  static async create(req: Request, res: Response) {
    try {
      const { petId, type, title, appliedDate, dueDate, notes, veterinarian } = req.body;

      if (!petId || !type || !title) {
        return res.status(400).json({ error: 'La mascota (petId), el tipo (type) y el título son obligatorios.' });
      }

      if (!Object.values(RecordType).includes(type)) {
        return res.status(400).json({ error: 'El tipo de registro no es válido (VACCINE, DEWORMING, CONSULTATION, SURGERY).' });
      }

      const newRecord = await MedicalRecordService.createRecord({
        petId,
        type,
        title,
        appliedDate,
        dueDate,
        notes,
        veterinarian,
      });

      return res.status(201).json(newRecord);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  // Obtener carnet / historial de una mascota
  static async getByPet(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const userRole = req.user?.role;
      const petId = req.params.petId as string;

      if (!userId || !userRole) {
        return res.status(401).json({ error: 'Usuario no autenticado.' });
      }

      const records = await MedicalRecordService.getRecordsByPet(petId, userId, userRole);
      return res.status(200).json(records);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const recordId = req.params.id as string;
      const updatedRecord = await MedicalRecordService.updateRecord(recordId, parseUpdateData(req.body));
      return res.status(200).json(updatedRecord);
    } catch (error: any) {
      if (error instanceof MedicalRecordNotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      return res.status(400).json({ error: error.message });
    }
  }

  // Eliminar un registro médico
  static async delete(req: Request, res: Response) {
    try {
      const recordId = req.params.id as string;
      await MedicalRecordService.deleteRecord(recordId);
      return res.status(200).json({ message: 'Registro médico eliminado correctamente.' });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}