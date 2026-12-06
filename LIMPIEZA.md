# Limpieza de Ironmouse-Bot

La limpieza se activa al iniciar el bot y se repite cada hora. También puedes ejecutar `node iniciar clean` en la consola.

- Las descargas y conversiones nuevas se guardan en `tmp/` dentro del bot y se borran al terminar, incluso si falla la conversión.
- Si el programa se cierra inesperadamente, se eliminan los temporales huérfanos de más de **24 horas**. Se verifica que el proceso creador ya no esté activo.
- `test-results.log` se elimina automáticamente cuando tiene más de **7 días**.
- Solo se limpian las carpetas temporales identificadas por el propio bot; los archivos desconocidos se conservan.
- No se siguen enlaces simbólicos ni accesos a carpetas externas. Un error de limpieza se muestra en consola y no detiene los comandos.

No se borran `auth/`, `subbots/`, `node_modules/`, `runtime/`, `src/`, las pruebas, licencias ni documentación. Los archivos de claves y sesión pueden parecer numerosos, pero son necesarios. Las solicitudes de sub-bots siguen sin vencimiento y sus carpetas no entran en esta limpieza.

Vista previa sin borrar:

```
runtime\node.exe src\cleanup-cli.js --ver
```

Los plazos están en `cleanupConfig` dentro de `src/cleanup.js`. La limpieza no recorre el escritorio ni la carpeta temporal general de Windows; solo gestiona los nuevos temporales propios en `tmp/` y el registro de pruebas indicado.

Para aplicar esta organización a nuevas conversiones, reinicia node iniciar.
