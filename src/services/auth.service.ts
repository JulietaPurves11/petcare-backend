import { prisma } from '../config/db';
import { hashPassword, comparePassword, generateToken } from '../utils/auth';
import { EmailService } from './email.service';
import { createHash, randomBytes } from 'crypto';

export class AccountDisabledError extends Error {
  constructor() {
    super('La cuenta está deshabilitada.');
    this.name = 'AccountDisabledError';
  }
}

export class InvalidPasswordResetTokenError extends Error {
  constructor() {
    super('El enlace de restablecimiento no es válido o venció.');
    this.name = 'InvalidPasswordResetTokenError';
  }
}

export class AuthService {
  // Registro de usuario
  static async register(data: { email: string; password: string; fullName: string; phone?: string }) {
    // Verificar si el email ya existe
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new Error('El correo electrónico ya está registrado.');
    }

    // Encriptar contraseña
    const hashedPassword = await hashPassword(data.password);

    // Crear usuario en PostgreSQL
    const newUser = await prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        fullName: data.fullName,
        phone: data.phone,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    // Generar token
    const token = generateToken(newUser.id, newUser.role);

    // Enviar email de bienvenida ANTES del return
    EmailService.sendWelcomeEmail(newUser.email, newUser.fullName);

    return { user: newUser, token };
  }

  // Inicio de sesión
  static async login(data: { email: string; password: string }) {
    // Buscar usuario por email
    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      throw new Error('Credenciales inválidas.');
    }

    // Comparar contraseña
    const isPasswordValid = await comparePassword(data.password, user.password);

    if (!isPasswordValid) {
      throw new Error('Credenciales inválidas.');
    }

    if (!user.isActive) {
      throw new AccountDisabledError();
    }

    // Generar token
    const token = generateToken(user.id, user.role);

    // Retornar sin la contraseña
    const { password, ...userWithoutPassword } = user;

    return { user: userWithoutPassword, token };
  }

  // Obtener perfil del usuario por ID
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new Error('Usuario no encontrado.');
    }

    return user;
  }

  static async updatePhone(userId: string, phone: string | null) {
    return prisma.user.update({
      where: { id: userId },
      data: { phone },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });
  }

  static async requestPasswordReset(email: string) {
    const user = await prisma.user.findFirst({
      where: {
        email: { equals: email.trim(), mode: 'insensitive' },
        isActive: true,
      },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) return;

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.$transaction(async (transaction) => {
      await transaction.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await transaction.passwordResetToken.create({
        data: { tokenHash, userId: user.id, expiresAt },
      });
    });

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const resetUrl = `${frontendUrl}/recuperar-contrasena#token=${rawToken}`;

    try {
      await EmailService.sendPasswordResetEmail(user.email, user.fullName, resetUrl);
    } catch (error) {
      await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
      throw error;
    }
  }

  static async resetPassword(token: string, newPassword: string) {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      throw new InvalidPasswordResetTokenError();
    }

    const tokenHash = createHash('sha256').update(token).digest('hex');
    const now = new Date();
    const currentToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        user: { select: { isActive: true } },
      },
    });

    if (
      !currentToken ||
      currentToken.expiresAt <= now ||
      !currentToken.user.isActive
    ) {
      throw new InvalidPasswordResetTokenError();
    }

    const hashedPassword = await hashPassword(newPassword);
    await prisma.$transaction(async (transaction) => {
      const consumedAt = new Date();
      const consumedToken = await transaction.passwordResetToken.deleteMany({
        where: { id: currentToken.id, expiresAt: { gt: consumedAt } },
      });
      if (consumedToken.count !== 1) {
        throw new InvalidPasswordResetTokenError();
      }

      const updatedUser = await transaction.user.updateMany({
        where: { id: currentToken.userId, isActive: true },
        data: { password: hashedPassword },
      });
      if (updatedUser.count !== 1) {
        throw new InvalidPasswordResetTokenError();
      }
      await transaction.passwordResetToken.deleteMany({
        where: { userId: currentToken.userId },
      });
    });
  }
}