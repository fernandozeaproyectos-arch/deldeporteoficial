## Historias como selección editorial (20 de diciembre)
- [x] Tema opcional de Historias por noticia, 17 heredadas recategorizadas, 5 seleccionadas, página /categoria/historias, bloque de portada y selector del editor; sin publicar.
- [ ] Decidir si corresponsales y el motor RSS dejan de usar la categoría anterior «historias» (hoy sin cambios, por alcance).

## Pie institucional y estándares editoriales (20 de diciembre)
- [x] Simplificar el pie a tres columnas y añadir la página de acceso a las cuatro políticas originales.
- [x] Verificar sitemap, 39 pruebas, compilación y navegación en 1280, 768 y 390 px; sin publicar.

# API pública para la app DelDeporte
- [x] Definir rutas GET con CORS para documentación, noticias, búsqueda, detalle, partidos, posiciones y lectura del chat.
- [x] Verificar 17 pruebas relacionadas, respuestas reales con CORS, exclusión de campos privados y rechazo 405 de escritura; portada y detalle existentes cargan.

## Cierre de permisos diferido (pendiente del deploy del dueño)

- [ ] Tras publicar 8f06ff8, aplicar con la herramienta de migraciones, en este orden, las tres sentencias marcadas `DIFERIDO` en `drizzle/migrations/0012_editorial_security.sql` (REVOKE ALL y GRANT de columnas sobre `public.articles`) y en `0014_public_cover_status.sql` (GRANT de `image_status`).
- [ ] No activar perfiles de corresponsales ni enviar invitaciones hasta ese cierre.

# Roadmap

## Miniaturas sociales y portadas pertinentes (1 de diciembre)
- [x] Preparar la imagen elegida a 1200×630 y comprobar sus etiquetas sociales y descarga en vista previa.
- [x] Rechazar promociones de ViX y retirar 18 portadas ajenas; quedaron encoladas para reparación con imágenes de la fuente original.
- [x] Ejecutar 28 pruebas y revisar la portada y la noticia de Chivas sin errores; la imagen ajena ya no aparece.
- [x] Confirmar en deldeporte.com las etiquetas Open Graph/Twitter y el JPEG ligero de 1200×630; restaurar Chivas con la foto correcta de TUDN.
- [x] Ejecutar el mantenimiento privado: 17 portadas promocionales permanecen ocultas (0 visibles) mientras el ciclo busca fotografías válidas de sus fuentes.

## Publicación verificada y migración 0009 (7 de noviembre)
- [x] Aplicar 0009 mediante conexión administrada; historial y sports_api_reserve sin cupos internos verificados, acceso sólo de servicio.
- [x] Solicitar despliegue de work; corregir una noticia de hoy con atribución a AS, pasar controles de calidad/originalidad y confirmar su página pública HTTP 200: /noticia/jon-rahm-abu-dabi-ventaja-mcilroy-7-noviembre-2026. Cron activo cada 30 minutos; 45 pruebas aprobadas, sin activar IA en el motor.

## Despliegue RSS sin cupos (7 de noviembre)
- [x] Aplicar pendientes hasta 0007 en orden; historial consistente, funciones privadas verificadas y trigger de cupos retirado.
- [x] Solicitar despliegue y ejecutar petición privada del cron; sitio HTTP 200 y 31 pruebas aprobadas.
- [x] Confirmar cron activo cada 30 minutos, sin cupos; 0007 aplicada y metadatos de funciones regenerados.
- [ ] Confirmar finalización del ciclo y publicaciones: petición 12527 agotó 180000 ms; registro f55a476a sigue running, sin publicaciones confirmadas del 7 de noviembre. Bloqueado por la ejecución que no terminó dentro del tiempo disponible.

## Noticias exclusivamente en español
- [x] Bloquear titulares, entradillas y cuerpos en inglés y sustituir fuentes inglesas por alternativas españolas verificadas, sin IA; despliegue solicitado.
- [x] Probar filtros (80 pruebas aprobadas) y un ciclo real: 49 candidatos, cero llamadas de IA, cero publicaciones y cinco notas retenidas por calidad/originalidad.

