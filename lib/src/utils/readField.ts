import type { InputFieldType, MaybeNumber, TransformedSeries } from "../types";

// Readers for values in user data. A typed caller's values pass through as
// they are; a value of another type (from untyped data) gets a defined
// fallback here instead of travelling on under a type it does not have.

/**
 * An x value: a number, string or `Date` as it is; anything else as
 * `String(value)`, which is what the default label prints.
 */
export const toXValue = (value: unknown): InputFieldType | Date =>
  typeof value === "number" ||
  typeof value === "string" ||
  value instanceof Date
    ? value
    : String(value);

/** A label value: a number or string as it is; anything else as `String(value)`. */
export const toLabelField = (value: unknown): InputFieldType =>
  typeof value === "number" || typeof value === "string"
    ? value
    : String(value);

/** A y value: a number, `null` or `undefined` as it is; anything else is a gap. */
export const toYValue = (value: unknown): MaybeNumber =>
  typeof value === "number" || value === null || value === undefined
    ? value
    : null;

/** Empty series for each key. */
export const makeEmptySeries = (
  keys: readonly string[],
): Record<string, TransformedSeries> => {
  const series: Record<string, TransformedSeries> = {};
  for (const key of keys) series[key] = { i: [], o: [] };
  return series;
};
