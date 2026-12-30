export class SessionStorageError extends Error {
  constructor(cause: unknown) {
    super("Browser session storage is unavailable.", { cause });
  }
}

function access<T>(operation: (storage: Storage) => T): T {
  try {
    return operation(window.sessionStorage);
  } catch (error) {
    throw new SessionStorageError(error);
  }
}

export const sessionStore = {
  hasPrefix: (prefix: string) =>
    access((storage) =>
      Object.keys(storage).some((key) => key.startsWith(prefix)),
    ),
  get: (key: string) => access((storage) => storage.getItem(key)),
  set: (key: string, value: string) =>
    access((storage) => storage.setItem(key, value)),
  remove: (key: string) => access((storage) => storage.removeItem(key)),
};
