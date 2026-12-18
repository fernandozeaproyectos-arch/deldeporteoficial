# Fase 01 · Seguridad editorial

Implementación local sobre `ec52ad18c4c3b8f93d01e24feaa0ee703f55706a`. Falta validar la configuración de un entorno Supabase independiente antes de considerar la fase aprobada. Sin cuentas reales, entregas remotas ni autorización de despliegue.

## Límites de confianza

- El middleware verifica el token y obtiene el sujeto. Los permisos se leen de `user_roles` para cada operación. Los componentes de administración y las herramientas MCP comparten la matriz de `editorial-access.ts`.
- Un colaborador usa las RPC `my_submissions` y `save_submission`. Esta última acepta únicamente campos editoriales y la intención de enviar a revisión. La primera escritura genera un borrador. Se impide mezclar privilegios de colaborador con el equipo interno. No hay interfaz de alta de colaboradores.
- La lista pública sólo devuelve campos permitidos. La lectura privada del CMS sigue habilitada para el equipo interno, incluidos redactores y fotógrafos. Sólo administración gestiona roles mediante el servidor. Sólo editores y administradores publican y usan Instagram. Los fotógrafos conservan lectura y carga de imágenes. Para el bucket de artículos se exige prefijo propio al insertar y permiso de editor para sustituir o borrar.
- El editor actualiza con el cliente de la sesión, sujeto a RLS. El trigger registra creador, editor y aprobación al publicar o programar. La firma y el autor se conservan hasta una reasignación explícita, con motivo e historial en `app_private.author_changes`. No se infiere la autoría de artículos históricos.
- Los originales se excluyen de trabajos de mantenimiento y difusión automática. El trigger también bloquea su alteración por `service_role`. El programador SQL sigue pudiendo publicar un artículo ya aprobado. Los administradores de PostgreSQL y funciones con privilegios del propietario requieren auditoría separada.
- Las migraciones se ordenan por prefijo. El alta del valor del enum debe confirmarse en una transacción anterior a su uso. El origen nulo conserva la incertidumbre histórica. La corrección automática de noticias en revisión se limita a nuevas entradas automatizadas.
- El envío manual a Instagram requiere una decisión editorial explícita. Los hooks editoriales y de Instagram requieren la credencial privada del programador existente. Antes de cualquier activación hay que revisar los llamadores de refresh-images, reprocess-articles, reprocess-ig-covers, sync-instagram, refresh-ig-token y publish-instagram. Las llamadas antiguas sin autenticación devolverían 401. No se cambiaron tareas remotas ni secretos.

## Validación reproducible

Usar una copia sin archivos de entorno ni credenciales. Se utilizó Bun 1.4.5 con bun.lock congelado. El lock de npm ya divergía en el commit inicial. Vitest 5.1.2 se ejecutó desde herramientas externas con envDir desactivado y el alias @ apuntando a src.

- Pruebas Bun sin cargar .env, separando el archivo de integración para aislar los mocks.
- Tres suites Vitest existentes, news-capture, news-spanish-language y post-ai-validation.
- PostgreSQL real en memoria mediante PGlite. El archivo editorial-db.test.mjs crea roles, tablas parciales y una función local que simula auth.uid(). Carga las políticas editoriales de agosto y la función histórica del programador, después ambas migraciones nuevas. No utiliza conexiones externas.
- La prueba de integración usa sustitutos de los adaptadores de TanStack, Supabase y MCP. Las pruebas de rutas verifican carga y metadatos con datos simulados. No ejercitan redes externas, navegadores ni transmisión en vivo.
- La compilación se ejecuta con Vite en una copia temporal sin .env. El modelo de permisos se debe validar adicionalmente a través de PostgREST, Auth, Storage y llamadas OAuth antes de habilitar cuentas.

```sh
bun --no-env-file install --frozen-lockfile --ignore-scripts
bun --no-env-file test $(grep -l bun:test tests/*.ts | grep -v editorial-integration)
bun --no-env-file test tests/editorial-integration.test.ts
node --test tests/editorial-db.test.mjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/vite build
```

## Antes de continuar

1. Comparar en un entorno autorizado las columnas, grants, roles, propietarios de funciones, políticas permisivas y restrictivas, triggers y cron de ambos sistemas de migración. No se comprobó el estado instalado. No aplicar a ciegas el SQL consolidado.
2. Confirmar la autenticación de los trabajos programados y permisos de almacenamiento con clientes reales aislados. Probar cuentas distintas, cierre de sesión, publicación programada y revisiones concurrentes. No usar destinatarios reales de Instagram.
3. Revisar muestras históricas de HTML enriquecido e imágenes. El filtro de HTML elimina estilos y elementos incrustados no permitidos. La validación de encabezado de imagen no es un análisis completo de archivos.
4. Confirmar en GitHub y Lovable los disparadores de sincronización y despliegue. No hay workflow de GitHub Actions declarado en la copia. La configuración Nitro de compilación no demuestra el destino productivo.
5. Mantener pendiente el alta de colaboradores hasta autorización separada. No iniciar perfiles, invitaciones ni proyectos en esta fase.

## Reversión

En la rama local, revertir el commit de esta fase mediante git revert y repetir las pruebas. La base PGlite se descarta al cerrar el proceso. No hay cambios en una base persistente que revertir. En un futuro ensayo aislado tomar una instantánea previa, conservar el historial de firmas y restaurar la instantánea junto al código compatible si falla una validación. Una reversión de Git no elimina columnas ni deshace cambios de enum en PostgreSQL.
