# Directos de corresponsales

Versión preparada para revisión privada. Sin secretos, contraseñas ni claves de emisión.

## Puesta en servicio

Tras recibir autorización de publicación, comprobar respaldo y aplicar una sola vez la migración `20261212000900_autonomous_live.sql` sobre `20261212000800_direct_dispatch.sql` en una transacción. Verificar que EL KELBYS está vinculado antes de ejecutarla. Solo su cuenta recibe inicialmente acceso personal y permiso para mostrar el TikTok oficial @deldeporte. YouTube oficial queda desactivado. La emisión requiere acceso independiente en TikTok. Comprobar los permisos de `live_access` antes de habilitar el cliente. El cambio de esquema y la aplicación se despliegan juntos. Ante incidencias, suspender el directo en Administración y desactivar su permiso. Conservar historia, cuentas y archivos.

## Operación

En Administración de corresponsales, abrir Perfiles y corresponsales, seleccionar el perfil y abrir Permisos de transmisión. Duración inicial de 15 a 360 minutos. El valor predeterminado es 60. Comprobar los permisos en cada red antes de habilitar un canal oficial. Solo el titular debe gestionar el acceso a la plataforma. Para YouTube, guardar la URL canónica del canal que devuelve el proveedor. El servidor comprueba el autor mediante oEmbed, que no certifica si la emisión está activa.

En Mi redacción, iniciar primero el directo en la red y seleccionar En vivo. Elegir cuenta, escribir título, confirmar y activar. TikTok se abre fuera del sitio. Para YouTube se necesita la URL de la emisión. Si ambas redes ya están emitiendo el mismo programa, añadir la emisión simultánea en el formulario de TikTok. El portal no retransmite la señal entre redes.

El corresponsal puede ampliar 30 minutos o finalizar. Tras finalizar en el portal, detener también la emisión en la plataforma. Administración puede suspender una cobertura, reactivarla dentro de su vigencia, finalizarla o retirarla. Las páginas abiertas actualizan el directorio cada diez segundos. El vencimiento se calcula con la hora del servidor y la fecha de término. El registro administrativo muestra las últimas acciones y vencimientos. Los registros internos incluyen el identificador del actor cuando procede.

## Referencias oficiales

- [TikTok, reproductor de publicaciones](https://developers.tiktok.com/doc/embed-player/)
- [TikTok, eventos disponibles](https://developers.tiktok.com/doc/webhooks-events/)
- [YouTube desde el teléfono](https://support.google.com/youtube/answer/9228390?hl=es)
- [YouTube en varias plataformas](https://support.google.com/youtube/answer/16404722?hl=es)
- [PRISM Mobile y su requisito de suscripción para varios destinos](https://prismlive.com/en_us/mobile.html)
