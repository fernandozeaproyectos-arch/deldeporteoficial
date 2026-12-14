# Comprobación antes de publicar

Base de la propuesta del 14 de diciembre de 2026 en work, 27fafea. Sin migraciones. Conservar el informe de audiencia y la muestra de revisión en el espacio privado de dirección.

1. Comparar con work antes de integrar. Compilar con npm run build y comprobar TypeScript. Ejecutar las pruebas Bun, las suites Vitest, la matriz local de postulaciones y node --test tests/editorial-db.test.mjs. No ejecutar scripts que escriban en producción.
2. Validar /sitemap.xml, /sitemap-pages.xml, /news-sitemap.xml y /video-sitemap.xml. Comprobar HTTP, XML, fechas y las URL de dos noticias. Las primeras cuatro páginas de archivo mantienen su URL. La quinta se anuncia como /archivo-sitemap/5.xml cuando haya más de 4.000 publicaciones. Revisar el límite de 250 historias recientes del directorio y segmentar el mapa audiovisual antes de agotarlo.
3. Verificar /admin y /mi-redaccion con X-Robots-Tag, /buscar y Talento cerrado con noindex, /categoria/futbol?pagina=2 con canonical propia y /media-kit con 301. Probar que una foto o video sin aprobar permanece privado. Revisar HTML sin JavaScript, reproductor, JSON-LD, perfil, proyecto, directorio, portada y firma.
4. El panel de crecimiento solo se consulta al abrirlo como administrador. Validar los conteos con datos publicados. Conectar fuentes externas únicamente con autorización y credenciales de lectura. La presencia de una etiqueta no verifica la propiedad.
5. Antes de abrir Talento confirmar cierre inclusivo UTC, permisos de los responsables, aviso y eliminación efectiva a 180 días. Revisar las cinco ubicaciones en /admin/talento. Al cerrar, confirmar exclusión y rechazo de nuevas solicitudes. Conservar los datos sujetos al plazo.
6. El motor RSS sigue programado cada media hora. El umbral del 70 % de secuencias de diez palabras con un mínimo de 80 palabras es una señal editorial propia. No representa una regla de Google. Comparar los motivos de revisión con las fuentes antes de publicar. Revisar volumen útil y cobertura fotográfica. El adelanto de los límites para iniciar tareas no cancela operaciones en marcha.
7. Después de la autorización, revisar dos ciclos consecutivos y la siguiente ventana social sin disparar manualmente. Repetir a 24 y 72 horas. Diferenciar cierre conciliado de cierre natural, contrastar con artículos y revisar si hay más retenciones por licencia o similitud. Comparar en ventanas equivalentes sin confundir el total de altas de RSS con el subconjunto etiquetado como automatizado. Verificar fotos servidas e identificadores de Instagram. Si hay degradación, revertir la propuesta con git revert sin reescribir work ni tocar registros ya publicados.

Consultas de comprobación de solo lectura para el administrador autorizado

```sql
select started_at, finished_at, outcome, published
from news_run_log order by started_at desc limit 48;

select status, content_origin, image_status, count(*)
from articles where published_at >= now() - interval '24 hours'
group by 1,2,3;

select status, count(*), count(distinct article_id), count(ig_media_id), max(posted_at)
from ig_posts where posted_at >= now() - interval '24 hours' group by 1;
```

La última consulta solo cubre filas con hora de publicación. Revisar por separado en el panel los errores sin fecha. No exportar contraseñas, notas de candidatos ni enlaces de almacenamiento firmados.
