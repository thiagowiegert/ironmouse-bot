import { content, quoteContext, mediaOf } from './commands.js';
import { messageShape } from './diagnostics.js';

export function resolveMedia(ctx, type) {
  ctx.setStage('detección del archivo');
  const own = mediaOf(content(ctx.message.message));
  const context = quoteContext(ctx.message);
  const cached = context.stanzaId && ctx.services.findQuoted?.(ctx.jid, context.stanzaId);
  const quoted = mediaOf(context.quotedMessage) || mediaOf(cached);
  const selected = [own, quoted].find(media => media?.type === type);
  if (selected) return selected;
  const error = new Error('No se encontró el archivo solicitado en el adjunto, la cita o la caché.');
  error.code = context.stanzaId ? 'QUOTED_MEDIA_UNAVAILABLE' : 'QUOTE_REFERENCE_MISSING';
  error.diagnostic = {
    referencePresent: Boolean(context.stanzaId), cachedMediaFound: Boolean(cached),
    quotedContentPresent: Boolean(context.quotedMessage), structure: messageShape(ctx.message)
  };
  throw error;
}
