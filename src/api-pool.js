// Mezcla sin modificar el registro; cada proveedor se intenta una sola vez.
export async function tryApis(providers, operation, random = Math.random) {
  const order = [...providers];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (!order.length) throw new Error('Configura una API compatible con este comando en config.js.');
  let lastError;
  for (const provider of order) {
    try { return await operation(provider); }
    catch (error) { lastError = error; }
  }
  throw lastError;
}
