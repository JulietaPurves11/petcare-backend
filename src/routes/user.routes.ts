import { Router } from 'express';
import { Role } from '@prisma/client';
import { VeterinarianController } from '../controllers/veterinarian.controller';
import { authenticateToken } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();

router.use(authenticateToken);
router.use(requireRole([Role.ADMIN]));

router.get('/veterinarians', VeterinarianController.list);
router.post('/veterinarians', VeterinarianController.create);
router.patch('/veterinarians/:id/access', VeterinarianController.setAccess);
router.patch('/veterinarians/:id/password', VeterinarianController.changePassword);

export default router;
