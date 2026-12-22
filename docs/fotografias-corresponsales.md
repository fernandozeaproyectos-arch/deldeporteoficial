# Fotografías de la sección Corresponsales

Las fotografías se sirven desde `public/red` en WebP con anchos de 760 y 1680 píxeles. Cada encuadre se adapta al espacio disponible mediante CSS.

* [Madrid desde el Hotel Riu Plaza España](https://commons.wikimedia.org/wiki/File:Madrid_-_Sky_Bar_360º_(Hotel_Riu_Plaza_España),_vistas_19.jpg), Zarateman, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
* [Estadio Santiago Bernabéu](https://commons.wikimedia.org/wiki/File:Estadio_Santiago_Bernabeu_(53988637843).jpg), Daniel, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Se adaptaron el tamaño, la codificación y el encuadre. Mantener la atribución junto a la fotografía.

## Administración

Los campos de portada requieren las dos columnas opcionales de la migración `20261213000200_bureau_covers.sql`. No se requieren cambios de permisos. En Perfiles y corresponsales, elegir una firma y pulsar Adjuntar foto en el retrato o en la portada. Revisar la vista previa y pulsar Guardar perfil. En Proyectos y patrocinio, la portada se aplica al pulsar Guardar proyecto. Admitir fotos de hasta 25 MiB en JPG, PNG o WebP. Los formatos HEIC y HEIF requieren compatibilidad del navegador. La imagen se reduce en el dispositivo y el servidor valida y recodifica el JPEG sin metadatos antes de guardarlo en editorial-private. La ruta pública solo entrega imágenes vinculadas a un perfil visible y, si corresponde, a un proyecto visible.

Como alternativa, el administrador puede pegar enlaces HTTPS directos a imágenes autorizadas en el perfil o proyecto. Comprobar que se abran sin iniciar sesión y que no caduquen.

Para el retrato, usar una fotografía cuadrada con el rostro centrado. Para las portadas, usar una panorámica sin texto con el motivo principal centrado. Si falta un retrato se muestran las iniciales. Si falta una portada, las fotografías de Madrid solo corresponden a EL KELBYS y su proyecto. Las demás ciudades usan un fondo tipográfico propio.

## Miniatura para compartir: Desde Madrid con EL KELBYS

- `public/red/desde-madrid-con-el-kelbys-og.jpg` (1200 × 675) es un montaje aprobado para Open Graph y Twitter. La portada editorial de la página no cambia.
- Fondo: [Estadio Santiago Bernabéu Madrid, Zoser](https://commons.wikimedia.org/wiki/File:Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cambios: tamaño, recodificación y superposición del retrato circular. Se mantiene la atribución visible del proyecto.
- Retrato: fotografía pública de EL KELBYS seleccionada por la administración, recortada en círculo sin alterar sus rasgos. Si se cambia la portada o el retrato, la etiqueta vuelve a usar la imagen editorial vigente; regenerar el montaje si se desea conservar el diseño. Si se retira la autorización del retrato, retirar también este archivo estático del repositorio y de la publicación.
