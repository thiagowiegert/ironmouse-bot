import config from '../config.js';
const codes = { cyan: 36, green: 32, yellow: 33, red: 31, purple: 35, gray: 90 };
export const clean = value => String(value ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, '').slice(0, 120);
export function color(value, tone = 'cyan') {
  const text = clean(value);
  return process.env.NO_COLOR !== undefined || (!process.stdout.isTTY && !process.env.FORCE_COLOR) ? text : `\x1b[${codes[tone] || 36}m${text}\x1b[0m`;
}
export function status(text, tone = 'cyan') { console.log(color(text, tone)); }
export function banner() {
  console.log('\n' + color('╔══════════════════════════════════════════════╗', 'purple'));
  status(`  ${config.botName} · ${config.version}`, 'purple');
  status('╚══════════════════════════════════════════════╝', 'purple');
  status('  WhatsApp Bot  •  Menú  •  Stickers  •  Audio');
  status('  Ctrl+C para detener\n', 'gray');
}
function phone(jid) {
  const match = /^(\d+)(?::\d+)?@(?:s\.whatsapp\.net|c\.us)$/.exec(jid || '');
  return match ? `+${match[1]}` : undefined;
}
export async function senderNumber(socket, message) {
  const key = message.key;
  const candidates = key.fromMe ? [socket.user?.id, socket.user?.lid] : key.remoteJid?.endsWith('@g.us')
    ? [key.participantAlt, key.participant, message.participant]
    : [key.remoteJidAlt, key.remoteJid];
  for (const candidate of candidates) { const number = phone(candidate); if (number) return number; }
  const lid = candidates.find(jid => jid?.endsWith('@lid'));
  if (lid) {
    try {
      const mapped = await socket.signalRepository?.lidMapping?.getPNForLID(lid);
      const number = phone(mapped); if (number) return number;
    } catch { /* An unavailable mapping must not prevent command execution. */ }
  }
  return lid ? `Número no disponible (LID: ${clean(lid.split('@')[0])})` : 'Número no disponible';
}
const groupNames = new WeakMap();
export async function groupName(socket, jid) {
  let cache = groupNames.get(socket);
  if (!cache) { cache = new Map(); groupNames.set(socket, cache); }
  const entry = cache.get(jid);
  if (entry && Date.now() - entry.time < 300000) return entry.name;
  try {
    const metadata = await socket.groupMetadata(jid);
    const name = clean(metadata.subject || 'Grupo sin nombre');
    cache.set(jid, { name, time: Date.now() });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return name;
  } catch { return 'Nombre del grupo no disponible'; }
}
export async function logCommand(socket, message, command) {
  const number = await senderNumber(socket, message);
  const time = new Intl.DateTimeFormat('es-PY', { timeZone: 'America/Asuncion', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
  const group = message.key.remoteJid.endsWith('@g.us');
  const subject = group ? await groupName(socket, message.key.remoteJid) : undefined;
  console.log([
    color(`[${time}]`, 'gray'), color(group ? 'GRUPO' : 'PRIVADO', group ? 'purple' : 'cyan'),
    color(number, 'yellow'), color(`#${command}`, 'green'),
    ...(group ? [color(`Grupo: ${subject}`, 'purple')] : [])
  ].join('  |  '));
}
