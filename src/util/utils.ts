import { format } from 'date-fns';
import _memoize from 'es-toolkit/compat/memoize';

export function createHeaders(
  token: string,
  extraOptions: Record<string, string> | null = {
    'Content-Type': 'application/json',
    Accept: '*/*',
  }
) {
  return new Headers({
    Authorization: `Bearer ${token}`,
    ...extraOptions,
  });
}

export function classNames(...classes: Array<string | null | undefined | boolean>) {
  return classes.filter(Boolean).join(' ');
}

export const formatDate = (date: string | Date, formatStr: string = 'dd-MM-yyyy') =>
  format(new Date(date), formatStr);

export const normalizeString = (term: string) => term.trim().toLowerCase();

/* Creates an LRU (Least Recently Used) Map.
When the size of the map exceeds maxKeys,
the key that was accesed the least recently
is deleted.
*/
function makeLRUMap(maxKeys: number) {
  class LRUMap<K, V> {
    private maxKeys: number;

    private map: Map<K, V>;

    private lru: Map<K, null>;

    constructor() {
      this.maxKeys = maxKeys;
      this.map = new Map<K, V>();
      this.lru = new Map<K, null>();
    }

    // Helper method to update the access record
    private _updateLRU(key: K): void {
      this.lru.delete(key); // Remove the existing record
      this.lru.set(key, null); // Set it anew as the most recently used, value doesn't matter
    }

    // Helper method to maintain the size of the map
    private _checkSizeAndRemoveLRU(): void {
      if (this.map.size > this.maxKeys) {
        // Least recently used item is the first item in the LRU map
        const lruKey = this.lru.keys().next().value as K;
        this.lru.delete(lruKey);
        this.map.delete(lruKey);
      }
    }

    public set(key: K, value: V) {
      if (this.map.has(key) || this.map.size < this.maxKeys) {
        this._updateLRU(key); // Existing key or space available, update LRU
      }

      this.map.set(key, value);
      this._checkSizeAndRemoveLRU();
      return this; // For consistency with Map.set
    }

    public get(key: K): V | undefined {
      if (!this.map.has(key)) {
        return undefined; // Key doesn't exist, return undefined
      }

      this._updateLRU(key); // Key accessed, update LRU
      return this.map.get(key);
    }

    public has(key: K): boolean {
      return this.map.has(key);
    }

    public delete(key: K): boolean {
      if (this.map.has(key)) {
        this.lru.delete(key);
        return this.map.delete(key);
      }
      return false; // For consistency with native Map.delete behavior
    }

    public clear(): void {
      this.lru.clear();
      this.map.clear();
    }

    public get size(): number {
      return this.map.size;
    }
  }
  return LRUMap;
}

/* Custom memoize constructor that keeps at most maxSize
elements in the cache to prevent memory leaks.
Uses LRU instead of LRI as cache expiry mechanism.
Used in place of atomFamily.
https://jotai.org/docs/utilities/family#caveat-memory-leaks
*/
export function memoize<Param, T>(
  initialize: (param: Param) => T,
  resolver?: (a: Param) => string,
  maxSize?: number
) {
  // biome-ignore lint/style/noParameterAssign: should be fine
  if (maxSize === undefined) maxSize = 100;
  const newFamily = _memoize(initialize, resolver);
  newFamily.cache = new (makeLRUMap(maxSize))();

  return newFamily;
}

export async function assertApiResponse(res: Response) {
  const data = await res.json();

  if (!res.ok) {
    const { message } = data;
    throw new Error(message || 'An error occurred while processing your request...', {
      cause: {
        ...data,
        status: res.status,
      },
    });
  }

  return data;
}

export function assertErrorMessage(e: any) {
  if (e instanceof Error) return e.message;
  return 'Something went wrong...';
}

export function getRandomIntInclusive(min: number, max: number) {
  const minCeiled = Math.ceil(min);
  const maxFloored = Math.floor(max);
  return Math.floor(Math.random() * (maxFloored - minCeiled + 1) + minCeiled);
}
