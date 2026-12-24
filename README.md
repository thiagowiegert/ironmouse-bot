# Ironmouse-Bot

Bot de WhatsApp para Windows y Linux con stickers y descargas de YouTube, TikTok, Instagram y X.

Versión actual: `alpha-0.0.3`

## Instalar en Windows

1. Instala [Node.js 24 o superior](https://nodejs.org/).
2. Descarga este repositorio con **Code → Download ZIP** y extrae la carpeta.
3. Abre `INSTALAR.cmd`.
4. Edita `config.js` y coloca tus claves.
5. Abre `INICIAR.cmd` y vincula WhatsApp con QR o código.

Después de la primera instalación, solo necesitas abrir `INICIAR.cmd`.

`INSTALAR.cmd` también descarga `yt-dlp` como respaldo local para las descargas de YouTube.

## Instalar en Linux

1. Instala [Node.js 24 o superior](https://nodejs.org/), npm y `curl` o `wget`.
2. Descarga el repositorio y entra en su carpeta.
3. Da permisos de ejecución a los scripts:

```bash
chmod +x instalar.sh iniciar.sh iniciar-qr.sh nueva-vinculacion.sh probar.sh comprobar.sh diagnosticar.sh limpiar.sh
```

4. Ejecuta la instalación:

```bash
./instalar.sh
```

5. Edita `config.js` y coloca tus claves.
6. Inicia el bot con `./iniciar.sh` y vincula WhatsApp con QR o código.

Los scripts `.sh` realizan las mismas tareas que los archivos `.cmd` de Windows. Después de la primera instalación, solo necesitas ejecutar `./iniciar.sh`.

## Configuración

Edita `config.js`:

```js
ownerNumber: '595XXXXXXXXX',
sylphyyApiKey: 'TU_CLAVE',
nexusApiKey: 'TU_CLAVE',
neoxrApiKey: 'TU_CLAVE'
```

Puedes dejar una API vacía. El bot usará las que tengan clave y cambiará automáticamente si una falla.

## Comandos

| Comando | Función |
|---|---|
| `#menu` | Ver el menú |
| `#ping` | Comprobar conexión |
| `#s` | Sticker desde una imagen |
| `#saud` | Sticker con audio desde un video |
| `#ytmp3 enlace` | Audio de YouTube |
| `#ytmp4 enlace` | Video de YouTube |
| `#tiktok enlace` | Video de TikTok |
| `#instagram enlace` | Fotos y videos de Instagram |
| `#x enlace` | Video de X/Twitter |
| `#code número` | Vincular un subbot por código |
| `#qr` | Vincular un subbot por QR |

## Archivos de inicio

- En Windows: `INICIAR.cmd`, `INICIAR-QR.cmd`, `INICIAR-CODIGO.cmd` y `NUEVA-VINCULACION.cmd`.
- En Linux: `iniciar.sh`, `iniciar-qr.sh`, `iniciar-codigo.sh` y `nueva-vinculacion.sh`.

Si el bot se desconecta, vuelve a ejecutar `INICIAR.cmd` en Windows o `./iniciar.sh` en Linux. La sesión guardada se conserva.

## Importante

Este proyecto es compatible con **Windows y Linux**. En Windows se inicia con archivos `.cmd` y en Linux con scripts `.sh`. No subas tu `config.js` después de colocar tus claves.

## Repositorios

- [Repositorio en GitHub](https://github.com/thiagowiegert/ironmouse-bot)
- [Repositorio en OrbitX Space](https://ctrl.orbitxspace.com/repos/thiagowiegert/ironmouse-bot)


