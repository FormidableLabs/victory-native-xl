/**
 * Read `key` of a parsed JSON value, as `value[key]` does. A value that is
 * not an object has no fields: the result is undefined.
 */
export const fieldOf = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;
