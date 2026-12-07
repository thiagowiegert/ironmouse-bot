# Configuración

Abre `config.js` en la carpeta principal y reinicia INICIAR.cmd después de guardar.

- `botName`: nombre mostrado en el menú, ping y consola.
- `ownerNumber`: tu número internacional, solo dígitos. Los comandos que tengan `ownerOnly: true` solo permiten este número. Los comandos actuales son públicos. Cada comando recibe `config` e `isOwner` en su contexto.
- `sylphyyApiKey`: coloca aquí tu clave de Sylphyy. Se envía mediante X-API-Key únicamente a Sylphyy. No publiques este archivo ni tu clave.
- `nexusApiKey`: clave de API Nexus, opcional. Incluye Nexus en la selección aleatoria de `#ytmp3`, `#tiktok` y `#x`; si una API falla, se prueba otra. Se envía solo a los endpoints `/api/youtube/mp3`, `/api/tiktok/descargar` y `/api/twitter/descargar` de `https://panel.apinexus.fun`, mediante `x-api-key`. Si queda vacía, no se consulta Nexus. Reinicia el bot después de cambiarla.
- `alyaApiKey`: clave de AlyaChan, opcional. Incluye AlyaChan en la selección aleatoria de `#instagram` y `#tiktok`; si una API falla, se prueba otra. Se envía únicamente a los endpoints `/api/downloader/ig` y `/api/downloader/tiktok` de `https://api.alyachan.dev` con `Authorization: Bearer`. Déjala vacía para desactivarlo y reinicia después de cambiarla.
- `downloads.maxMB`: tamaño máximo por archivo para descargas de YouTube, TikTok, Instagram y archivos convertidos (100 MB por defecto). No afecta a los stickers.
- `downloads.timeoutMs`: tiempo máximo de consulta/descarga. La conversión tiene un máximo de tres minutos.
- `downloads.videoQuality`: solicita `1080` por defecto. Valores: `144`, `240`, `360`, `480`, `720`, `1080`. Se envía como parámetro `q` a Sylphyy para evitar su respuesta de audio predeterminada. El video se empaqueta como MP4 sin recomprimir las pistas. El audio se solicita y convierte a MP3 de 320 kbps. La calidad real depende del original y del proveedor; no se aumenta artificialmente la resolución.
- `subbots`: cantidad máxima de sub-bots e intentos de reconexión.

Uso: `#ytmp3 https://youtu.be/LJhG4yob_Rk` o `#ytmp4 https://youtu.be/LJhG4yob_Rk`.

Instagram: `#instagram https://www.instagram.com/reel/DZd0irxOvOW/`. Acepta publicaciones y reels. Consulta `/download/instagram` de Sylphyy y envía cada imagen o video devuelto, en orden. La clave se toma de `sylphyyApiKey` y se envía mediante `X-API-Key`. Reinicia el bot para cargar el comando y la entrada de `#menu`.

TikTok: `#tiktok https://vt.tiktok.com/ZSsW8t1Bo/`. Acepta enlaces cortos y enlaces completos de videos. Sortea entre Sylphyy, Nexus y AlyaChan según las claves configuradas. AlyaChan prioriza `nowatermarkhd`, después `nowatermark` y finalmente `watermark`. Si falla la consulta, descarga o preparación, prueba la siguiente API sin repetir proveedores. Envía el video como MP4; un fallo al enviarlo por WhatsApp no reinicia la descarga.
Cada comando está en su propio archivo en `src/commands`. La integración compartida está en `src/youtube.js`.
Los archivos temporales se eliminan después del envío, incluso si falla. Los errores técnicos se muestran en consola.
La descarga requiere una clave válida, cuota disponible y que Sylphyy pueda procesar el video.
La configuración es compartida por el bot principal y sus sub-bots.

X (Twitter): usa #x seguido de un enlace de publicación de x.com o twitter.com. Sortea entre Sylphyy (MP4 de mayor resolución) y Nexus (HD, o SD si no hay HD válido). Si falla la consulta, descarga o preparación, prueba la otra API. Usa sylphyyApiKey y nexusApiKey de config.js, los límites downloads.maxMB y downloads.timeoutMs, y elimina los temporales al terminar. Reinicia el bot para cargar el comando y su entrada en #menu.
