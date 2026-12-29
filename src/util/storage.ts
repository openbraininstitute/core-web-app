'use client';

export function getLocalStorageHelper() {
  return new LocalStorageHelper();
}

interface StorageHelperInterface {
  get<T>(key: string, defaultValue: T, typeGuard: (data: unknown) => data is T): T;
  set<T>(key: string, value: T): void;
}

class LocalStorageHelper implements StorageHelperInterface {
  get<T>(key: string, defaultValue: T, typeGuard: (data: unknown) => data is T): T {
    const storage = globalThis?.localStorage;
    if (!storage) return defaultValue;

    try {
      const data = storage.getItem(key);
      if (!data) return defaultValue;

      const value = JSON.parse(data);
      if (typeGuard(value)) return value;
      return defaultValue;
    } catch {
      return defaultValue;
    }
  }

  set<T>(key: string, value: T): void {
    const storage = globalThis?.localStorage;
    if (!storage) return;

    storage.setItem(key, JSON.stringify(value));
  }
}
