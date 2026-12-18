# Motor editorial RSS: redacción completa sin modelos

La lista original se conserva en `prioridades-editoriales-original.txt`.
La instrucción vigente exige **publicación continua sin cuota diaria ni cupo por media hora**, ciclos cada 30 minutos, eliminación de la IA y redacción completa de extensión variable.

## Redacción

- Recopilar RSS/Atom y recuperar los artículos de origen cuando sea posible. Conservar los párrafos relevantes completos en lugar de seleccionar ocho o diez. Mantener límites técnicos de tamaño de respuesta para evitar documentos anómalos.
- Identificar hechos, protagonistas, cifras, fechas, lugares, contexto y próximos pasos. Reconstruir relaciones explícitas mediante reglas propias. No inventar datos, declaraciones, resultados ni análisis tácticos.
- Desarrollar el hecho principal y todos los detalles, antecedentes y consecuencias relevantes que respalde el material disponible. **No limitar las noticias a tres párrafos**, ni truncar el cuerpo para ajustarlo a una longitud fija. Tres párrafos informativos son un mínimo, no una plantilla cerrada.
- Conservar estadísticas diferentes aunque compartan protagonistas y vocabulario. Sólo eliminar duplicados reales; dos cifras diferentes no son el mismo hecho. Excluir navegación, anuncios, opiniones no atribuidas y otras noticias ajenas al tema.
- No alargar artificialmente material escaso: sin hechos suficientes no se genera una noticia completa. La extensión depende de la evidencia, no de una cuota de palabras.
- Conservar atribución y enlace original. Sólo aceptar citas breves que existan en la fuente y estén atribuidas. El texto propio no puede consistir en frases largas copiadas. Compartir nombres, resultados o cifras no equivale por sí solo a copiar redacción.
- Mantener tono profesional, respetuoso y constructivo. Informar también derrotas, lesiones, sanciones y errores sin alterar su sentido. No redactar opiniones automáticas.
- Usar fotografías originales acreditadas y exclusivas de cada noticia. Si no hay una fotografía distinta verificable, la nota queda en revisión; no se generan imágenes ni se reutilizan respaldos por categoría.

Se eliminaron los clientes de proveedores de modelos, sus presupuestos de llamadas y el ampliador de imágenes. Los contadores históricos de la base de datos permanecen en cero para conservar compatibilidad de auditoría.

## Actualidad y prioridades

El ranking de 32 niveles está en `editorial-policy.ts`. Champions, América, Chivas, Real Madrid y Barcelona encabezan la cobertura habitual. El fútbol femenil ocupa el nivel 24.

Los retiros de figuras, fichajes históricos, récords mundiales y anuncios trascendentes pueden recibir prioridad extraordinaria. La clasificación de impacto no acredita la noticia: exige fuente oficial o corroboración verificada. Los ejemplos de las pruebas son hipotéticos, no noticias confirmadas.

Sólo se consideran noticias con fecha original de las últimas 24 horas. Se comprueban vigencia del evento, duplicados, deporte, integridad de la redacción y calidad. No se cambia una fecha desconocida por la fecha actual.

## Agenda y continuidad

`editorial-agenda.ts` cruza el calendario local de las próximas/últimas 24 horas con la cobertura publicada de los equipos prioritarios y Champions. Identifica huecos de previa, resultado, análisis, figuras, claves y consecuencias, sin fabricar seis versiones de un mismo hecho.

Cada turno dispone de candidatos de reserva, hasta cuatro por plaza. Si un borrador falla, se prueba el siguiente. Una vez cubierto el turno, los restantes quedan disponibles para otro ciclo. La bitácora registra el motivo de cada decisión.

## Publicación continua sin cuotas

El cron funciona cada 30 minutos, todos los días. Cada ejecución publica los candidatos válidos que procesa, sin detenerse al llegar a dos, 80 ni a otra cifra de publicaciones. Las fuentes se consultan por tandas para controlar el trabajo de red; esta organización técnica no establece un cupo diario o por turno.

Las noticias se extraen, redactan y validan una a una, de modo que una nota válida puede publicarse antes de terminar de preparar las siguientes. Se mantienen los 32 niveles editoriales, la prioridad extraordinaria y la detección de duplicados. Los pesos temáticos sólo ordenan candidatos; no reservan ni limitan espacios.

## Activación en producción

Aplicar las migraciones pendientes del diario de Drizzle hasta `drizzle/migrations/0007_rss_unlimited_publication.sql` y desplegar el código de la rama `work` mediante Lovable. No repetir manualmente migraciones ya aplicadas.

Las migraciones iniciales agregan los géneros y secciones. La migración vigente `0007_rss_unlimited_publication.sql` elimina los cupos y su trigger, y conserva una reserva privada de ejecución con propietario, renovación y liberación segura. Conserva el destino y las cabeceras del cron más reciente activo de `generate-news`, fija `*/30 * * * *` y desactiva duplicados. Si no existe cron, falla explícitamente para configurar su destino.

El acceso del servidor a la base de Lovable Cloud y la conectividad con las fuentes deben funcionar en producción. Las credenciales administradas por Lovable no se presuponen disponibles en Codex. No se han aplicado estas migraciones ni confirmado publicaciones en producción desde este entorno.

