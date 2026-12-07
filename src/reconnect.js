export function isTransientAckError(error) {
  return error?.output?.statusCode === 500 && /Stream Errored \(ack\)/i.test(error?.message || '');
}

// Una sesión vinculada debe sobrevivir a cortes temporales de red.
export function reconnectPlan(code, attempt, linked, limit = 3) {
  if ([401, 440, 500, 403].includes(code)) return { retry: false };
  const temporary = [428, 408, 503].includes(code);
  return {
    retry: (linked && temporary) || attempt <= limit,
    delay: code === 515 ? 1000 : Math.min(60000, 2000 * 2 ** Math.min(Math.max(attempt - 1, 0), 5))
  };
}
