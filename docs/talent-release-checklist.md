# Talent and correspondent release checklist
Do not merge, publish or migrate production before explicit authorization. Keep Lovable connected to work until after the real live coverage.
- Compare feature branch against latest work; reconcile changes without overwriting live/RSS/Instagram fixes.
- Regenerate TanStack route tree; install using repository lockfile; build, typecheck and run existing tests.
- Inspect directory/profile/project/live layouts on mobile and desktop, using authentic authorized images.
- Apply docs/pending-migrations/talent-program.sql only to isolated test DB first; regenerate Supabase types and register migration in the actual Drizzle workflow.
- Test anon and every non-admin role cannot list, edit or export applications or invoke private RPC; admin can.
- Test closed/default-disabled, expired, duplicate email, concurrent submissions, global hourly ceiling, invalid fields, consent, honeypot, CSV formula injection.
- Add per-client abuse protection using trusted runtime identity or challenge; global ceiling alone is insufficient and can deny legitimate users.
- Confirm all five placements toggle correctly; inspect landing headline, mobile layout, form feedback and privacy notice. Add retention/deletion procedure and review legal notice before accepting real data.
- Test selected candidate invitation workflow; currently links to existing correspondent admin, not automatic invitation.
- Verify existing public pages, navigation, ads, live activation/extension/end, RSS and Instagram without triggering real posts.
- Provide preview, test results, migration and rollback plan. No production changes without explicit approval.

## Revisión aislada del 13 de diciembre de 2026

La rama b19f408 contiene work 18597dc. La entrega se preparó en una rama local separada. Repetir la comparación y comprobar el siguiente número libre de Drizzle antes de integrar. Mantener cerrado hasta contar con aprobación expresa. No cambiar la conexión de Lovable durante la revisión.

### Validación reproducible

- Instalar con npm ci. Seroval y su complemento deben coincidir en 1.6.8, igual que en bun.lock. Ejecutar npm run build para regenerar el árbol, npx tsc --noEmit y npx drizzle-kit check. El cambio de tipos de Supabase se limitó a los objetos nuevos de la base de prueba.
- Ejecutar las pruebas con bun:test mediante Bun y las tres suites de Vitest por separado. Ejecutar node --test tests/editorial-db.test.mjs con PGlite. El archivo tests/talent.test.ts cubre campos, consentimiento, trampa, roles, fechas, fórmulas de CSV y verificación de envío. Ejecutar bun tests/talent-handlers.local.ts en proceso aparte para comprobar las funciones con sesión y cliente simulados.
- Solo en un clúster PostgreSQL NUEVO y desechable en loopback, con pg disponible, crear bases vacías talent_lab_disposable y rss_lab_disposable. Ejecutar node tests/talent.local.cjs PUERTO y node tests/rss-lease.local.cjs PUERTO. Se crean roles y tablas locales. Descartar el clúster al terminar. Se probaron denegaciones de lectura, cambio y ejecución, concurrencia, duplicados, consentimiento, cierre, vencimiento y recuperación del cupo.
- En Chromium a 390 y 1440 px se probaron las vistas editoriales, el directo simulado y el flujo de candidatura, selección, CSV y preparación de invitación. El simulador sustituye persistencia y servicios externos. Menús, publicidad, noticias y redes no se validaron con tráfico de producción. No confundir la simulación con una invitación válida.

### Operación y privacidad

- En /admin/talento, solo administración configura el título, las cinco ubicaciones y la fecha de cierre, inclusiva según UTC. Desmarcar todas las ubicaciones oculta la promoción. Para cerrar también /talento desactivar la convocatoria. La base valida el cierre en cada envío.
- Solo mayores de edad con consentimiento. Antes de abrir, validar el aviso, responsable, buzón privacidad@deldeporte.com, transferencias aplicables y plazo propuesto de 180 días con la persona responsable de privacidad. No se ha realizado una aprobación jurídica.
- Una prueba de trabajo firmada por el servidor dura diez minutos y se vincula al correo y a una cookie segura HttpOnly. El servidor necesita HTTPS y su clave privada habitual, nunca en VITE. La base limita a tres intentos por identificador de navegador y 60 altas por hora. Cambiar de navegador o borrar cookies puede eludir el primer límite. No se usa la IP declarada por el visitante. Los intentos de más de una hora se purgan al recibir otro envío habilitado.
- Solo se muestran las últimas 500 solicitudes. Exportar vuelve a comprobar permisos y toma las filas filtradas. Custodiar el CSV como información personal. Una candidatura seleccionada no crea una cuenta. Abrir Preparar invitación en Corresponsales, crear o elegir el perfil sin cuenta, comprobar el correo, generar el enlace y compartirlo en privado. Marcar Incorporado tras confirmar el acceso.
- Revisión diaria manual por administración autorizada. Comprobar en un canal seguro las solicitudes de supresión y localizar por UUID. Revisar primero el número de filas. En una transacción restringida borrar únicamente la fila verificada o las filas con created_at anterior a now() menos 180 días. Comprobar el número afectado antes de confirmar. Eliminar también exportaciones y copias de trabajo. Registrar fecha y número sin datos personales. Respetar la rotación de respaldos y repetir bajas tras restauraciones. Purgar intentos de más de una hora al cerrar. No hay tarea programada nueva.

### Lanzamiento y reversión, pendientes de autorización

1. Confirmar respaldo recuperable y referencia anterior del código. Aplicar una sola vez la migración 0024_talent_program por el flujo de Drizzle. El SQL de docs es la copia transaccional para laboratorio, nunca ejecutar ambos en el mismo entorno.
2. Verificar el estado desactivado, privilegios y acceso de administración. Desplegar el código aprobado. Revisar navegación, anuncios, páginas públicas y estado del siguiente ciclo normal de noticias, RSS, imágenes e Instagram en solo lectura. No provocar publicaciones. Abrir el programa solo con aviso y plazo confirmados.
3. Para contener incidencias desactivar la convocatoria, confirmar rechazo desde la base y revertir el código a la referencia anterior. Conservar tablas privadas y registro de migración. No borrar candidatos ni restaurar toda la base sobre las noticias recientes. Si se requiere retirar objetos, preparar una migración compensatoria revisada después de proteger los datos y comprobar dependencias.