## Validación

Pruebas del redactor, preservación de hechos tardíos en artículos largos, ausencia de recortes a diez párrafos, reconocimiento de datos, citas, originalidad, prioridades, horarios y agenda. Comprobación de tipos y compilación. La migración se comprobó localmente en PostgreSQL embebido con reservas, límites, permisos y actualización de cron.

## Ejecutar ahora

La migración está registrada en el diario de Drizzle que usa Lovable. Tras crear las funciones y actualizar el cron, encola un ciclo inmediato reutilizando la petición privada existente cuando contiene Authorization Bearer. No muestra ni exporta credenciales. Si faltan esas cabeceras, registra un aviso y conserva la programación para corregirla en la plataforma.

El panel editorial incluye **Publicar noticias RSS ahora**. Sólo administradores y editores pueden ejecutarlo. Usa en el servidor la credencial privada existente y el mismo publicador, conservando autenticación, reserva del ciclo y verificaciones, sin cupos de publicación. Muestra los títulos y enlaces realmente guardados como publicados, o el motivo por el que no hubo publicaciones.

## Recuperación y diagnóstico

Aplicar la migración pendiente `0007_rss_unlimited_publication.sql` siguiendo el diario de Drizzle. Desactiva los antiguos límites en base de datos y solicita un ciclo con la petición privada existente. La publicación sigue protegida por autenticación y por un lease exclusivo; no se permiten dos procesos simultáneos, y un proceso antiguo no puede liberar la reserva de otro.

Los candidatos cuya URL corresponde a una revisión de Redacción DelDeporte se vuelven a extraer y validar. Se actualiza la misma fila y el mismo slug; una noticia publicada, archivada o perteneciente a otro autor no se sobrescribe. Se comprueban estado, autor y versión para conservar cambios editoriales concurrentes. No se publican pendientes sólo por estar en revisión.

El panel y el editor muestran los motivos almacenados en cada noticia. Los registros grandes conservan JSON válido y priorizan las causas editoriales. “Descartes registrados hoy” cuenta descartes de candidatos por ciclo, no noticias únicas ni necesariamente errores graves.

## Evitar que el ciclo agote la respuesta HTTP

La captación deja pasar primero los candidatos RSS directos: no espera a completar búsquedas de respaldo cuando ya hay material elegible. Las páginas de cada índice se consultan en paralelo, con cancelación compartida para la captación. Los buscadores también reciben esa cancelación y la resolución de agregadores tiene una espera máxima.

Cada ejecución deja de iniciar notas nuevas con margen para terminar de validar, guardar y cerrar su registro antes de la expiración HTTP. La nota en curso conserva todos sus párrafos; el margen no recorta contenidos ni impone un cupo de noticias. Las portadas tienen un tiempo de descarga compartido; si se agota sin encontrar una foto exclusiva, la noticia queda en revisión y el motor sigue con otras. Cada publicación actualiza inmediatamente el contador del registro. Estos cambios requieren desplegar el código actualizado de `work`; no añaden otra migración.


## Corrección antes de publicar

La instrucción vigente sustituye la liberación indiscriminada: las revisiones se vuelven a extraer de su fuente y se corrigen antes de pasar a publicadas. El ciclo sigue cada 30 minutos y continúa con otras noticias si una no se puede reparar; conserva el mismo artículo y slug. No se requieren migraciones nuevas.

La extracción conserva las listas, tablas y fichas de datos de la noticia. Los canales, plataformas, territorios, horarios y sedes no se eliminan por omitir el nombre del equipo. Se respetan las abreviaturas como «vs.» y las cifras decimales al separar oraciones; no se recorta el cuerpo por número de párrafos. Las notas que prometen información de transmisión deben conservar la hora y las opciones que realmente figuran en la fuente. La falta de datos se registra para revisión, sin completar con suposiciones. Se conserva la autorización previa del propietario para publicar con advertencias de coincidencias literales y extensión de citas; esas advertencias no se confunden con datos ausentes, frases cortadas o citas falsas, que sí requieren corrección.

Los videos declarados en el artículo se conservan sin volver a descargar sus archivos. YouTube y Vimeo se muestran con su reproductor, los archivos de video con controles y otros proveedores con enlace al origen. Los videos adicionales se guardan como referencias en el contenido y usan los mismos campos de video existentes; no cambian el género de la noticia ni exigen una tabla nueva.


## Portadas exclusivas y titulares completos

RSS y publicación manual del CMS comparten la reserva privada durante la verificación y el guardado. Se comparan las URLs canónicas, la huella SHA-256 de los archivos y las huellas visuales calculadas desde los píxeles, incluidas variantes de tamaño, compresión, reflejo y recortes centrales moderados. No se acepta como fotografía nueva una URL diferente del mismo archivo. Si una candidata está usada, se prueban las demás fotografías declaradas en la misma noticia y su RSS; no se sustituyen por imágenes de otra noticia.

