# Ironmouse-Bot

Bot de WhatsApp con inicio universal: `node iniciar`.

## Instalación

Requiere Node.js 24 o posterior.

1. Clona el repositorio.
2. Copia `config.example.js` como `config.js` y configura tus datos.
3. Ejecuta `npm ci` (en Termux usa `sh instalar-termux.sh`).
4. Comprueba con `node iniciar doctor`.
5. Inicia con `node iniciar`, `node iniciar qr` o `node iniciar code`.

Comandos: `#menu`, `#ping`, `#s`, `#saud`, `#ytmp3`, `#ytmp4`, `#tiktok`, `#instagram`, `#x`. Incluye código para vincular subbots, pero ninguna sesión ni dato de cuentas.

Consulta [la guía multiplataforma](MULTIPLATAFORMA.md), [la configuración](CONFIGURAR.md) y [la documentación](LEEME.md).

No incluye credenciales, API keys, números personales, sesiones, subbots vinculados ni dependencias instaladas. `config.js`, las sesiones y archivos locales están excluidos de Git.
