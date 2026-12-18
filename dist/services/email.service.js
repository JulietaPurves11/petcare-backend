"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const BREVO_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires';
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
const sendEmail = async (event, toEmail, subject, htmlContent) => {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const senderEmail = process.env.EMAIL_FROM?.trim();
    if (!apiKey || !senderEmail) {
        const missing = [
            !apiKey ? 'BREVO_API_KEY' : null,
            !senderEmail ? 'EMAIL_FROM' : null,
        ].filter(Boolean);
        console.warn(`[PetCare email] Se omitió "${event}": configura ${missing.join(' y ')}.`);
        return;
    }
    try {
        const response = await fetch(BREVO_EMAIL_ENDPOINT, {
            method: 'POST',
            headers: {
                accept: 'application/json',
                'api-key': apiKey,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                sender: { name: 'PetCare', email: senderEmail },
                to: [{ email: toEmail }],
                subject,
                htmlContent,
            }),
        });
        if (!response.ok) {
            const responseBody = (await response.text()).replaceAll(apiKey, '[REDACTED]');
            console.error(`[PetCare email] Brevo rechazó "${event}".`, {
                status: response.status,
                body: responseBody,
            });
        }
    }
    catch (error) {
        console.error(`[PetCare email] Falló la solicitud HTTPS para "${event}".`, {
            message: error instanceof Error ? error.message : String(error),
        });
    }
};
class EmailService {
    // 1. Email de Bienvenida al Registrarse
    static async sendWelcomeEmail(toEmail, userName) {
        await sendEmail('bienvenida', toEmail, '¡Bienvenido a PetCare!', `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #4A90E2;">¡Hola, ${userName}! 🐾</h2>
            <p>Gracias por registrarte en <strong>PetCare</strong>. Tu cuenta ha sido creada con éxito.</p>
            <p>Ya puedes gestionar tus mascotas, agendar turnos y consultar sus historiales médicos desde nuestra plataforma.</p>
            <br>
            <p>Saludos,<br>El equipo de PetCare</p>
          </div>
        `);
    }
    static async sendPasswordResetEmail(toEmail, userName, resetUrl) {
        await sendEmail('restablecimiento de contraseña', toEmail, 'Restablece tu contraseña de PetCare', `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
          <h2 style="color: #1B5E4B;">Restablecer contraseña</h2>
          <p>Hola ${escapeHtml(userName)}, recibimos una solicitud para cambiar la contraseña de tu cuenta de PetCare.</p>
          <p><a href="${escapeHtml(resetUrl)}" style="display: inline-block; padding: 12px 18px; border-radius: 10px; background: #1B5E4B; color: #fff; text-decoration: none;">Crear nueva contraseña</a></p>
          <p>El enlace vence en 30 minutos y solo puede usarse una vez. Si no solicitaste este cambio, puedes ignorar este mensaje.</p>
          <p style="font-size: 12px; color: #6b7280;">Por seguridad, no compartas este enlace.</p>
        </div>
      `);
    }
    // 2. Email de Confirmación de Reserva de Turno
    static async sendAppointmentConfirmation(toEmail, userName, petName, serviceName, dateTime) {
        const appointmentDate = new Date(dateTime);
        const formattedDate = appointmentDate.toLocaleDateString('es-AR', {
            dateStyle: 'full',
            timeZone: CLINIC_TIME_ZONE,
        });
        const formattedTime = appointmentDate.toLocaleTimeString('es-AR', {
            timeZone: CLINIC_TIME_ZONE,
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        await sendEmail('confirmación de turno', toEmail, `Confirmación de Turno para ${petName}`, `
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
        `);
    }
    // 3. Email de Cambio de Estado del Turno
    static async sendAppointmentStatusUpdate(toEmail, userName, petName, status) {
        await sendEmail('actualización de estado del turno', toEmail, `Actualización de Turno para ${petName}`, `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #4A90E2;">Hola, ${userName}</h2>
            <p>Queremos informarte que el estado de tu turno para <strong>${petName}</strong> ha cambiado a: <strong style="text-transform: uppercase;">${status}</strong>.</p>
            <br>
            <p>Saludos,<br>El equipo de PetCare</p>
          </div>
        `);
    }
}
exports.EmailService = EmailService;
