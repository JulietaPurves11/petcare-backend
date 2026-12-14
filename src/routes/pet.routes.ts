import { Router } from 'express';
import { PetController } from '../controllers/pet.controller';
import { authenticateToken } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { Role } from '@prisma/client';

const router = Router();

// Todas las rutas de mascotas requieren autenticación
router.use(authenticateToken);

router.get('/owners', requireRole([Role.ADMIN, Role.VET]), PetController.searchOwners);
router.post('/staff', requireRole([Role.ADMIN, Role.VET]), PetController.createForStaff);
router.post('/', PetController.create);
router.get('/', PetController.getAll);
router.get('/:id', PetController.getById);
router.patch('/:id', PetController.patch);
router.put('/:id', PetController.update);
router.delete('/:id', PetController.delete);

export default router;