# Ironmouse-Bot · WhatsApp

Bot local con Baileys 7.0.0-rc14 y arranque para Windows, Linux, macOS y Android con Termux. Consulta [MULTIPLATAFORMA.md](MULTIPLATAFORMA.md) para instalarlo en cada sistema. Esta copia conserva Node 24 y las dependencias de Windows; en otros equipos instala las dependencias de nuevo.

## Iniciar

Desde la carpeta del bot, en Windows, Linux, macOS o Termux:

```sh
node iniciar
```

Para elegir directamente la vinculación: `node iniciar qr` o `node iniciar code`. Requiere Node.js 24 o posterior y las dependencias instaladas como indica [MULTIPLATAFORMA.md](MULTIPLATAFORMA.md).

1. Abre INICIAR.cmd y elige QR o código. También tienes INICIAR-QR.cmd e INICIAR-CODIGO.cmd.
2. En tu teléfono: WhatsApp → Dispositivos vinculados → Vincular dispositivo.
3. Para QR, escanea la consola. Para código, elige vincular con número de teléfono e introduce el código mostrado. Son 8 caracteres, que pueden incluir letras, no necesariamente 8 dígitos numéricos.
4. Espera «Ironmouse-Bot conectado» y envía #menu en un chat o en tu chat contigo mismo.

Deja la ventana abierta para que el bot funcione. Ctrl+C lo detiene. La sesión se conserva en auth; al volver a abrir no tendrás que escanear. No abras dos instancias. Si caduca el código, reinicia. Para cambiar de cuenta, detén el bot y renombra auth como auth-anterior antes de iniciar.

## Comandos

| Comando | Uso |
|---|---|
| #menu | Lista completa |
| #ping | Comprobar conexión |
| #s | Responder a una imagen; también sirve como texto de una imagen enviada |
| #saud | Responder a un video que tenga sonido |

## Consola con colores

La terminal muestra un encabezado de Ironmouse-Bot, opciones de vinculación y estado de conexión con colores. Cada comando recibido se registra una sola vez con hora de Paraguay, PRIVADO o GRUPO, número del remitente y nombre del comando. En grupos también aparece el identificador del grupo.

Ejemplo: [14:35:22] | PRIVADO | +595981234567 | #s

Se registra el nombre del comando, sin los argumentos ni el contenido de los archivos. Si WhatsApp no proporciona el teléfono y su LID no se puede resolver, aparece «Número no disponible» junto al identificador interno. Los LID no se presentan como teléfonos. Los registros se muestran en consola; no se guardan en un archivo. NO_COLOR desactiva colores; FORCE_COLOR los habilita al redirigir la salida.

Se retiraron los comandos de botones, entrega y texto de tarjetas. Reinicia el bot para aplicar cambios. La carpeta auth contiene la sesión completa: no la compartas ni la subas a GitHub.

## Límites y compatibilidad

- Sin límite de 20 MB impuesto por el bot; los archivos se descargan a disco temporal y se eliminan al terminar. #s produce WebP 512×512 hasta 100 KB. #saud utiliza los primeros 10 segundos y un WebP animado hasta 500 KB.
- Se procesa un sticker a la vez; si está ocupado, vuelve a intentar.
- Los stickers con sonido son experimentales: usan campos protobuf aún no expuestos por Baileys. Su reproducción depende de WhatsApp y puede no funcionar en Web o en algunos teléfonos.
- Baileys es una biblioteca no oficial. No es WhatsApp Business Cloud API; WhatsApp puede limitar o cerrar sesiones de clientes no oficiales.
- El bot ignora historiales antiguos, estados y canales. No manda campañas ni mensajes programados.

## Verificar y desarrollar

Abre PROBAR.cmd para ejecutar pruebas locales sin conectar WhatsApp. Las pruebas comprueban medios, protocolo sonoro, comandos y resolución del remitente. No sustituyen una prueba de vinculación/envío con un teléfono real.

Con Node 24 y npm instalados: `npm ci`, `npm run doctor`, `npm test`, `npm start`, `npm run qr` o `npm run code`. En Termux usa `sh instalar-termux.sh` en lugar de `npm ci` directamente. FFmpeg puede proceder del paquete opcional de escritorio o del sistema; consulta la guía multiplataforma.

