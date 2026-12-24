# DelDeporte · app móvil (MVP)

App gratuita para iOS y Android con una sola base de código: **Expo SDK 58, React Native 0.88, TypeScript y Expo Router**.
Lee únicamente la **API pública de solo lectura** de deldeporte.com: no tiene claves, no llama a proveedores deportivos y no toca la base de datos.

## Probarla en tu teléfono (Expo Go)

Necesitas Node 20 o superior en tu ordenador y la app **Expo Go** en el teléfono (App Store o Google Play).

```bash
git clone https://github.com/fernandozeaproyectos-arch/deldeporteoficial.git
cd deldeporteoficial
git checkout feature/app-movil
cd mobile
npm install
npx expo start
```

Escanea el código QR que aparece en la terminal: con la cámara en iPhone y desde Expo Go en Android. El teléfono y el ordenador deben estar en la misma red wifi. Si no lo están, usa `npx expo start --tunnel` (gratis; instala `@expo/ngrok` la primera vez).

## Pantallas

| Pestaña | Qué hace | Fuente de datos |
|---|---|---|
| Inicio | Partidos en juego o próximas 24 h, acceso a Analytics, videos de corresponsales y noticias con scroll infinito | `/api/public/articles`, `/football/fixtures?view=live`, `/correspondents` |
| Partidos | Calendario por día (deslizar para cambiar de fecha), filtros En vivo y Favoritos, filtro por liga y tablas de posiciones | `/football/fixtures?view=calendar&date=`, `/football/standings` |
| Detalle de partido | Marcador, estado, hora local, estadio, última actualización y análisis previo si es un partido próximo de una liga de Analytics | Lo anterior y `/analytics/football?fixture=` |
| Analytics | 10 ligas, ventana de 5/10/20 partidos, comparativa A vs B, forma, tendencia de goles, cara a cara y ranking | `/api/public/analytics/football` |
| Videos | Feed vertical: Desde Madrid con EL KELBYS, Corresponsales y Redacción. YouTube y TikTok con su reproductor oficial; archivos propios con el reproductor nativo | `/correspondents`, `/articles?type=video` |
| Perfil | Equipos favoritos (sin registro), preferencias de avisos y enlaces legales | `/football/standings` y almacenamiento local |

Comunes: tema claro y oscuro, esqueletos de carga, estados de error, vacío y sin conexión, caché local de 24 h, reintentos limitados (máximo 2), listas virtualizadas, *pull-to-refresh*, vibración ligera al tocar y animaciones que se detienen si el sistema pide reducir el movimiento.

## Cambios necesarios en la web

La app usa tres cosas que se añadieron en esta misma rama (`src/` del portal) y que **todavía no están en producción**:

- `GET /api/public/correspondents`: corresponsales visibles y sus piezas publicadas. Es lo mismo que ya muestra `/corresponsales`.
- `GET /api/public/football/fixtures?view=calendar&date=YYYY-MM-DD&tz=…`: los partidos de un día concreto.
- `GET /api/public/articles?type=video|live|galeria|podcast`; la lista ahora incluye `video_url`, `video_provider` e `is_live`.

Hasta que se publiquen en la web, la pestaña Videos y la tira de corresponsales de Inicio no tendrán datos, y en Partidos solo se verán los días de hoy a pasado mañana.

## Comprobaciones

```bash
npm run typecheck
npx expo lint
npx expo export --platform ios --platform android
```

## Estructura

- `src/app/`: pantallas (Expo Router). Pestañas en `(tabs)/`, detalles en `noticia/` y `partido/`.
- `src/components/`: interfaz (`ui.tsx`), partidos, noticias, gráficas, comparativa y patrocinio.
- `src/lib/`: API, tema de marca, favoritos, caché, formatos, vídeo, HTML y flags.

## Marca

Azul `#022B63` y verde `#02A144` del logotipo; verde `#098926` y dorado `#DE9300` de la web. Tipografías **Bebas Neue** (titulares) e **Inter** (texto), las mismas del portal.

## Desactivado a propósito

- **Notificaciones** (`FLAGS.push`): las preferencias se guardan, pero no se pide permiso. Hace falta un backend de envío, credenciales de APNs y FCM y una *development build*.
- **Patrocinios** (`FLAGS.sponsorSlots`): hay un componente listo y apagado, sin SDK publicitario, casas de apuestas ni afiliados.

## Publicación en tiendas (pendiente de aprobación)

Identificadores: `com.deldeporte.app` (iOS y Android), esquema `deldeporte://`.

1. Cuenta Expo gratuita: `npx eas-cli@latest login`, luego `npx eas-cli@latest build:configure`.
2. Builds de prueba: `npx eas-cli@latest build --profile preview --platform all`. El plan gratuito de EAS tiene una cola y un número limitado de builds al mes.
3. iOS: hace falta el Apple Developer Program (99 USD al año). Después `npx eas-cli@latest submit -p ios` y TestFlight.
4. Android: cuenta de Google Play Console (pago único de 25 USD). Después `npx eas-cli@latest submit -p android` a pruebas internas.
5. Para las fichas de las tiendas hacen falta: icono 1024 px (`assets/images/icon.png`), capturas reales, descripción, URL de privacidad (`/politica-de-privacidad`), cuestionarios de privacidad (la app no recoge datos personales ni usa rastreo) y clasificación por edades.
6. Licencias: revisar el uso de logos de clubes y ligas (vienen de ESPN a través del portal) y de los datos de API-Sports y OpenFootball antes de publicar.
