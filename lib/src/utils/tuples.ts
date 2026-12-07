/**
 * The first two values of a scale's domain: its two ends for the two-value
 * domains the chart sets. A missing value is `NaN`.
 */
export const domainEnds = (scale: { domain(): number[] }): [number, number] => {
  const [start = NaN, end = NaN] = scale.domain();
  return [start, end];
};

/** A two-value span with its ends swapped. */
export const reverseSpan = ([start, end]: readonly [number, number]): [
  number,
  number,
] => [end, start];

/**
 * `Array.isArray` for an option that takes an item or a readonly list of
 * items. Sound only when the item type is not an array itself.
 */
export const isList = <T>(value: T | readonly T[]): value is readonly T[] =>
  Array.isArray(value);

/** Whether a list has at least one item. */
export const isNonEmpty = <T>(
  list: readonly T[],
): list is readonly [T, ...T[]] => list.length > 0;

/** A non-empty list mapped item by item; the result is non-empty too. */
export const mapNonEmpty = <T, U>(
  list: readonly [T, ...T[]],
  map: (item: T, index: number) => U,
): [U, ...U[]] => {
  const [first, ...rest] = list;
  return [map(first, 0), ...rest.map((item, index) => map(item, index + 1))];
};
