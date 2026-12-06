# Ironmouse-Bot

Bot de WhatsApp con inicio mediante archivos CMD en Windows.

## Preparación

Instala Node.js 24 o posterior con npm. Desde la carpeta del proyecto ejecuta `npm ci`. Copia `config.example.js` como `config.js` y configura tus datos. La copia local que ya tiene configuración y dependencias no necesita repetir estos pasos.

## Iniciar en Windows

Abre **INICIAR.cmd** y elige QR o código.

- **INICIAR-QR.cmd**: vincular por QR.
- **INICIAR-CODIGO.cmd**: vincular por código.
- **NUEVA-VINCULACION.cmd**: crear otra vinculación conservando la sesión anterior.
- **COMPROBAR.cmd**: comprobar dependencias.
- **DIAGNOSTICAR.cmd**: diagnosticar conexión.
- **PROBAR.cmd**: ejecutar pruebas.
- **LIMPIAR.cmd**: limpiar temporales.

Los CMD usan `runtime/node.exe` si existe, o Node instalado en el sistema. El repositorio no incluye runtime, node_modules, claves, números personales ni sesiones. Tampoco instala dependencias automáticamente al iniciar.

Los archivos CMD son para Windows. Para Linux, macOS y Termux consulta [MULTIPLATAFORMA.md](MULTIPLATAFORMA.md).

Comandos: `#menu`, `#ping`, `#s`, `#saud`, `#ytmp3`, `#ytmp4`, `#tiktok`, `#instagram`, `#x`. Incluye la función de subbots, sin sesiones vinculadas.

Consulta [configuración](CONFIGURAR.md) y [documentación](LEEME.md).
