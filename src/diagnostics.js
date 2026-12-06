import { inspect } from 'node:util';

function safeText(value) {
  return String(value ?? '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, '')
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[URL oculta]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [oculto]')
    .replace(/((?:mediaKey|token|password|authorization|secret|cookie)\s*[=:]\s*)[^\s,;]+/gi, '$1[oculto]');
}

// Keys and types only: never dump the protobuf message or auth object itself.
export function messageShape(value, depth = 0, seen = new WeakSet()) {
  if (value == null) return String(value);
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return `[bytes: ${value.length}]`;
  if (typeof value === 'string') return `[texto: ${value.length} caracteres]`;
  if (typeof value !== 'object') return `[${typeof value}]`;
  if (seen.has(value)) return '[circular]';
  if (depth >= 9) return '[profundidad máxima]';
  seen.add(value);
  if (Array.isArray(value)) return { length: value.length, first: value.length ? messageShape(value[0], depth + 1, seen) : null };
  return Object.fromEntries(Object.keys(value).slice(0, 70).map(key => [key,
    /key|secret|token|password|credential|cookie|url|directPath|thumbnail/i.test(key) ? '[oculto]' : messageShape(value[key], depth + 1, seen)
  ]));
}

export function errorDetails(error, depth = 0) {
  if (depth > 3) return '[causa anidada]';
  if (!error || typeof error !== 'object') return { message: safeText(error) };
  const result = {};
  for (const key of ['name', 'message', 'stack', 'code', 'errno', 'syscall', 'signal', 'killed', 'stderr']) {
    if (error[key] !== undefined) result[key] = safeText(error[key]);
  }
  if (error.output?.statusCode) result.statusCode = error.output.statusCode;
  if (error.cause) result.cause = errorDetails(error.cause, depth + 1);
  return result;
}

export function logError(label, error, extra) {
  console.error(`\n[ERROR ${new Date().toISOString()}] ${safeText(label)}`);
  console.error(inspect(errorDetails(error), { depth: 6, colors: Boolean(process.stderr.isTTY), maxStringLength: null, breakLength: 110 }));
  if (extra) console.error(inspect(extra, { depth: 12, colors: Boolean(process.stderr.isTTY), maxStringLength: null, breakLength: 110 }));
  console.error('[FIN ERROR]\n');
}
