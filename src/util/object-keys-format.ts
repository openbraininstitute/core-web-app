import snakeCase from 'es-toolkit/compat/snakeCase';

function mapKeysDeep(obj: any, fn: (value: any, key: string) => string): any {
  if (Array.isArray(obj)) return obj.map((item) => mapKeysDeep(item, fn));
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([key, value]) => [fn(value, key), mapKeysDeep(value, fn)])
    );
  }
  return obj;
}

type SnakeCase<S extends string> = S extends `${infer T}_${infer Rest}`
  ? `${Lowercase<T>}_${SnakeCase<Rest>}` // Key is already in snake_case
  : S extends `${infer T}${infer Rest}`
    ? T extends Capitalize<T>
      ? `_${Lowercase<T>}${SnakeCase<Rest>}`
      : `${T}${SnakeCase<Rest>}`
    : S;

type DeepSnakeCase<T> =
  T extends Array<infer U> // Check if T is an array
    ? DeepSnakeCase<U>[] // Process the items of the array
    : T extends object // Check if T is a plain object
      ? {
          [K in keyof T as K extends string ? SnakeCase<K> : K]: T[K] extends Function // Keep methods unchanged
            ? T[K]
            : DeepSnakeCase<T[K]>; // Recursively apply to nested objects
        }
      : T; // Keep primitive types unchanged

export function convertObjectKeysToSnakeCase<T>(obj: T): DeepSnakeCase<T> {
  return mapKeysDeep(obj, (_, key) => snakeCase(key as string));
}
