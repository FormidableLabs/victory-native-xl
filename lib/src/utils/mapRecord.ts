/** A record with the keys of `source`, each value built by `make`. */
export const mapRecord = <Source extends object, W>(
  source: Source,
  make: (value: Source[keyof Source], key: keyof Source) => W,
): Record<keyof Source, W> => {
  // `for...in` sets each enumerable string key. Callers pass plain records
  // with every key set, so that is every key of the type.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the loop sets every key.
  const record = {} as Record<keyof Source, W>;
  for (const key in source) record[key] = make(source[key], key);
  return record;
};
