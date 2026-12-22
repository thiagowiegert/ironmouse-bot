export default {
  description: 'video con sonido a sticker, hasta 20 segundos; responde al video o envíalo con #saud',
  media: true,
  async execute(ctx) {
    await ctx.reply('Procesando Sticker');
    const { resolveMedia } = await import('../resolve-media.js');
    const selected = resolveMedia(ctx, 'video');
    const defaults = await import('../media.js');
    const sound = await import('../sound-sticker.ts');
    const { withDownloaded, soundMedia, sendSoundSticker } = { ...defaults, ...sound, ...ctx.services };
    ctx.setStage('descarga');
    const data = await withDownloaded(selected, path => {
      ctx.setStage('conversión');
      return soundMedia(path);
    });
    ctx.setStage('envío');
    await sendSoundSticker(ctx.socket, ctx.jid, { ...data, quoted: ctx.quoteCopy() });
  }
};

