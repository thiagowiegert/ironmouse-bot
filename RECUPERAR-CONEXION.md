# Recuperar conexión

1. Cierra las otras ventanas del bot.
2. Abre DIAGNOSTICAR.cmd. Comprueba DNS y solicita un QR temporal sin vincular ninguna cuenta ni usar tus credenciales. No envía mensajes.
3. Si muestra CONEXIÓN OK, abre INICIAR.cmd. Si WhatsApp rechaza la sesión o necesitas otra vinculación, abre NUEVA-VINCULACION.cmd y elige QR o código.

NUEVA-VINCULACION.cmd crea una sesión independiente en auth-sessions/. Conserva la anterior y solo selecciona la nueva para futuros inicios cuando se conecta correctamente. El selector queda en auth/main-session.json. Nunca compartas auth/, auth-sessions/ ni subbots/.

Si DIAGNOSTICAR muestra ENOTFOUND o EAI_AGAIN, el proceso no pudo resolver el servidor por DNS. Cambiar o borrar credenciales no corrige ese error. Comprueba que WhatsApp Web abra en el navegador y revisa la conexión, VPN, proxy o firewall. No cambies configuraciones de red a ciegas; conserva el error completo para diagnosticarlo.

Los errores reales de conexión aparecen entre [ERROR ...] y [FIN ERROR]. El principal intenta reconectar tres veces antes de detenerse; los sub-bots se restauran después de que el principal se conecte. INICIAR-QR.cmd e INICIAR-CODIGO.cmd reutilizan una sesión existente; para forzar una sesión nueva usa NUEVA-VINCULACION.cmd.

Si WhatsApp devuelve 405, el bot consulta primero la revisión recomendada por Baileys y, si ya fue rechazada o no está disponible, la revisión publicada por WhatsApp Web. Solo cambia el protocolo tras ese rechazo, evita repetir versiones y limita los intentos. Esto aplica al principal, sub-bots y diagnóstico. Las credenciales se conservan.

