import { normalizeMessageContent } from 'baileys';

export function content(message) { return normalizeMessageContent(message) || {}; }
export function textOf(message) {
  const m = content(message);
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || m.ptvMessage?.caption || '';
}
export function quoteContext(message) {
  // Inspect the original wrappers too; normalizing can discard outer context.
  const pending = [message]; const visited = new Set();
  while (pending.length && visited.size < 40) {
    const node = pending.shift();
    if (!node || typeof node !== 'object' || visited.has(node)) continue;
    visited.add(node);
    for (const ctx of [node.contextInfo, node.messageContextInfo]) {
      if (ctx?.quotedMessage || ctx?.stanzaId) return ctx;
    }
    for (const [key, value] of Object.entries(node)) {
      if ((key === 'message' || key.endsWith('Message')) && key !== 'quotedMessage' && value && typeof value === 'object') pending.push(value);
    }
  }
  return {};
}
export function quotedOf(message) { return content(quoteContext(message).quotedMessage); }
export function mediaOf(message) {
  const m = content(message);
  for (const type of ['image', 'video', 'audio', 'sticker']) if (m[`${type}Message`]) return { type, data: m[`${type}Message`] };
  if (m.ptvMessage) return { type: 'video', downloadType: 'video', data: m.ptvMessage };
  const doc = m.documentMessage;
  if (doc) {
    const mime = (doc.mimetype || '').toLowerCase();
    if (mime.startsWith('video/') || /\.(mp4|mov|m4v|mkv|webm|avi|3gp|mpeg|mpg)$/i.test(doc.fileName || '')) {
      return { type: 'video', downloadType: 'document', data: doc };
    }
  }
}






