// Match Baileys' login decision: an existing identity selects login, not pairing.
export const hasSession = creds => Boolean(creds?.me?.id);

export function credentialSaver(save) {
  let pending = Promise.resolve();
  return {
    save() {
      pending = pending.catch(() => {}).then(save);
      return pending;
    },
    flush() { return pending; }
  };
}