## Motor RSS sin IA
- [x] Verificar conexión administrada y cron: lectura correcta; 31 notas publicadas en 24 h; cron activo cada 30 minutos.
- [x] Aplicar migración de bloqueo de ciclos RSS, quitar llamadas de IA en ambos flujos, configurar objetivo general de 80 más seis cupos estelares y cron protegido cada 30 minutos, 24 h; 39 pruebas aprobadas y publicación solicitada.
- [x] Probar ciclo local real autorizado: 47 candidatos, cero llamadas de IA, cero publicaciones y siete notas retenidas por calidad/originalidad; no se relajaron esos controles.
- [x] Aplicar migraciones pendientes en orden: 0003 ya aplicada; 0004 aplicada con historial consistente, funciones verificadas y cron activo cada 30 minutos; permiso de servicio de reservas completado.
- [x] Ejecutar y verificar ciclo real del 7 de noviembre, 16:19:56–16:20:54 UTC: 17 candidatos, 0 publicaciones, 4 pendientes, 0 llamadas de IA, respuesta HTTP 200 sin error.
- [x] Confirmar una publicación nueva mediante corrección editorial verificada el 7 de noviembre a las 19:04 UTC: Jon Rahm llega al domingo en Abu Dabi con dos golpes de ventaja sobre McIlroy. Página pública comprobada; esto no demuestra publicaciones automáticas del motor ni una meta diaria.

## Lenguaje del chat
- [x] Añadir cánticos, alias variados y reacciones comprobadas a goles, resultados y calendario, priorizando equipos y ligas solicitados; seis pruebas aprobadas y mensajes nuevos verificados en pantalla (pendiente publicar).
- [x] Ajustar apodos, conversación informal y debate con posiciones comprobadas; probado sin IA y mensajes nuevos visibles en el chat.

## Isotipo oficial (octubre 2026)
- [x] Aplicar original adjunto en iconos y branding reducido existente, conservar logos completos legibles y verificar.
- [ ] Cambiar avatares externos de Instagram/TikTok: requiere actualización manual en cada cuenta; no se modifican desde el sitio.

- [x] Recuperar módulos del home con respaldo máximo de 14 días y corregir recomendaciones/nota de Real Madrid
- [x] Lo más importante recuperado, ventana América–Chivas, tope de 8 llamadas de IA y filtro de contenido visible

- [x] Corregir subida de imagen de portada (bucket + 20 MB + vista previa)
- [x] Corregir "Guardar"/"Publicar" en el panel: montar `<Toaster />`, validación previa y errores visibles
- [x] Editor WYSIWYG en la sección de publicar noticia (TipTap)
- [ ] Sustituir logotipos visibles por las versiones horizontal y vertical adjuntas
- [ ] Corregir la franja En vivo, el chat flotante y los enlaces vacíos
- [ ] Limpiar y validar titulares/extractos sin alterar contenido legítimo
- [ ] Retirar la declaración automática de originalidad
- [ ] Reducir y deduplicar las noticias de la portada
- [ ] Completar ajustes SEO, imágenes de respaldo y legibilidad solicitados
- [ ] Verificar escritorio, móvil, consola y funciones existentes

- [x] Recuperación editorial única 14–20 sep 2026 (sin notas publicables: 14–19 sin fuente verificable; 20 sin candidato que superara calidad)

## Captación y extracción (completado)
- [x] Registro de fuentes con RSS/índices comprobados y desactivación con motivo (ESPN desactivada: páginas 202 sin cuerpo).
- [x] Extracción por capas (JSON-LD, article, main, selectores, lectura limpia, resumen del feed) y limpieza de ruido.
- [x] Clasificación nota completa / nota breve con mínimo de hechos verificables.
- [x] Caché por prioridad con ETag/Last-Modified y no repetir URLs ya analizadas en 24 h.
- [x] Salud de fuentes en bitácora y tabla en el panel con alertas.
- [x] 111 pruebas con fixtures; captación real de prueba: 198 candidatos frescos, 40/40 aprovechables fuera de ESPN.
