/**
 * Creates a record whose values are built on first access and then cached,
 * while still behaving like a plain object for `Object.keys`, `in`, spread,
 * and `JSON.stringify`.
 */
export const createLazyRecord = <K extends string, V>(
  keys: readonly K[],
  build: (key: K) => V,
): Record<K, V> => {
  const ownKeys = Array.from(new Set(keys));
  const cache = new Map<K, { value: V }>();
  const isKey = (property: string | symbol): property is K =>
    ownKeys.some((key) => key === property);
  const read = (key: K) => {
    const cached = cache.get(key);
    if (cached) return cached.value;
    const entry = { value: build(key) };
    cache.set(key, entry);
    return entry.value;
  };

  // The proxy answers each key in `keys`; the empty target serves the rest.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the proxy answers every key.
  return new Proxy({} as Record<K, V>, {
    // Anything else (toString, hasOwnProperty, valueOf...) reads as on a
    // plain object.
    get: (target, property, receiver) =>
      isKey(property)
        ? read(property)
        : Reflect.get(target, property, receiver),
    has: (_, property) => isKey(property),
    ownKeys: () => ownKeys,
    getOwnPropertyDescriptor: (_, property) =>
      isKey(property)
        ? {
            value: read(property),
            enumerable: true,
            configurable: true,
            writable: false,
          }
        : undefined,
  });
};
