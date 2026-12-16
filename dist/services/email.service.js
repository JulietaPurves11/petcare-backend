"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
let transporter = null;
let transporterUser = null;
const getTransporter = () => {
    const user = process.env.SMTP_USER?.trim() || '';
    const pass = process.env.SMTP_PASS?.trim() || '';
    if (!user && !pass)
        return null;
    if (!user || !pass) {
        throw new Error('Configura SMTP_USER y SMTP_PASS para habilitar el envío de correos.');
    }
    if (!transporter || transporterUser !== user) {
        transporter = nodemailer_1.default.createTransport({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: Number(process.env.SMTP_PORT) || 587,
            secure: Number(process.env.SMTP_PORT) === 465,
            auth: { user, pass },
        });
        transporterUser = user;
    }
    return { client: transporter, user };
};
const logSmtpError = (event, error) => {
    const smtpError = error && typeof error === 'object'
        ? error
        : null;
    console.error(`[PetCare email] ${event} falló.`, {
        message: typeof smtpError?.message === 'string' ? smtpError.message : String(error),
        code: smtpError?.code,
        command: smtpError?.command,
        responseCode: smtpError?.responseCode,
        host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
    });
};
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => {
    const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    return entities[character];
});
class EmailService {
    // 1. Email de Bienvenida al Registrarse
    static async sendWelcomeEmail(toEmail, userName) {
        try {
            const smtp = getTransporter();
            if (!smtp)
                return;
            await smtp.client.sendMail({
                from: `"PetCare 🐾" <${smtp.user}>`,
                to: toEmail,
                subject: '¡Bienvenido a PetCare!',
                html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #4A90E2;">¡Hola, ${userName}! 🐾</h2>
            <p>Gracias por registrarte en <strong>PetCare</strong>. Tu cuenta ha sido creada con éxito.</p>
            <p>Ya puedes gestionar tus mascotas, agendar turnos y consultar sus historiales médicos desde nuestra plataforma.</p>
            <br>
            <p>Saludos,<br>El equipo de PetCare</p>
          </div>
        `,
            });
        }
        catch (error) {
            logSmtpError('Envío de bienvenida', error);
        }
    }
    static async sendPasswordResetEmail(toEmail, userName, resetUrl) {
        try {
            const smtp = getTransporter();
            if (!smtp)
                throw new Error('Configura SMTP_USER y SMTP_PASS para habilitar el restablecimiento por correo.');
            await smtp.client.sendMail({
                from: `"PetCare" <${smtp.user}>`,
                to: toEmail,
                subject: 'Restablece tu contraseña de PetCare',
                html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
            <h2 style="color: #1B5E4B;">Restablecer contraseña</h2>
            <p>Hola ${escapeHtml(userName)}, recibimos una solicitud para cambiar la contraseña de tu cuenta de PetCare.</p>
            <p><a href="${escapeHtml(resetUrl)}" style="display: inline-block; padding: 12px 18px; border-radius: 10px; background: #1B5E4B; color: #fff; text-decoration: none;">Crear nueva contraseña</a></p>
            <p>El enlace vence en 30 minutos y solo puede usarse una vez. Si no solicitaste este cambio, puedes ignorar este mensaje.</p>
            <p style="font-size: 12px; color: #6b7280;">Por seguridad, no compartas este enlace.</p>
          </div>
        `,
            });
        }
        catch (error) {
            logSmtpError('Envío de restablecimiento de contraseña', error);
            throw error;
        }
    }
    // 2. Email de Confirmación de Reserva de Turno
    static async sendAppointmentConfirmation(toEmail, userName, petName, serviceName, dateTime) {
        const appointmentDate = new Date(dateTime);
        const formattedDate = appointmentDate.toLocaleDateString('es-AR', {
            dateStyle: 'full',
            timeZone: 'America/Argentina/Buenos_Aires',
        });
        const formattedTime = appointmentDate.toLocaleTimeString('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        try {
            const smtp = getTransporter();
            if (!smtp)
                return;
            await smtp.client.sendMail({
                from: `"PetCare 🐾" <${smtp.user}>`,
                to: toEmail,
                subject: `Confirmación de Turno para ${petName}`,
                html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #4A90E2;">¡Hola, ${userName}! 📅</h2>
            <p>Tu turno ha sido registrado correctamente en el sistema.</p>
            <ul>
              <li><strong>Mascota:</strong> ${petName}</li>
              <li><strong>Servicio:</strong> ${serviceName}</li>
              <li><strong>Fecha:</strong> ${formattedDate}</li>
              <li><strong>Hora:</strong> ${formattedTime}</li>
            </ul>
            <p>Te esperamos a tiempo. ¡Que tengas un excelente día!</p>
          </div>
        `,
            });
        }
        catch (error) {
            logSmtpError('Envío de confirmación de turno', error);
        }
    }
    // 3. Email de Cambio de Estado del Turno
    static async sendAppointmentStatusUpdate(toEmail, userName, petName, status) {
        try {
            const smtp = getTransporter();
            if (!smtp)
                return;
            await smtp.client.sendMail({
                from: `"PetCare 🐾" <${smtp.user}>`,
                to: toEmail,
                subject: `Actualización de Turno para ${petName}`,
                html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #4A90E2;">Hola, ${userName}</h2>
            <p>Queremos informarte que el estado de tu turno para <strong>${petName}</strong> ha cambiado a: <strong style="text-transform: uppercase;">${status}</strong>.</p>
            <br>
            <p>Saludos,<br>El equipo de PetCare</p>
          </div>
        `,
            });
        }
        catch (error) {
            logSmtpError('Envío de actualización de estado del turno', error);
        }
    }
}
exports.EmailService = EmailService;
