# Ironmouse-Bot para Windows

Bot de WhatsApp exclusivo para Windows. Se maneja con archivos CMD y doble clic.

## Preparar una copia nueva

1. Instala Node.js 24 o posterior con npm desde https://nodejs.org/. Es el motor interno del bot.
2. Descarga el repositorio y extrae la carpeta.
3. Abre **INSTALAR.cmd**. Instala las dependencias y crea una configuración vacía si no existe.
4. Edita **config.js** para configurar el bot y tu clave de Sylphyy.
5. Abre **INICIAR.cmd**.

No necesitas escribir comandos en una consola. Si esta copia ya tiene configuración y dependencias, puedes abrir INICIAR.cmd directamente.

## Archivos disponibles

| Archivo | Acción |
|---|---|
| INSTALAR.cmd | Preparar dependencias y configuración inicial |
| INICIAR.cmd | Iniciar y elegir QR o código |
| INICIAR-QR.cmd | Iniciar con QR |
| INICIAR-CODIGO.cmd | Iniciar con código |
| NUEVA-VINCULACION.cmd | Crear otra vinculación conservando la anterior |
| COMPROBAR.cmd | Comprobar dependencias |
| DIAGNOSTICAR.cmd | Diagnosticar conexión |
| PROBAR.cmd | Ejecutar pruebas |
| LIMPIAR.cmd | Limpiar temporales |

Los CMD de inicio usan runtime/node.exe si está disponible o Node instalado en Windows. El repositorio no incluye ejecutables, dependencias instaladas, API keys, números personales ni sesiones. Conserva config.js y las carpetas de sesión únicamente en tu equipo.

El arranque rechaza otros sistemas operativos. No incluye archivos de inicio SH ni un iniciador universal.

Comandos de WhatsApp: `#menu`, `#ping`, `#s`, `#saud`, `#ytmp3`, `#ytmp4`, `#tiktok`, `#instagram`, `#x`. Incluye la función de subbots, sin sesiones vinculadas.

Consulta [configuración](CONFIGURAR.md) y [documentación](LEEME.md).

## API de TikTok

`#tiktok` utiliza únicamente Sylphyy con la clave `sylphyyApiKey`.

## Respaldo de Instagram

`#instagram` consulta primero Sylphyy y, si la consulta falla o devuelve una lista inválida, prueba AlyaChan una vez. Configura `alyaApiKey` en `config.js` para activarlo. Conserva el orden de imágenes y videos y comprueba el tipo real de cada archivo. Las claves no se envían al CDN. Los errores durante la descarga o el envío de un carrusel no reinician el proceso, para evitar duplicados.

## Respaldo de YouTube MP3

`#ytmp3` intenta primero Sylphyy y, si falla la consulta, la descarga o la conversión, prueba API Nexus una vez. Configura `nexusApiKey` en tu `config.js` local para habilitarlo. La clave se envía únicamente al endpoint HTTPS de Nexus por header; nunca al CDN. Los enlaces HTTP de `api.apinexus.fun` se convierten a HTTPS. Se mantienen los límites de tamaño, tiempo y destinos públicos. No se repite la descarga si falla el envío por WhatsApp.

## Respaldo de YouTube MP4

`#ytmp4` intenta primero `/download/ytdl`. Si falla la consulta, la descarga o la preparación del video, prueba una vez `/download/v2/ytmp4` de Sylphyy. Ambos usan la misma clave configurada, enviada en el header. El respaldo usa la calidad que entregue ese endpoint; no se le envía el parámetro de calidad del endpoint principal. Un error al enviar el video por WhatsApp no provoca otra descarga.
