# Directos con Restream (YouTube + TikTok)

El corresponsal emite desde el estudio de Restream en el navegador; Restream lo
reenvía a YouTube y TikTok y la web lo detecta con la API de Restream (cada
minuto con el proceso programado y, como mucho, cada 45 s por perfil cuando
alguien visita la web). Al detectarlo se muestra la barra EN VIVO y la página
`/directo/<perfil>` con el vídeo de YouTube y los comentarios.

## Puesta en marcha (una vez)
1. Aplicar `supabase/migrations/20261228000200_restream_live.sql`.
2. developers.restream.io → Applications → Create New.
   - Redirect URI: `https://www.deldeporte.com/api/social/restream-callback`
     (la que muestra `/mi-directo` en "App de Restream").
   - Scopes: `profile.read stream.read chat.read`.
3. En `/mi-directo` (administración) guardar Client ID y Client Secret. El
   secreto se guarda en `app_secrets` y nunca vuelve al navegador.
4. El corresponsal, en restream.io → Channels, conecta YouTube y TikTok.
5. El corresponsal entra en `/mi-directo` → "Conectar Restream".

## Cada directo
`/mi-directo` → "Empezar directo" (abre studio.restream.io) → Go Live. La web lo
muestra sola; "Comprobar ahora" fuerza la detección. Termina con "End stream".

## Límites
- Plan gratis: 2 destinos a la vez, marca de Restream, 720p desde el navegador.
- TikTok solo acepta emisiones externas en cuentas a las que da clave de emisión.
- El vídeo dentro de la web es el de YouTube; TikTok no permite incrustar directos.
- Si Restream no informa del final, la web deja de mostrarlo a las 12 horas.
