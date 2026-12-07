function normalize(value) {
  return typeof value === 'string' ? value.replace(/:\d+@/, '@').replace(/@c\.us$/, '@s.whatsapp.net') : '';
}

export async function mainBotInGroup(socket, jid, getMainIdentity) {
  // Si no se puede comprobar, guardar silencio evita respuestas duplicadas.
  try {
    const identity = getMainIdentity?.();
    const ids = new Set([identity?.id, identity?.lid].map(normalize).filter(Boolean));
    if (!ids.size) return true;
    const metadata = await socket.groupMetadata(jid);
    if (!Array.isArray(metadata?.participants)) return true;
    for (const participant of metadata.participants) {
      const candidates = [participant.id, participant.lid, participant.phoneNumber].map(normalize).filter(Boolean);
      if (candidates.some(id => ids.has(id))) return true;
      for (const id of candidates.filter(id => id.endsWith('@lid'))) {
        const phone = await socket.signalRepository?.lidMapping?.getPNForLID(id);
        if (phone && ids.has(normalize(phone))) return true;
      }
    }
    return false;
  } catch { return true; }
}
