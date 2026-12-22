import config from '../../config.js';
export default {
  description: 'Muestra este menú',
  async execute({ reply }) {
    const text = `╭─── 🦇 💗 🦇 ───╮
    *${config.botName}*
_Versión: ${config.version}_
╰──────────────╯
_¡Hola! Estos son mis comandos._

╭─ 🛠️ *UTILIDADES*
│ *#menu* — Muestra este menú
│ *#ping* — Comprueba la conexión
│ *#actualizararchivos* — Recarga archivos locales (dueño)
╰──────────────

╭─ 🎨 *STICKERS*
│ *#s* — Crea un sticker de una imagen
│ *#saud* — Crea un sticker con audio
╰──────────────
_Responde a una imagen con #s o a un video con #saud._

╭─ 🤖 *SUB-BOT*
│ *#code* número — Vincula por código
│ *#qr* — Vincula con un QR
│ *#cancelar* — Cancela tu vinculación
╰──────────────
_Vincula por privado. Usa tu número con código de país, sin + ni espacios._

╭─ 📥 *DESCARGAS*
│ *#ytmp3* — Audio de YouTube
│ *#ytmp4* — Video de YouTube
│ *#tiktok* — Video de TikTok
│ *#instagram* — Fotos y videos de Instagram
│ *#x* — Video de X (Twitter)
╰──────────────
_Escribe el comando seguido del enlace._
_Ejemplo: #tiktok https://vt.tiktok.com/…_

💗 _Tu próximo sticker empieza aquí._`;
    await reply(text);
  }
};


