# Ironmouse-Bot para Windows

Bot de WhatsApp exclusivo para Windows.

## Como instalar el bot

1. Instala Node.js 24 o posterior con npm desde https://nodejs.org/. Es el motor interno del bot.
2. Descarga el repositorio y extrae la carpeta.
3. Abre **INSTALAR.cmd** para instalar las dependencias.
4. Edita **config.js** para configurar el bot (cada api necesita una api-key, tienes que crearte una cuenta en cada una de ellas para poder usar sin errores el bot).
5. Abre **INICIAR.cmd**.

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

Este bot solo funciona en **Windows** por el momento.

Comandos del Bot: `#menu`, `#ping`, `#s`, `#saud`, `#ytmp3`, `#ytmp4`, `#tiktok`, `#instagram`, `#x`. Incluye la función de subbots con `#code` o `#qr`

Consulta [configuración](CONFIGURAR.md) y [documentación](LEEME.md).

## Selección de APIs

| Comando | APIs |
|---|---|
| #ytmp3 | Sylphyy, API Nexus y Neoxr |
| #instagram | Sylphyy |
| #ytmp4 | Sylphyy /download/ytdl |
| #tiktok | Sylphyy y API Nexus |
| #x | Sylphyy y API Nexus |
