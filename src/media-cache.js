import { readFile, writeFile, rename } from 'node:fs/promises';
import { BufferJSON } from 'baileys';
import { content, mediaOf } from './commands.js';

// Only media descriptors (not video/image bytes or chat text) are retained.
export async function createMediaCache(path) {
  const entries = new Map();
  let saving = Promise.resolve();
  const lifetime = 24 * 60 * 60 * 1000;
  function prune() {
    for (const [key, entry] of entries) if (Date.now() - entry.time > lifetime) entries.delete(key);
    while (entries.size > 500) entries.delete(entries.keys().next().value);
  }
  if (path) {
    try {
      for (const [key, entry] of JSON.parse(await readFile(path, 'utf8'), BufferJSON.reviver)) entries.set(key, entry);
      prune();
    } catch (error) { if (error.code !== 'ENOENT') console.warn('No se pudo leer la caché de medios; se reconstruirá con los mensajes recibidos.'); }
  }
  function persist() {
    if (!path) return Promise.resolve();
    const data = JSON.stringify([...entries], BufferJSON.replacer);
    saving = saving.catch(() => {}).then(async () => {
      await writeFile(`${path}.tmp`, data);
      await rename(`${path}.tmp`, path);
    });
    return saving;
  }
  return {
    remember(messages) {
      let changed = false;
      for (const message of messages) {
        const { remoteJid, id } = message.key || {};
        const media = mediaOf(message.message);
        if (!remoteJid || !id || !media || !['image', 'video'].includes(media.type)) continue;
        const normalized = content(message.message);
        const field = Object.keys(normalized).find(key => normalized[key] === media.data);
        if (!field) continue;
        const { caption, contextInfo, jpegThumbnail, ...descriptor } = media.data;
        const time = Number(message.messageTimestamp || Date.now() / 1000) * 1000;
        const key = `${remoteJid}:${id}`;
        entries.delete(key);
        entries.set(key, { time, message: { [field]: descriptor } }); changed = true;
      }
      prune();
      return changed ? persist() : Promise.resolve();
    },
    get(jid, id) { prune(); return entries.get(`${jid}:${id}`)?.message; },
    flush() { return saving; },
    relocate(newPath) { path = newPath; }
  };
}
