import { senderNumber } from './console.js';
export async function requestSubbot(ctx, mode) {
  if (!ctx.jid.endsWith('@s.whatsapp.net') && !ctx.jid.endsWith('@lid')) {
    return ctx.reply('Pide la vinculación por chat privado para proteger el QR o código.');
  }
  if (!ctx.services.subbots) return ctx.reply('El gestor de sub-bots no está disponible en este momento.');
  const normalize = jid => jid?.replace(/:\d+@/, '@');
  if (ctx.message.key.fromMe && ![ctx.socket.user?.id, ctx.socket.user?.lid].map(normalize).includes(normalize(ctx.jid))) {
    return ctx.reply('Para vincular desde la cuenta del bot, usa tu chat contigo mismo.');
  }
  const sender = await senderNumber(ctx.socket, ctx.message);
  const owner = /^\+\d+$/.test(sender) ? sender.slice(1) : ctx.jid;
  let phone;
  if (mode === 'code') {
    phone = ctx.args.join('').replace(/[+\s()-]/g, '') || (/^\+\d+$/.test(sender) ? sender.slice(1) : '');
    if (!/^[1-9]\d{7,14}$/.test(phone)) return ctx.reply('Usa #code número_con_país. Ejemplo: #code 595981234567');
    const mainPhone = normalize(ctx.socket.user?.id)?.split('@')[0];
    if (phone === mainPhone) return ctx.reply('Ese número ya ejecuta este bot. Usa el número de otra cuenta para el sub-bot.');
  }
  const result = await ctx.services.subbots.start({ owner, mode, phone, notify: body => ctx.socket.sendMessage(ctx.jid, body) });
  await ctx.reply(result);
}

