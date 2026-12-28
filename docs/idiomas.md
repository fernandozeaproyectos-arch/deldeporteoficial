# DelDeporte.com en español, inglés y portugués: diagnóstico y avance

27 de diciembre de 2026. Nada de esto está publicado. Costo adicional: $0.

## 1. Estado del repositorio
- Producción es la rama `work`. El trabajo está en la rama local `feature/idiomas`, con punto de recuperación `recuperacion-antes-idiomas`.
- El sitio no tenía ningún sistema de idiomas: los textos estaban escritos en español dentro de cada pantalla.
- La base tiene 91 migraciones. Esta fase no necesita ninguna.

## 2. Arquitectura
- Una sola aplicación, un servidor y una base. El idioma sale de la dirección: sin prefijo (español), `/en` y `/pt-br`.
- Las direcciones españolas no cambian. Las otras se traducen: `/en/clubs`, `/en/players/...`, `/pt-br/jogadores/...`.
- 1.473 textos por idioma guardados en el código. Cada visitante descarga solo su idioma (unos 48 KB); el español no descarga nada extra.
- Una prueba automática falla si aparece un texto nuevo sin traducir.

## 3. Qué se reutiliza
Las mismas pantallas, datos deportivos, cálculos, Analytics, perfiles, buscador, tarjetas para compartir y tema claro/oscuro. Los datos se consultan una sola vez para los tres idiomas.

## 4. Alternativas para traducir noticias

| Opción | Costo | Calidad | Conclusión |
|---|---|---|---|
| A. Motor editorial actual | $0 | No aplica | No sirve: el motor trabaja con reglas y no usa IA, no puede traducir |
| B. Lotes con Claude Code | Incluido en la suscripción, consume su límite de uso | Alta, con revisión | La mejor para empezar, solo con notas propias. No es automática |
| C. Motor libre (LibreTranslate, Argos) | El programa es gratis, pero necesita un equipo encendido | Media, falla en jerga deportiva | Posible en tu computadora; no cabe en el servidor actual |
| D. Niveles gratuitos de servicios externos | $0 hasta un tope; algunos piden tarjeta | Alta | Descartada por ahora: riesgo de cobro. Sus límites deben confirmarse antes de elegirla |

**Volumen estimado:** 15 notas diarias en dos idiomas son unos 2,7 millones de caracteres al mes (suponiendo 3.000 por nota).

**Derechos:** la mayoría de las notas automáticas parte de medios externos. Traducirlas crea una obra derivada, y tu brief lo prohíbe sin permiso. Por eso propongo empezar por corresponsales, El Kelbys y notas propias.

**Política de IA:** `/politica-ia` dice que las noticias se hacen sin IA. Si se traducen con IA, hay que actualizarla antes.

## 5. Costos actuales identificados
Lovable y su base de datos, y API-Sports en plan gratuito. YouTube y las fuentes abiertas no generan cobro. La generación de noticias consume 0 tokens. No tengo acceso a tus facturas, así que no puedo dar importes.

## 6. Posibles aumentos de consumo
- Más visitas y más rastreo de Google sobre 142 páginas nuevas (71 por idioma). Usan los mismos datos guardados.
- No hay llamadas nuevas a API-Sports, YouTube ni IA.

## 7. Cómo se mantiene en $0
Textos en el código, sin traducción por visita, sin servicios nuevos. Las traducciones de notas se harían una vez y se guardarían, con una huella que avisa cuando el original cambia.

## 8. Plan

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Arquitectura, interfaz, selector, páginas institucionales, Media Kit, buscadores, temas | Terminada en local |
| 2 | Analytics, clubes, jugadores, en vivo, resultados, calendario, posiciones | Terminada en local |
| 3 | Noticias en tres idiomas y panel de traducciones | Tabla preparada y probada en una base temporal; no aplicada. El panel no está construido porque depende de ella |
| 4 | Brasil y optimización | Evaluado, sin activar |

**Brasil:** hay calendario abierto y gratuito del Brasileirão 2026 (380 partidos, 277 con marcador), pero sus resultados llegan solo al 20 de septiembre. La tabla del Brasileirão ya está contemplada en nuestra carga actual. Serie B, Copa do Brasil y clubes requieren comprobar primero tu plan de API-Sports.

## 9. Vista previa del selector
- `selector-escritorio.png`
- `selector-movil.png`

## 10. Riesgos y medidas

| Riesgo | Medida |
|---|---|
| Afectar el posicionamiento español | Se compararon 28 páginas antes y después: solo se añadieron el selector y las etiquetas de idioma |
| Páginas a medias en Google | Portada, noticias y videos en inglés y portugués llevan aviso y no se indexan |
| Mezcla de idiomas entre visitantes | Probado con 30 peticiones simultáneas |
| Textos legales | La traducción avisa que el original es el español. Conviene revisión legal |
| Naturalidad | Traducción hecha por Claude; recomiendo que la lea una persona nativa de cada idioma |

## Pruebas
- Idiomas, enlaces, selector y buscadores: 447 comprobaciones. Quedó sin verificar en local el índice general de mapas del sitio, porque la base de prueba no lo atiende; se comprueba al publicar.
- Ancho del encabezado: 30 de 30, de 320 a 430 px en los tres idiomas. Aquí se encontró y corrigió un desborde en teléfonos de 360 a 389 px.
- Lo anterior del sitio: temas, compartir, clubes, perfiles, Fútbol, Tenis, autor y buscador, sin fallos.
- Unitarias: 687 bien y 1 fallo, que ya existía antes de este trabajo.
- TypeScript y compilación sin errores.

## Noticias traducidas

- Sólo noticias propias (`is_original`, o `content_origin` correspondent/newsroom). El servidor rechaza las que parten de medios externos.
- Tabla `article_translations` (`docs/pending-migrations/article-translations.sql`, pendiente de autorización). Sin ella el sitio sigue en español y el panel lo explica.
- La tabla no tiene acceso público: lee y escribe el servidor. Los listados piden los titulares de un idioma una vez por minuto (`useLocalStories`).
- Panel `/admin/traducciones` (administrador y editor): corregir, publicar y retirar. Los lotes (JSON) se publican solos si cifras, enlaces y formato coinciden con el original; si no, quedan por aprobar. Nunca pisan una traducción publicada ni republican una retirada.
- `source_hash` marca como desactualizada la traducción cuyo original cambió.
- Con menos de 60 palabras se puede leer, pero lleva `noindex` y no entra en hreflang ni en los mapas.
