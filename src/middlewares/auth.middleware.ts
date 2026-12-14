import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/auth';
import { prisma } from '../config/db';

export const authenticateToken = async (req: Request, res: Response, next: NextFunction) => {
  // El token suele enviarse en el header: Authorization = "Bearer <TOKEN>"
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
  }

  let decoded: ReturnType<typeof verifyToken>;
  try {
    decoded = verifyToken(token);
  } catch (error) {
    return res.status(403).json({ error: 'Token inválido o expirado.' });
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    select: { id: true, role: true, isActive: true },
  });

  if (!user) {
    return res.status(401).json({ error: 'La cuenta asociada al token no existe.' });
  }
  if (!user.isActive) {
    return res.status(403).json({
      error: 'La cuenta está deshabilitada.',
      code: 'ACCOUNT_DISABLED',
    });
  }

  req.user = { id: user.id, role: user.role };
  return next();
};