# Ironmouse-Bot para Windows

Bot de WhatsApp exclusivo para Windows. Se maneja con archivos CMD y doble clic.

## Preparar una copia nueva

1. Instala Node.js 24 o posterior con npm desde https://nodejs.org/. Es el motor interno del bot.
2. Descarga el repositorio y extrae la carpeta.
3. Abre **INSTALAR.cmd** para instalar las dependencias. El repositorio ya incluye **config.js** con las credenciales vacías.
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

Los CMD de inicio usan runtime/node.exe si está disponible o Node instalado en Windows. El repositorio incluye config.js con claves y número vacíos. No incluye ejecutables, dependencias instaladas, API keys, números personales ni sesiones. Conserva tus credenciales y las carpetas de sesión únicamente en tu equipo; no publiques tu config.js una vez completado.

El arranque rechaza otros sistemas operativos. No incluye archivos de inicio SH ni un iniciador universal.

Comandos de WhatsApp: `#menu`, `#ping`, `#s`, `#saud`, `#ytmp3`, `#ytmp4`, `#tiktok`, `#instagram`, `#x`. Incluye la función de subbots, sin sesiones vinculadas.

Consulta [configuración](CONFIGURAR.md) y [documentación](LEEME.md).

## Selección de APIs

En cada descarga, el bot mezcla al azar las APIs compatibles que tienen clave configurada. Si falla la consulta, descarga o preparación del archivo, intenta la siguiente una sola vez. Los errores de envío por WhatsApp no reinician la descarga.

| Comando | APIs |
|---|---|
| #ytmp3 | Sylphyy, API Nexus y Neoxr |
| #instagram | Sylphyy |
| #ytmp4 | Sylphyy /download/ytdl |
| #tiktok | Sylphyy y API Nexus |
| #x | Sylphyy y API Nexus |

Configura las claves en config.js: sylphyyApiKey, nexusApiKey y neoxrApiKey. Las claves se envían exclusivamente a su propio proveedor, nunca al CDN. Neoxr recibe su clave en el parámetro apikey por HTTPS y solicita audio a 128kbps; la conversión posterior no mejora la calidad original. Cada API solo participa en los comandos para los que tiene un endpoint implementado.

Instagram prepara el carrusel completo antes de enviarlo, para poder cambiar de API sin duplicar mensajes. Los temporales se eliminan al terminar o fallar. Se mantienen los límites por archivo y de tiempo. Los enlaces HTTP del CDN api.apinexus.fun se convierten a HTTPS.
