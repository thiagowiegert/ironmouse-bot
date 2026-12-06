# Editar Ironmouse-Bot

Cada comando tiene su archivo en `src/commands/`:

| Archivo | Comando | Qué editar |
|---|---|---|
| menu.js | #menu | Presentación y texto final del menú |
| ping.js | #ping | Respuesta de conexión |
| s.js | #s | Flujo del sticker de imagen |
| saud.js | #saud | Flujo del sticker con sonido |

El nombre del archivo es el comando. El menú lista automáticamente los archivos que cargaron correctamente, usando su `description`.

## Crear un comando

Para agregar `#hola`, crea `src/commands/hola.js`:

```js
export default {
  description: 'saludar',
  async execute({ reply, args }) {
    await reply(`Hola ${args.join(' ') || 'amigo'} 👋`);
  }
};
```

Guarda, detén el bot con Ctrl+C y abre INICIAR.cmd. El nuevo comando aparecerá en #menu. No hay recarga automática: reinicia después de editar. Para desactivar un comando, cambia su nombre a `_hola.js` o muévelo fuera de la carpeta.

## Contexto disponible

- `reply(texto)`: responde citando una copia del mensaje; conserva la referencia original al video.
- `args`: palabras después del comando.
- `socket`, `jid`, `message`: conexión, chat y mensaje recibido.
- `setStage('conversión')`: indica la etapa que mostrará la consola si ocurre un error.
- `quoteCopy()`: copia segura para pasar como `quoted` al enviar mensajes.
- `react(emoji)`: reacción adicional si hace falta. El sistema ya añade ⏳, ✅ y ❌.
- `commands`: comandos disponibles para el menú.

Pon `media: true` en el objeto exportado si el comando procesa archivos pesados. Se comparte una cola de una operación: los demás comandos ligeros siguen funcionando. Usa siempre `await` para las tareas asíncronas; no dejes promesas o temporizadores sin manejo de errores.

## Aislamiento de errores

El cargador importa cada archivo por separado. Un error de sintaxis, una importación fallida o un export inválido desactiva solo ese comando y deja el detalle en consola. Una excepción durante `execute` se captura, se libera el bloqueo de medios y el bot sigue atendiendo los demás comandos. El archivo que falla al cargar no aparece en el menú.

Esto no es aislamiento en procesos separados: un bucle infinito, `process.exit()`, memoria agotada o cambios incorrectos en módulos compartidos pueden afectar al bot. Los comandos deben devolver o esperar sus tareas y evitar cambiar estado global. No importes un comando desde otro; usa módulos auxiliares para funciones compartidas.

## Archivos compartidos

- `src/command-loader.js`: carga y valida comandos.
- `src/handler.js`: distribución, reacciones, errores y bloqueo de conversión.
- `src/commands.js`: utilidades para leer mensajes; no contiene la lógica de los comandos.
- `src/resolve-media.js`: encuentra imágenes y videos adjuntos o citados.
- `src/media.js`: conversión, estiramiento 1:1 y límite de 10 segundos.
- `src/index.js`: sesión y conexión.

Abre PROBAR.cmd para verificar los cambios sin conectar WhatsApp. Las pruebas incluyen comandos rotos a propósito para comprobar que los demás siguen funcionando; sus errores de ejemplo en consola son esperados si el resumen final muestra todas las pruebas aprobadas.
