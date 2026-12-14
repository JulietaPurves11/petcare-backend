"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PetController = void 0;
const client_1 = require("@prisma/client");
const pet_service_1 = require("../services/pet.service");
const parsePetUpdateData = (body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new Error('Los datos de la mascota no son válidos.');
    }
    const values = body;
    const allowedFields = ['name', 'species', 'breed', 'birthDate', 'weight', 'photoUrl'];
    const unknownField = Object.keys(values).find((field) => !allowedFields.includes(field));
    if (unknownField) {
        throw new Error(`El campo ${unknownField} no se puede actualizar.`);
    }
    if (Object.keys(values).length === 0) {
        throw new Error('Envía al menos un campo para actualizar.');
    }
    const data = {};
    if ('name' in values) {
        if (typeof values.name !== 'string' || !values.name.trim()) {
            throw new Error('El nombre no puede estar vacío.');
        }
        data.name = values.name.trim();
    }
    if ('species' in values) {
        if (typeof values.species !== 'string' || !values.species.trim()) {
            throw new Error('La especie no puede estar vacía.');
        }
        data.species = values.species.trim();
    }
    for (const field of ['breed', 'photoUrl']) {
        if (field in values) {
            if (values[field] !== null && typeof values[field] !== 'string') {
                throw new Error(`El campo ${field} debe ser texto.`);
            }
            data[field] = typeof values[field] === 'string' ? values[field].trim() || null : null;
        }
    }
    if ('birthDate' in values) {
        if (values.birthDate === null || values.birthDate === '') {
            data.birthDate = null;
        }
        else if (typeof values.birthDate !== 'string' || Number.isNaN(new Date(values.birthDate).getTime())) {
            throw new Error('La fecha de nacimiento no es válida.');
        }
        else {
            const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(values.birthDate);
            if (dateOnly) {
                const [year, month, day] = dateOnly.slice(1).map(Number);
                const parsedDate = new Date(year, month - 1, day);
                if (parsedDate.getFullYear() !== year ||
                    parsedDate.getMonth() !== month - 1 ||
                    parsedDate.getDate() !== day) {
                    throw new Error('La fecha de nacimiento no es válida.');
                }
            }
            data.birthDate = values.birthDate;
        }
    }
    if ('weight' in values) {
        if (values.weight === null || values.weight === '') {
            data.weight = null;
        }
        else if (typeof values.weight !== 'number' ||
            !Number.isFinite(values.weight) ||
            values.weight < 0) {
            throw new Error('El peso debe ser un número mayor o igual a cero.');
        }
        else {
            data.weight = values.weight;
        }
    }
    return data;
};
const parseStaffPatientData = (body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new Error('Los datos del paciente no son válidos.');
    }
    const values = body;
    const unknownField = Object.keys(values).find((field) => !['ownerId', 'newOwner', 'pet'].includes(field));
    if (unknownField)
        throw new Error(`El campo ${unknownField} no es válido.`);
    const parsedPet = parsePetUpdateData(values.pet);
    if (typeof parsedPet.name !== 'string' || typeof parsedPet.species !== 'string') {
        throw new Error('El nombre y la especie de la mascota son obligatorios.');
    }
    const pet = {
        name: parsedPet.name,
        species: parsedPet.species,
        breed: parsedPet.breed,
        birthDate: parsedPet.birthDate,
        weight: parsedPet.weight,
        photoUrl: parsedPet.photoUrl,
    };
    if (typeof values.ownerId === 'string' && values.ownerId.trim()) {
        if (values.newOwner !== undefined) {
            throw new Error('Selecciona un tutor existente o registra uno nuevo, no ambos.');
        }
        return { ownerId: values.ownerId.trim(), pet };
    }
    if (!values.newOwner || typeof values.newOwner !== 'object' || Array.isArray(values.newOwner)) {
        throw new Error('Selecciona un tutor o ingresa los datos del nuevo tutor.');
    }
    const ownerValues = values.newOwner;
    const invalidOwnerField = Object.keys(ownerValues).find((field) => !['fullName', 'email', 'phone'].includes(field));
    if (invalidOwnerField)
        throw new Error(`El campo ${invalidOwnerField} del tutor no es válido.`);
    if (typeof ownerValues.fullName !== 'string' || !ownerValues.fullName.trim()) {
        throw new Error('El nombre completo del tutor es obligatorio.');
    }
    if (typeof ownerValues.email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerValues.email.trim())) {
        throw new Error('Ingresa un correo válido para el tutor.');
    }
    if (ownerValues.phone !== undefined && ownerValues.phone !== null && typeof ownerValues.phone !== 'string') {
        throw new Error('El teléfono del tutor debe ser texto.');
    }
    return {
        newOwner: {
            fullName: ownerValues.fullName.trim(),
            email: ownerValues.email.trim().toLowerCase(),
            phone: typeof ownerValues.phone === 'string' ? ownerValues.phone.trim() || null : null,
        },
        pet,
    };
};
class PetController {
    // Crear mascota
    static async create(req, res) {
        try {
            const ownerId = req.user?.id;
            if (!ownerId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const { name, species, breed, birthDate, weight, photoUrl } = req.body;
            if (!name || !species) {
                return res.status(400).json({ error: 'El nombre y la especie son requeridos.' });
            }
            const newPet = await pet_service_1.PetService.createPet(ownerId, { name, species, breed, birthDate, weight, photoUrl });
            return res.status(201).json(newPet);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    // CLIENT ve sus mascotas; ADMIN y VET ven todos los pacientes
    static async getAll(req, res) {
        try {
            const user = req.user;
            if (!user)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            if (user.role === client_1.Role.CLIENT) {
                const pets = await pet_service_1.PetService.getPetsByOwner(user.id);
                return res.status(200).json(pets);
            }
            if (user.role !== client_1.Role.ADMIN && user.role !== client_1.Role.VET) {
                return res.status(403).json({ error: 'No tienes permisos para ver los pacientes.' });
            }
            const pets = await pet_service_1.PetService.getAllPets();
            return res.status(200).json(pets);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    static async searchOwners(req, res) {
        try {
            const requester = req.user;
            if (!requester)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            if (requester.role !== client_1.Role.ADMIN && requester.role !== client_1.Role.VET) {
                return res.status(403).json({ error: 'No tienes permisos para buscar tutores.' });
            }
            const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
            if (search.length < 2)
                return res.status(200).json([]);
            const owners = await pet_service_1.PetService.searchClientOwners(search);
            return res.status(200).json(owners);
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
    static async createForStaff(req, res) {
        try {
            const requester = req.user;
            if (!requester)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            if (requester.role !== client_1.Role.ADMIN && requester.role !== client_1.Role.VET) {
                return res.status(403).json({ error: 'No tienes permisos para registrar pacientes.' });
            }
            const result = await pet_service_1.PetService.createStaffPatient(parseStaffPatientData(req.body));
            return res.status(201).json(result);
        }
        catch (error) {
            if (error instanceof pet_service_1.PetEmailConflictError) {
                return res.status(409).json({ error: error.message });
            }
            if (error instanceof pet_service_1.PetOwnerNotFoundError) {
                return res.status(404).json({ error: error.message });
            }
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                return res.status(409).json({
                    error: 'Ya existe una cuenta con ese correo. Busca al tutor y selecciónalo.',
                });
            }
            return res.status(400).json({ error: error.message });
        }
    }
    // Obtener una mascota por ID
    static async getById(req, res) {
        try {
            const ownerId = req.user?.id;
            const id = req.params.id;
            if (!ownerId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const pet = await pet_service_1.PetService.getPetById(id, ownerId);
            return res.status(200).json(pet);
        }
        catch (error) {
            return res.status(404).json({ error: error.message });
        }
    }
    // Actualizar mascota
    static async update(req, res) {
        try {
            const ownerId = req.user?.id;
            const id = req.params.id;
            if (!ownerId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const updatedPet = await pet_service_1.PetService.updatePet(id, ownerId, parsePetUpdateData(req.body));
            return res.status(200).json(updatedPet);
        }
        catch (error) {
            if (error instanceof pet_service_1.PetAuthorizationError) {
                return res.status(403).json({ error: error.message });
            }
            return res.status(400).json({ error: error.message });
        }
    }
    // CLIENT modifica solo sus mascotas; ADMIN y VET pueden editar cualquier paciente
    static async patch(req, res) {
        try {
            const requester = req.user;
            const id = req.params.id;
            if (!requester)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            const data = parsePetUpdateData(req.body);
            if (requester.role === client_1.Role.CLIENT) {
                const updatedPet = await pet_service_1.PetService.updatePet(id, requester.id, data);
                return res.status(200).json(updatedPet);
            }
            if (requester.role === client_1.Role.ADMIN || requester.role === client_1.Role.VET) {
                const updatedPet = await pet_service_1.PetService.updatePetForStaff(id, data);
                return res.status(200).json(updatedPet);
            }
            return res.status(403).json({ error: 'No tienes permisos para editar esta mascota.' });
        }
        catch (error) {
            if (error instanceof pet_service_1.PetAuthorizationError) {
                return res.status(403).json({ error: error.message });
            }
            return res.status(400).json({ error: error.message });
        }
    }
    // Eliminar mascota
    static async delete(req, res) {
        try {
            const ownerId = req.user?.id;
            const id = req.params.id;
            if (!ownerId)
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            await pet_service_1.PetService.deletePet(id, ownerId);
            return res.status(200).json({ message: 'Mascota eliminada correctamente.' });
        }
        catch (error) {
            return res.status(400).json({ error: error.message });
        }
    }
}
exports.PetController = PetController;
