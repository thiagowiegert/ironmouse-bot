export default {
  description: 'cancelar tu solicitud de vinculación pendiente',
  async execute(ctx) {
    if ((!ctx.jid.endsWith('@s.whatsapp.net') && !ctx.jid.endsWith('@lid')) || !ctx.services.subbots) {
      return ctx.reply('Usa #cancelar por chat privado con este bot.');
    }
    const { senderNumber } = await import('../console.js');
    const sender = await senderNumber(ctx.socket, ctx.message);
    const owner = /^\+\d+$/.test(sender) ? sender.slice(1) : ctx.jid;
    await ctx.reply(await ctx.services.subbots.cancel(owner));
  }
};

