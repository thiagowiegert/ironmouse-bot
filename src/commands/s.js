export default {
  description: 'responde a una imagen para crear un sticker',
  media: true,
  async execute(ctx) {
    const { resolveMedia } = await import('../resolve-media.js');
    const selected = resolveMedia(ctx, 'image');
    const defaults = await import('../media.js');
    const { withDownloaded, stickerImage } = { ...defaults, ...ctx.services };
    ctx.setStage('descarga');
    const sticker = await withDownloaded(selected, path => {
      ctx.setStage('conversión');
      return stickerImage(path);
    });
    ctx.setStage('envío');
    await ctx.socket.sendMessage(ctx.jid, { sticker }, { quoted: ctx.quoteCopy() });
  }
};
