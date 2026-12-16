/** A headless shared value is a plain `{ value }` box; read through it. */
export const readBoxed = (value: unknown): unknown =>
  typeof value === "object" && value !== null && "value" in value
    ? value.value
    : value;
