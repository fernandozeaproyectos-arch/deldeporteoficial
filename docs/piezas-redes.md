# Piezas gráficas: redes sociales y web

Reglas únicas para todas las competiciones, tanto para Instagram y Facebook como para las imágenes
que visten la web (portadas anchas de notas y de Analytics, que salen de las mismas plantillas). El código vive en `src/lib/ig-cards.ts`
(diseño), `src/lib/ig-cards.server.ts` y `src/lib/ig-data-cards.server.ts` (qué se publica)
y `src/lib/football-photos.server.ts` (fotos).

## Qué se publica
1. Notas de las prioridades y exclusivas de corresponsales.
2. Si no hay, piezas de Analytics: previa del partido, ficha del equipo, carrera por el título,
   descenso, goleadores y resultados. Siempre de los equipos más ganadores y populares de cada liga.
3. Fuera de eso, solo última hora grande (contada por 3 medios o más). Nunca notas de servicio
   (horarios, dónde ver, alineaciones, previas escritas).

## Imagen
- **Protagonista delante:** la figura del equipo, o en un ranking la del número uno.
  Retrato con la camiseta de su club, con gesto de fuerza o alegría. Nunca caído, lesionado,
  con su selección o una foto de grada.
- **Estadio detrás:** el del protagonista, lleno y encuadrado en gradas y césped, desenfocado y
  oscurecido cuando hay jugadores encima.
- En la previa van jugadores solo si hay de los dos equipos; si no, estadio del local.
- Sin foto libre, estadio nocturno ilustrado (arte propio). Fotos con licencia libre, crédito
  en el pie y al menos 1000 px en el lado corto.

## Diseño
- Escudos grandes, sin placas blancas, junto al nombre del club.
- Logotipo de la competición como marca de agua en la esquina; DelDeporte pequeño en la otra.
- Datos de Analytics en barras enfrentadas, cifras grandes; el mejor en dorado.
- Horario discreto: Madrid, L.A., CDMX, NY y Buenos Aires.
- Poco texto, legible en el móvil; en historias, nada en las franjas que tapa Instagram.
