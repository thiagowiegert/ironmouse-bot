# Sub-bots de Ironmouse-Bot

Reinicia INICIAR.cmd para cargar esta función. El bot principal y los sub-bots necesitan que este programa siga abierto y el equipo tenga Internet.

## Vincular con código

En un chat **privado con el bot principal o cualquier sub-bot**, escribe:

```
#code 595981234567
```

Usa el número de la cuenta que quieres convertir en sub-bot, con prefijo internacional. Si escribes solo `#code`, intentará usar el número del remitente cuando WhatsApp lo proporcione. La cuenta debe ser distinta de la cuenta principal.

El bot enviará un código de ocho **caracteres**: WhatsApp puede incluir letras, no son necesariamente ocho dígitos. En la cuenta que quieres vincular, abre WhatsApp → Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono e introduce el código recibido.

## Vincular con QR

En privado con el principal o un sub-bot, escribe `#qr`. Recibirás una imagen QR. Ábrela en otra pantalla y escanéala desde WhatsApp → Dispositivos vinculados → Vincular dispositivo en la cuenta del futuro sub-bot. Si llegan varios QR, usa el más reciente.

Si estás escribiendo desde la propia cuenta principal, solicita la vinculación en tu chat contigo mismo. No compartas los códigos, QR ni las carpetas de sesiones.

## Solicitudes y sesiones

- El bot **no impone vencimiento automático**. WhatsApp sí puede renovar o invalidar un QR/código, o cerrar una conexión de vinculación.
- `#cancelar` cancela tu solicitud pendiente; después puedes pedir otro código o QR. No desconecta una cuenta ya vinculada.
- Cada remitente puede tener una solicitud/sesión de sub-bot a la vez. El límite inicial es de **3** sub-bots o solicitudes simultáneas.
- Configuración: `src/subbot-config.js`. Puedes editar `maxSubbots` y `reconnectLimit`; reinicia después.
- Una vez vinculado, la sesión se guarda en una subcarpeta independiente de `subbots/`. Se restaura automáticamente al reiniciar el programa, sin pedir otro QR si WhatsApp mantiene la sesión válida.
- Para dejar de usar un sub-bot, elimina el dispositivo correspondiente desde Dispositivos vinculados en esa cuenta. El bot detecta el cierre y deja de reconectarlo.
- Los sub-bots tienen #menu, #ping, #s, #saud, #code, #qr y #cancelar. Pueden recibir nuevas solicitudes de sub-bots mediante el mismo gestor global.
- Las credenciales principales siguen en `auth/`. Cada sub-bot mantiene sus credenciales y caché por separado. Nunca publiques `auth/` ni `subbots/`.

Los errores de conexión de un sub-bot se registran en consola sin cerrar los demás. Las nuevas vinculaciones pueden solicitarse al principal o a cualquier sub-bot conectado. Todos comparten el límite global de sesiones y la misma validación contra duplicados. Al detener el programa se detienen todos los sub-bots y se guardan sus sesiones.

## Consola

En grupos se registra el nombre del grupo y el número del remitente. Los nombres se actualizan cada cinco minutos al recibir comandos. En privados no se muestra el nombre del contacto, solo su número junto a la hora y el comando. Si WhatsApp no permite obtener el nombre del grupo o el teléfono, se indica como no disponible.

## Archivos

- `src/commands/code.js`, `qr.js`, `cancelar.js`: comandos editables por separado.
- `src/subbot-request.js`: validación de solicitudes privadas.
- `src/subbots.js`: sesiones, reconexión y restauración.
- `src/qr-image.js`: QR PNG usando las bibliotecas ya instaladas.
- `src/subbot-config.js`: límites configurables.

Las pruebas locales usan conexiones simuladas y comprueban el PNG generado, las sesiones independientes, la cancelación, la restauración y los permisos de comandos. El escaneo o ingreso del código real debe hacerse desde la cuenta de WhatsApp que vas a vincular.


## Carpetas identificadas por número
Al conectarse, cada sesión se guarda en subbots/NUMERO, con el prefijo de país y sin +. Durante la vinculación se usa una carpeta temporal con identificador. Las carpetas antiguas se renombran al reconectar y las escrituras de credenciales se coordinan para evitar que reaparezca el directorio anterior. Si existe otra carpeta con ese número, se conservan ambas sin sobrescribir. Si WhatsApp no proporciona un número verificable, se mantiene el identificador temporal.

# Evitar respuestas duplicadas

Los subbots ignoran todos los comandos en grupos donde esté el bot principal: no reaccionan ni responden. Comprueban los participantes antes de ejecutar el comando. Si no pueden verificar la presencia del principal, permanecen en silencio en ese grupo hasta poder comprobarla. Los chats privados y los grupos sin el principal siguen funcionando normalmente.