Código: src/index.js (conexión), src/handler.js (comandos), src/media.js (conversión), src/commands.js (menú), src/console.js (colores y registro), src/sound-sticker.ts (protocolo sonoro). El bloqueo de proceso está en auth/bot.lock; después de un cierre inesperado se recupera al reiniciar si el proceso anterior ya no existe.

## Referencias y licencias

- Baileys: https://github.com/WhiskeySockets/Baileys — MIT; conexión basada en su ejemplo oficial.
- Proyectos de referencia solicitados: https://github.com/GataNina-Li/GataBot-MD y https://github.com/iamDestroy/YukiBot-MD. El núcleo del bot es una implementación propia; no se copió su catálogo de plugins.
- src/sound-sticker.ts procede de https://github.com/saad-mh/stickersforsale/blob/main/src/sound-sticker.ts, que atribuye su implementación a https://github.com/coelhobugado/whatsapp-figurinhas-com-som. Se conserva LICENSE.sound-sticker (MIT).
- FFmpeg se distribuye por ffmpeg-static; consulta sus archivos de licencia en node_modules/ffmpeg-static. Node y las demás bibliotecas conservan sus licencias de origen.




## Reacciones y procesamiento
Todos los comandos reaccionan con ⏳ al iniciar y ✅ al terminar; ❌ indica error o archivo incorrecto. #saud envía «Procesando Sticker» y solo acepta videos con audio, citados o enviados con el comando en el texto. Se usan los primeros 10 segundos. La compresión mantiene 15 FPS y adapta la calidad y el detalle visual para videos complejos. La consola identifica si falla la descarga, conversión o envío.


## Videos citados sin adjunto
Si WhatsApp solo entrega el identificador del mensaje citado, el bot busca el original en una caché local de hasta 500 referencias de medios durante 24 horas. Se guarda en auth/media-cache.json y sobrevive a reinicios; contiene datos de descarga, no el video ni los textos del chat. No compartas la carpeta auth. Los videos antiguos que el bot nunca recibió deben reenviarse una vez y luego citarse. También se indexan los medios del historial que WhatsApp sincronice.


## Diagnóstico en consola
Los fallos muestran un bloque [ERROR ...] hasta [FIN ERROR] con mensaje, código, traza y stderr de FFmpeg cuando existe. Si falla una cita, se incluye la estructura de campos recibidos (sin textos, claves ni URLs). WhatsApp solo muestra un aviso breve. Para investigar un fallo, copia el bloque completo de la consola después de reiniciar y reproducirlo.


## Estiramiento 1:1
#s y #saud deforman la imagen o el video para llenar 512×512: no mantienen la proporción original, no recortan y no añaden bordes. También se llena el cuadrado al reducir calidad para comprimir videos complejos.


## Comandos independientes
Cada comando se edita en src/commands/: menu.js, ping.js, s.js y saud.js. El menú se genera automáticamente. Consulta EDITAR-COMANDOS.md para crear comandos y entender el aislamiento de fallos. Reinicia el bot después de editar.


## Fluidez de stickers con audio
#saud convierte a 15 FPS y no baja a 4–10 FPS para comprimir. Mantiene 512×512, el estiramiento 1:1 y hasta 10 segundos. Para cumplir el límite de tamaño, los videos complejos pueden perder nitidez. Un video original con pocos fotogramas no adquiere movimiento nuevo: puede repetir cuadros. Los cambios se aplican a stickers nuevos, después de reiniciar el bot.



## Sub-bots
#code número y #qr solicitan vinculación por chat privado; #cancelar cancela tu solicitud pendiente. No hay vencimiento automático impuesto por el bot. Consulta SUB-BOTS.md. La consola ahora muestra nombres de grupos y solo números para identificar contactos privados.


## Limpieza automática
El bot limpia temporales huérfanos mayores a 24 horas al iniciar y cada hora. LIMPIAR.cmd permite ejecutarlo manualmente. Conserva todas las sesiones y archivos de funcionamiento. Consulta LIMPIEZA.md.

