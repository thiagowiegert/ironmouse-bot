# Ironmouse-Bot

Bot de WhatsApp para Windows con stickers y descargas de YouTube, TikTok, Instagram y X.

Versión actual: `alpha-0.0.2`

## Instalar

1. Instala [Node.js 24 o superior](https://nodejs.org/).
2. Descarga este repositorio con **Code → Download ZIP** y extrae la carpeta.
3. Abre `INSTALAR.cmd`.
4. Edita `config.js` y coloca tus claves.
5. Abre `INICIAR.cmd` y vincula WhatsApp con QR o código.

Después de la primera instalación, solo necesitas abrir `INICIAR.cmd`.

`INSTALAR.cmd` también descarga `yt-dlp` como respaldo local para las descargas de YouTube.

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

- `INICIAR.cmd`: inicio normal.
- `INICIAR-QR.cmd`: iniciar con QR.
- `INICIAR-CODIGO.cmd`: iniciar con código.
- `NUEVA-VINCULACION.cmd`: vincular otra cuenta.

Si el bot se desconecta, vuelve a abrir `INICIAR.cmd`. La sesión guardada se conserva.

## Importante

Este proyecto está preparado para **Windows** y se inicia con archivos `.cmd`. No subas tu `config.js` después de colocar tus claves.

## Repositorios

- [Repositorio en GitHub](https://github.com/thiagowiegert/ironmouse-bot)
- [Repositorio en OrbitX Space](https://ctrl.orbitxspace.com/repos/thiagowiegert/ironmouse-bot)


