# Instalación en Windows, Linux, macOS y Android

## Inicio universal

Después de instalar las dependencias, usa el mismo comando desde la carpeta del bot en cualquiera de los cuatro sistemas:

```sh
node iniciar
```

También puedes usar `node iniciar qr`, `node iniciar code`, `node iniciar new`, `node iniciar doctor`, `node iniciar diagnose` o `node iniciar clean`. Los archivos `.cmd` y `.sh` son accesos alternativos; no son necesarios para este arranque.

Requiere Node.js 24 o posterior y npm. Instala las dependencias en cada dispositivo: no copies `node_modules` ni `runtime` de Windows a otro sistema. Conserva tu `config.js`; el instalador no cambia la clave ni las sesiones. Para una copia nueva existe `config.example.js`: cópialo como `config.js` y configura tus datos.

## Windows

Esta copia conserva su Node en `runtime`. Los archivos `INICIAR.cmd`, `INICIAR-QR.cmd`, `INICIAR-CODIGO.cmd`, `NUEVA-VINCULACION.cmd`, `PROBAR.cmd`, `DIAGNOSTICAR.cmd` y `LIMPIAR.cmd` lo usan si existe; si no, utilizan `node` del sistema.

En una instalación nueva, instala Node.js 24 o posterior con npm desde https://nodejs.org/ y ejecuta en la carpeta del bot:

```powershell
npm ci
npm run doctor
npm start
```

`COMPROBAR.cmd` también comprueba las dependencias. Si no se pudo instalar el FFmpeg opcional, instala FFmpeg y agrega su carpeta `bin` al PATH, o define `$env:FFMPEG_PATH = 'C:\ruta\ffmpeg.exe'` antes de iniciar.

## Linux

Instala Node.js 24 o posterior con npm para tu distribución. En Debian/Ubuntu puedes instalar FFmpeg con `sudo apt install ffmpeg`. Luego, desde la carpeta del proyecto:

```sh
node --version
npm ci
npm run doctor
sh iniciar.sh
```

## macOS

Instala Node.js 24 o posterior con npm. Si usas Homebrew, puedes instalar los requisitos con `brew install node ffmpeg`. Desde la carpeta del proyecto:

```sh
npm ci
npm run doctor
sh iniciar.sh
```

## Android con Termux

Usa Termux actualizado desde su distribución oficial: https://github.com/termux/termux-app#installation. Guarda el proyecto dentro del directorio personal de Termux, por ejemplo `~/Ironmouse-Bot`, no en `/sdcard` ni `/storage/emulated/0`: npm necesita permisos y enlaces que el almacenamiento compartido no ofrece.

Desde esa carpeta, sin `node_modules` copiado de otro equipo:

```sh
pkg update
sh instalar-termux.sh
sh iniciar.sh code
```

El instalador instala Node, FFmpeg, libvips y las herramientas de compilación; instala las dependencias del proyecto y compila `sharp` para Android. Requiere internet y espacio para las herramientas nativas. Si Node es anterior a 24, actualiza Termux y sus paquetes antes de continuar. El instalador termina ejecutando el diagnóstico local y se detiene si una dependencia falla.

Para dejar el bot activo puedes usar `termux-wake-lock` y desactivar la optimización de batería de Termux en Android. Esto no garantiza que Android mantenga el proceso abierto. Detén el bot con Ctrl+C y libera el bloqueo con `termux-wake-unlock` cuando termines. El código de vinculación facilita usar WhatsApp y Termux en el mismo teléfono.

## Comandos comunes

| Acción | Todos los sistemas con Node instalado | Linux, macOS y Termux |
|---|---|---|
| Iniciar | `node bot.js` / `npm start` | `sh iniciar.sh` |
| Vincular por QR | `npm run qr` | `sh iniciar.sh qr` |
| Vincular por código | `npm run code` | `sh iniciar.sh code` |
| Nueva vinculación | `npm run new` | `sh iniciar.sh new` |
| Comprobar dependencias sin conectar WhatsApp | `npm run doctor` | `sh iniciar.sh doctor` |
| Diagnosticar conexión | `npm run diagnose` | `sh iniciar.sh diagnose` |
| Limpiar temporales | `npm run clean` | `sh iniciar.sh clean` |
| Pruebas locales | `npm test` | `npm test` |

FFmpeg se selecciona en este orden: variable `FFMPEG_PATH`, binario opcional de `ffmpeg-static` en escritorio, o comando `ffmpeg` del sistema. Android usa el del sistema. `FFMPEG_PATH` debe contener solamente la ruta del ejecutable, sin argumentos. El diagnóstico comprueba imágenes, Baileys y los codificadores necesarios para stickers, audio y video.

Las sesiones y los temporales permanecen dentro de la carpeta del bot incluso al ejecutar `node /ruta/al/bot/bot.js` desde otra ubicación. No ejecutes dos copias con la misma sesión simultáneamente.

## Alcance de la verificación

Se incluyen pruebas de selección de FFmpeg para Windows, Linux, macOS y Android. Las pruebas locales se ejecutan en Windows; los otros sistemas necesitan ejecutar `npm run doctor`, `npm test` y una prueba real de vinculación y envío en su dispositivo. El soporte de arquitectura depende también de Node, sharp/libvips y FFmpeg disponibles para ese equipo.

Fuentes para la instalación nativa: [instalación de sharp](https://sharp.pixelplumbing.com/install/) y [paquete libvips de Termux](https://github.com/termux/termux-packages/blob/master/packages/libvips/build.sh).
