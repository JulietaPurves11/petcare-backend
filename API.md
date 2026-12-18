1. Autenticación (/api/auth)

    POST /api/auth/register: Registro de usuario (cliente).

    POST /api/auth/login: Inicio de sesión y devolución de Token JWT.

    GET /api/auth/me: Obtener los datos del usuario autenticado.

    PATCH /api/auth/me: Actualizar el teléfono propio enviando { "phone": string|null }. Acepta 7–15 dígitos y formatos internacionales comunes.

    POST /api/auth/password/forgot: Solicitar un enlace de restablecimiento. Siempre devuelve el mismo mensaje para no revelar si el correo está registrado; el enlace expira en 30 minutos y se envía por SMTP.

    POST /api/auth/password/reset: Usar el token del enlace junto con una contraseña nueva (8–72 bytes). El token se almacena hasheado y solo puede consumirse una vez.

2. Equipo veterinario (/api/users)

    Todos los endpoints de esta sección requieren autenticación y rol ADMIN; VET y CLIENT reciben 403. Las respuestas nunca incluyen hashes de contraseña.

    GET /api/users/veterinarians: Listar veterinarios con estado isActive.

    POST /api/users/veterinarians: Crear veterinario con fullName, email y password; la contraseña requiere al menos 8 caracteres y no más de 72 bytes.

    PATCH /api/users/veterinarians/:id/access: Cambiar el acceso enviando { "isActive": boolean }; solo permite modificar veterinarios y no deshabilitar la propia cuenta.

    PATCH /api/users/veterinarians/:id/password: Restablecer la contraseña enviando { "password": "..." }.

    El campo User.isActive tiene valor predeterminado true. Las cuentas deshabilitadas no pueden iniciar sesión y los tokens activos dejan de autorizar peticiones.

    Antes de desplegar, aplicar las migraciones pendientes con `prisma migrate deploy`.

    Para restablecimientos, configurar BREVO_API_KEY, EMAIL_FROM y FRONTEND_URL.

3. Mascotas (/api/pets)

    GET /api/pets: CLIENT lista sus propias mascotas; ADMIN/VET lista todos los pacientes e incluye nombre, email y teléfono disponible del tutor.

    POST /api/pets: Crear una nueva mascota.

    GET /api/pets/owners?search=: Buscar clientes por nombre o email (solo ADMIN/VET; requiere al menos 2 caracteres).

    POST /api/pets/staff: ADMIN/VET registra una mascota vinculándola a ownerId o creando un cliente con newOwner y una clave temporal generada. Si se crea un cliente, temporaryPassword se devuelve una sola vez en la respuesta.

    GET /api/pets/:id: Obtener el detalle y carnet de una mascota.

    PUT /api/pets/:id: Actualizar datos de la mascota.

    PATCH /api/pets/:id: Actualizar campos permitidos; CLIENT solo modifica mascotas propias y ADMIN/VET pueden modificar cualquier paciente.

    DELETE /api/pets/:id: Eliminar mascota.

4. Servicios (/api/services)

    GET /api/services: Listar el catálogo de servicios (público/cliente). Devuelve name, description, price, durationMinutes e isActive, entre otros campos.

    POST /api/services: Crear un servicio con name, description (opcional), price y durationMinutes (solo Admin/Vet).

    PUT /api/services/:id: Editar name, description, price o durationMinutes (solo Admin/Vet).

    PATCH /api/services/:id: Actualizar parcialmente un servicio; enviar isActive (boolean) para cambiar su disponibilidad (solo Admin/Vet).

5. Turnos (/api/appointments)

    GET /api/appointments/my-appointments: Listar turnos del cliente logueado.

    POST /api/appointments: El cliente reserva un turno propio; dateTime acepta ISO con Z/offset (los horarios ofrecidos llevan el offset de Argentina -03:00) y las fechas/horas pasadas se rechazan.

    POST /api/appointments/staff: ADMIN/VET agenda un turno para una mascota existente; el turno queda asociado a su dueño.

    GET /api/appointments/available-slots?date=YYYY-MM-DD&serviceId=:serviceId: Consultar horarios locales de America/Argentina/Buenos_Aires disponibles entre las 09:00 y las 18:00; devuelve cada slot como ISO con offset y para hoy excluye horarios ya pasados.

    GET /api/appointments: Listar todos los turnos (solo Admin/Vet), incluyendo datos del tutor y de la mascota.

    PATCH /api/appointments/:id/status: Admin/Vet pueden cambiar cualquier estado; el cliente solo puede cancelar un turno de una mascota propia.

6. Carnet / Historial Médico (/api/medical-records)

    GET /api/medical-records/pet/:petId: Obtener la historia clínica/vacunas de una mascota.

    POST /api/medical-records: Registrar una nueva vacuna o consulta (solo Vet/Admin).

    PATCH /api/medical-records/:id: Actualizar tipo, título, fechas, profesional o notas de un registro (solo Vet/Admin).

Despliegue en Render

    Build command: npm install && npm run build

    Pre-deploy command: npx prisma migrate deploy

    Start command: npm start

    Variables obligatorias: DATABASE_URL, JWT_SECRET y FRONTEND_URL. Configurar NODE_ENV=production para aplicar CORS de producción. FRONTEND_URL admite varios orígenes separados por coma; el primero se usa para formar enlaces de restablecimiento.

    BREVO_API_KEY y EMAIL_FROM (correo remitente verificado en Brevo) habilitan correos transaccionales por HTTPS, incluidos los enlaces de recuperación. Si falta alguna, el envío se omite con un aviso en consola. PORT lo proporciona Render y el servidor escucha en 0.0.0.0.