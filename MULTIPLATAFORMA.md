# Instalación y arranque

## Windows

1. Instala Node.js 24 o posterior con npm.
2. Desde la carpeta del bot ejecuta `npm ci`.
3. Copia `config.example.js` como `config.js` si no tienes configuración.
4. Abre `COMPROBAR.cmd` para verificar las dependencias.
5. Abre `INICIAR.cmd`, `INICIAR-QR.cmd` o `INICIAR-CODIGO.cmd`.

Los CMD usan `runtime/node.exe` cuando está disponible y, en otro caso, `node` del PATH. No descargan ni instalan dependencias al abrirlos. El repositorio excluye configuración personal, sesiones, runtime y node_modules.

## Linux y macOS

Los CMD solo funcionan en Windows. En estos sistemas instala Node.js 24 o posterior con npm, ejecuta `npm ci`, crea `config.js` a partir de la plantilla y usa `npm start`, `npm run qr` o `npm run code`. Puedes comprobar dependencias con `npm run doctor`.

FFmpeg puede proceder del paquete opcional ffmpeg-static o de una instalación del sistema. Si no se pudo instalar el binario opcional, instala FFmpeg y agrégalo al PATH o define FFMPEG_PATH con la ruta del ejecutable.

## Termux

No hay traslado automático del bot ni instalación automática al arrancar. Para instalar manualmente las herramientas y compilar sharp, guarda el proyecto dentro de la carpeta privada de Termux y ejecuta:

```sh
sh instalar-termux.sh
```

Crea config.js desde config.example.js si falta. Luego inicia con `npm start` o `npm run code`. No copies node_modules de Windows. El almacenamiento compartido de Android tiene restricciones para las dependencias nativas; el instalador manual indica que uses la carpeta privada.

Si Node muestra `CANNOT LINK EXECUTABLE` antes de ejecutar JavaScript, actualiza los paquetes de Termux:

```sh
pkg update && pkg upgrade
node --version
```

No borres tus sesiones. Referencia: [entorno de ejecución de Termux](https://github.com/termux/termux-packages/wiki/Termux-execution-environment).

## Verificación

`PROBAR.cmd` o `npm test` ejecutan pruebas locales. `COMPROBAR.cmd` o `npm run doctor` comprueban dependencias sin conectar WhatsApp. Las pruebas locales se ejecutaron en Windows; otros sistemas requieren una prueba en su dispositivo.
