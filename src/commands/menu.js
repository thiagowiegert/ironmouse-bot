import config from '../../config.js';
export default {
  description: 'Muestra este menú',
  async execute({ reply }) {
    let text = `*${config.botName}*

*#menu* — _Muestra este menú_

*#ping* — _Comprobar conexión_

*#s* — _Responde a una imagen para crear un sticker_

*#saud* — _Responde a un video para crear un sticker con audio_`;
    text += '\n\n*#code* — _Vincula un sub-bot por código: #code número_\n\n*#qr* — _Vincula un sub-bot por QR_\n\n*#cancelar* — _Cancela tu vinculación pendiente_';
    text += '\n\n*#ytmp3* — _Descarga audio: #ytmp3 enlace_\n\n*#ytmp4* — _Descarga video: #ytmp4 enlace_';
    text += '\n\n*#tiktok* — _Descarga un video de TikTok: #tiktok enlace_';
    text += '\n\n*#instagram* — _Descarga imágenes y videos: #instagram enlace_';
    text += '\n\n*#x* — _Descarga un video de X (Twitter): #x enlace_';
    await reply(text);
  }
};