Las huellas se conservan en el nombre del archivo propio y en una caché privada con prefijo `cover-fingerprint:` dentro del almacén existente. La auditoría recupera las fotos antiguas para compararlas; una comprobación visual pendiente no se interpreta como aprobación. No se necesita migración. El decodificador funciona en JavaScript sin módulos nativos y verifica JPEG/PNG; solicita esos formatos a los servidores que negocian el formato. Para WebP/AVIF se pide una versión JPEG de la misma fotografía al servicio de imágenes ya empleado por Open Graph e Instagram, sin recortarla ni buscar imágenes distintas. Si no puede obtenerse una versión verificable, se intenta otra candidata y la nota permanece en revisión. La comparación visual es conservadora, pero no garantiza reconocer cualquier edición imaginable de una imagen.

El ciclo revisa también las portadas genéricas, duplicadas o no verificables ya publicadas. Intenta corregirlas y, si no consigue una foto distinta, mueve esa noticia a revisión, conservando texto y fuente. No modifica su fecha de publicación ni su contenido al corregir sólo la portada. Las correcciones de metadatos comprueban la versión para no sobrescribir cambios concurrentes del editor. El navegador y Open Graph no recuperan el antiguo fondo genérico cuando falla una fotografía.

Las tarjetas, cabecera, destacados y buscador muestran el titular completo, con altura adaptable. El CMS conserva el título completo y no lo limita a 110 o 220 caracteres; las entradillas y metadatos continúan siendo campos separados. Un título que ya se guardó recortado no puede reconstruirse sólo cambiando el CSS: requiere volver a obtenerlo desde la fuente.


## Recuperación de portadas y eliminación de cajas vacías

Los archivos propios se solicitan desde el dominio actual, evitando que una vista previa dependa del dominio canónico en producción. Si una foto falla, el componente solicita la portada por ID de noticia al mismo endpoint. El servidor sólo consulta artículos publicados y recupera el archivo de almacenamiento o las URLs de fotografía original ya asignadas a ese artículo, usando su fuente como referente. No acepta una URL arbitraria del visitante, no busca fotos de otras notas y no vuelve a publicar artículos desde una petición pública.

Si hay una huella conocida, una copia recuperada debe coincidir con la huella del archivo asignado: una simple semejanza visual no basta para sustituir la imagen. Los errores no se almacenan en caché. Un fallo del archivo propio encola una reparación privada con prefijo `cover-repair:`; el ciclo RSS corrige la copia o deja la noticia en revisión bajo la reserva existente. Si también falla la caché de reparación, no se impide entregar una foto asignada que sí pudo recuperarse.

Los listados excluyen portadas nulas, institucionales o aún no listas. Una tarjeta que agota la recuperación se retira en lugar de mostrar un rectángulo gris; vuelve a poder mostrarse al actualizarse la URL de su portada. El destacado continúa con las demás noticias. Los candidatos en revisión conservan sus referencias de imagen para no perder la posibilidad de recuperarlas en el siguiente ciclo. No requiere migraciones.


## Autonomía del ciclo de media hora

La búsqueda y publicación de noticias nuevas tiene prioridad sobre el mantenimiento de imágenes antiguas. El registro de portadas se carga desde los metadatos y la caché en consultas paginadas; no descarga fotografías históricas ni hace una petición individual de caché por foto antes de comenzar a publicar.

La ausencia de una huella en caché no demuestra que una foto sea incorrecta: no retira una publicación ni bloquea por sí sola otras noticias. Se siguen rechazando las coincidencias de URL, archivo y huellas visuales conocidas. Las fotos antiguas se verifican en mantenimiento; sólo una portada ausente, genérica, rota o detectada como duplicada requiere corrección y revisión.

Las huellas pendientes y las reparaciones de portadas se procesan después de las noticias, con plazos cortos y sólo si queda margen. Sus fallos se registran para el próximo ciclo y no convierten publicaciones ya guardadas en una ejecución fallida. Las revisiones no desplazan a todas las noticias nuevas; se conserva la prioridad extraordinaria por impacto. El cron privado existente sigue programado cada 30 minutos, sin depender de visitas ni de pulsar un botón. No se añadieron migraciones ni un temporizador en el navegador.

Desde Codex no se ha podido verificar ni modificar el cron de producción: esta sesión no dispone de credenciales de Lovable Cloud ni de acceso de red a ese servicio. Los cambios del repositorio requieren el despliegue habitual antes de afectar al publicador de producción.


## Cobertura de Más deportes

El inicio incluye el bloque de Más deportes, además del acceso de menú y su página de categoría. La consulta principal se complementa con muestras recientes de todas las categorías y se eliminan IDs repetidos, de modo que el volumen de fútbol no expulse las otras secciones del conjunto de datos.

La regla anterior que movía noticias a revisión únicamente por carecer de huella fue retirada. La recuperación automática identifica exclusivamente su motivo interno exacto, comprueba la fotografía y no libera otras revisiones ni errores pendientes. Restaura la visibilidad sin cambiar el contenido, la categoría, el slug o la fecha original. Las noticias originalmente programadas vuelven a programadas; no se publican antes de tiempo. Las escrituras comprueban estado, motivo y versión para preservar cambios concurrentes del editor. No requiere migraciones.
