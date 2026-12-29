# Directos desde la app móvil (Expo / React Native)

Kelbys pulsa **Empezar directo** en la app y emite con la cámara del móvil, sin abrir Restream.
La app envía el vídeo por RTMP a su **cuenta 1 de Restream**, que lo reparte a YouTube y, en cadena,
a la cuenta 2 (Instagram + TikTok). La web lo detecta y lo muestra con el chat.

## Requisitos previos
- El corresponsal conectó su cuenta 1 de Restream en deldeporte.com/mi-directo.
- Su usuario de la web está vinculado a su perfil de corresponsal.

## Endpoints de la web
Todas las llamadas llevan `Authorization: Bearer <access_token de la sesión de Supabase>`.

| Llamada | Para qué | Respuesta |
|---|---|---|
| `GET /api/app/directo` (opcional `?cuenta=2`) | Datos para emitir | `{ rtmpUrl, streamKey, srtUrl, pagina, perfil, nombre, cuenta }` |
| `POST /api/app/directo` | Tras empezar: que la web lo muestre ya | `{ enDirecto, titulo }` |
| `GET /api/public/live/correspondents` (sin sesión) | Barra EN VIVO, vídeo y chats en la app | `{ lives: [...] }` |

Errores: 401 sin sesión, 403 si el usuario no tiene perfil, 409 si la cuenta de Restream no está conectada (el
mensaje explica qué falta).

## Reglas
- Pedir `streamKey` justo antes de emitir y **no guardarla** en el dispositivo ni en registros.
- Emitir en vertical 1080×1920 (o 720×1280), 30 fps, H.264 ~3–4 Mbps, AAC 128 kbps.
- La emisión RTMP necesita un módulo nativo: no funciona en Expo Go; usar un *development build*
  (EAS). Opciones de código abierto: un módulo RTMP para React Native basado en RootEncoder (Android)
  y HaishinKit (iOS). Verificar su licencia y su compatibilidad con la versión de Expo antes de elegir.
- Al pulsar **Terminar**, cortar la emisión; Restream cierra el directo y la web lo retira en menos de un minuto.
- Permisos de cámara y micrófono con textos en español (`NSCameraUsageDescription`, `NSMicrophoneUsageDescription`).

# Emitir desde la web (deldeporte.com/mi-directo)

El navegador no puede enviar RTMP y Restream no recibe WebRTC, así que hace falta un servidor
intermedio con entrada **WHIP** que reenvíe por RTMP a `rtmp://live.restream.io/live` + la clave de la
cuenta 1. Administración pega su dirección WHIP en «Emitir desde la web» (se guarda en `app_secrets`
como `live_whip:<perfil>`). Sin esa dirección, el panel sigue ofreciendo el estudio de Restream.

Opciones de servidor (requieren autorización de gasto):
- **Cloudflare Stream**: entrada WHIP y reenvío a otras plataformas (*live outputs*). Confirmar en una prueba
  que una entrada WHIP admite reenvío RTMP antes de contratar.
- **Servidor propio con MediaMTX** (código abierto): recibe WHIP y, al empezar la emisión, ejecuta ffmpeg para
  enviarla por RTMP a Restream. Necesita un servidor con HTTPS y mantenimiento.

![Mi directo: pantalla 9:16 y chat](img/mi-directo-vista.png)
