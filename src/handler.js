import config from '../config.js';
import { logCommand, senderNumber } from './console.js';
import { textOf, quoteContext } from './commands.js';
import { logError } from './diagnostics.js';
import { loadCommands } from './command-loader.js';

export function makeHandler(socket, commandLogger = logCommand, services = {}) {
  const registry = services.registry || loadCommands();
  const seen = new Map(); const activeMedia = new Set(); let busy = false;
  return async message => {
    const jid = message.key.remoteJid;
    if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter') || jid.endsWith('@broadcast')) return;
    if (Number(message.messageTimestamp || 0) < Date.now() / 1000 - 120) return;
    const text = textOf(message.message).trim();
    if (!text.startsWith('#')) return;
    const id = `${jid}:${message.key.id}`;
    if (seen.has(id)) return;
    seen.set(id, Date.now());
    for (const [key, time] of seen) if (Date.now() - time > 300000) seen.delete(key);
    if (services.isSubBot && jid.endsWith('@g.us') && await services.shouldIgnoreGroup?.(jid)) return;
    const [command, ...args] = text.slice(1).split(/\s+/);
    const name = command.toLowerCase();
    const quotedId = quoteContext(message.message)?.stanzaId || '';
    const mediaFingerprint = `${jid}:${name}:${quotedId || message.key.id}`;
    const quoteCopy = () => structuredClone(message);
    const reply = text => socket.sendMessage(jid, { text }, { quoted: quoteCopy() });
    const react = text => socket.sendMessage(jid, { react: { text, key: message.key } }).catch(error => logError(`#${name}: reacción`, error));
    let stage = 'carga', ownsMediaLock = false;
    try {
      await commandLogger(socket, message, name);
      const { commands, failed } = await registry;
      const entry = commands.get(name);
      if (!entry) {
        await react(failed.has(name) ? '❌' : '❓');
        return await reply(failed.has(name) ? 'Este comando no está disponible. Detalles en la consola del bot.' : 'Comando desconocido. Escribe #menu.');
      }
      const sender = await senderNumber(socket, message);
      const isOwner = /^\+?\d+$/.test(sender) && !!config.ownerNumber && sender.replace(/\D/g, '') === String(config.ownerNumber).replace(/\D/g, '');
      if (entry.ownerOnly && !isOwner) { await react('❌'); return await reply('Este comando es solo para el dueño del bot.'); }
      if (entry.media && busy) {
        // WhatsApp puede entregar dos veces el mismo comando citado con IDs
        // distintos. No lo trates como una segunda descarga ni envíes ruido.
        if (activeMedia.has(mediaFingerprint)) return;
        await react('⏳'); return await reply('Estoy procesando otro archivo. Inténtalo en unos segundos.');
      }
      if (entry.media) { busy = true; ownsMediaLock = true; activeMedia.add(mediaFingerprint); }
      await react('⏳');
      stage = 'ejecución';
      await entry.execute({ socket, message, jid, command: name, args, reply, react, quoteCopy,
        services, commands, config, isOwner, setStage: value => { stage = value; } });
      if (name !== 'actualizararchivos') await react('✅');
    } catch (error) {
      logError(`#${name}: ${stage}`, error, error.diagnostic);
      await react('❌');
      await reply(name === 'x' && error.code === 'X_VIDEO_NOT_FOUND'
        ? 'No se encontró un video descargable en ese enlace de X. Prueba con otra publicación.'
        : 'No pude completar el comando. Detalles en la consola del bot.')
        .catch(sendError => logError(`#${name}: aviso de error`, sendError));
    } finally { if (ownsMediaLock) { activeMedia.delete(mediaFingerprint); busy = false; } }
  };
}

