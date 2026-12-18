# Gestión editorial delegada

La rama parte de Talento 2027 (6e66cbc). La demostración local se abre desde demo/studio.html?admin&gestion con la configuración de demo/studio.config.mjs. Los archivos, estados y directos de la simulación viven en memoria y se pierden al recargar. Utilizar material de prueba.

## Operación

1. Entrar con la cuenta de administración. Abrir Corresponsales y elegir Gestionar contenido junto al nombre. Verificar el indicador de firma y ciudad. El selector permite cambiar de redacción. Guardar antes de salir.
2. Elegir formato. Para una galería, elegir Fotografía, portada y hasta once fotos adicionales. Para importar, pegar un enlace público compatible. Los enlaces y metadatos no conceden derechos ni acceso a cuentas. Confirmar la autorización del corresponsal en cada envío.
3. Revisar el proyecto y la categoría. Guardar el borrador, publicar o seleccionar una fecha futura en la hora del navegador y pulsar Programar. El programador habitual procesa las entregas aprobadas cada minuto. Volver a borrador cancela la programación. Una edición de una publicación visible actualiza la misma pieza.
4. En vivo muestra una emisión externa ya iniciada. Seleccionar la cuenta, confirmar y activar. La ampliación agrega 30 minutos. Finalizar retira la cobertura de DelDeporte. Las cuentas oficiales requieren permisos configurados. No se inicia ni se detiene la emisión externa.
5. El listado conserva el límite de 250 entregas recientes por perfil. Los perfiles privados solo permiten borradores. Los directos se gestionan con sus controles específicos. El material archivado permanece fuera del flujo de edición.

## Seguridad y despliegue pendiente

El actor procede de la sesión autenticada. La vía delegada exige administración en el servidor y en PostgreSQL. La firma se deriva del perfil al crear y se conserva al editar. Cada operación lleva un identificador para reintentos y las ediciones verifican versión. Los adjuntos pertenecen al usuario que sube o al mismo artículo. La galería se publica por el endpoint de medios con comprobación de artículo publicado, aprobado y archivo seleccionado.

No integrar ni migrar sin autorización. Antes del lanzamiento comprobar respaldo recuperable, versión de work y definiciones de quick_dispatch en public y app_private. La migración supabase/migrations/20261213000300_delegated_dispatch.sql depende de direct_dispatch y autonomous_live. Aplicar una sola vez en transacción antes de habilitar la interfaz. No modifica el programador ni requiere credenciales nuevas. Verificar en el entorno autorizado los enlaces firmados, subida reanudable y ejecución de una programación. El registro privado app_private.delegated_history contiene actor, autor, perfil, artículo, operación, instante y versiones anterior y resultante. El historial de directos sigue en live_history. No conceder lectura pública de estos registros.

Para revertir, volver al código precedente, restablecer la versión privada de quick_dispatch de 20261212000800 en app_private y la pública de 20261212000900, conservando permisos, datos e historial. Revisar las programaciones pendientes antes de revertir. No repetir los scripts históricos completos ni eliminar archivos.

Pruebas locales con node --test tests/editorial-db.test.mjs sobre PGlite desechable, Bun, Vitest, TypeScript y compilación de producción. El simulador no usa sesiones de producción ni realiza envíos.
