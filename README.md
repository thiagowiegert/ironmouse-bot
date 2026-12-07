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

## APIs alternativas de TikTok

`#tiktok` elige al azar entre Sylphyy y Gohan en cada solicitud. Si la consulta, la descarga o la preparación del video falla, prueba la otra API una vez. Solo envía un video; un fallo al enviarlo por WhatsApp no repite la descarga.

La clave `sylphyyApiKey` se envía únicamente a Sylphyy. Gohan utiliza su opción documentada `download=true`, sin esa clave. Se conservan los límites de tamaño y tiempo configurados. Los demás comandos mantienen sus proveedores actuales.

La disponibilidad depende de cada servicio: durante la integración Gohan devolvió un error 403 del proveedor de TikTok, por lo que no se pudo verificar una descarga real exitosa desde Gohan.

## Respaldo de YouTube MP4

`#ytmp4` intenta primero `/download/ytdl`. Si falla la consulta, la descarga o la preparación del video, prueba una vez `/download/v2/ytmp4` de Sylphyy. Ambos usan la misma clave configurada, enviada en el header. El respaldo usa la calidad que entregue ese endpoint; no se le envía el parámetro de calidad del endpoint principal. `#ytmp3` no cambia. Un error al enviar el video por WhatsApp no provoca otra descarga.
