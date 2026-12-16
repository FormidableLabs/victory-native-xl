/**
 * The log fallback rule. A log scale places a
 * domain whose bounds are both positive or both negative. When a bound of
 * `[min, max]` is 0, or the bounds have different signs, the bound that is
 * not positive is replaced: by the smallest positive value the axis holds
 * below the other bound, else by a decade below it. With no positive bound
 * the result is `[1, 10]`. Returns `null` when the bounds are not both
 * finite or the scale can place them (nothing to replace).
 */
export const getLogFallbackBounds = (
  [min, max]: readonly [number, number],
  values: Iterable<unknown>,
): [number, number] | null => {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  if ((min > 0 && max > 0) || (min < 0 && max < 0)) return null;
  if (min <= 0 && max <= 0) return [1, 10];

  const positive = min > 0 ? min : max;
  let smallest = Infinity;
  for (const value of values) {
    if (typeof value === "number" && value > 0 && value < smallest) {
      smallest = value;
    }
  }
  const replacement = smallest < positive ? smallest : positive / 10;
  return min > 0 ? [min, replacement] : [replacement, max];
};

/**
 * `bounds` under the log fallback rule; `warn` runs when a bound is
 * replaced.
 */
export const applyLogFallback = (
  bounds: [number, number],
  values: Iterable<unknown>,
  warn: () => void,
): [number, number] => {
  const fixed = getLogFallbackBounds(bounds, values);
  if (!fixed) return bounds;
  warn();
  return fixed;
};

/** The development warning for a log axis whose domain or viewport was fixed. */
export const getLogFallbackWarning = (
  axis: string,
  source: "domain" | "viewport",
) =>
  `CartesianChart: the \`${axis}\` log scale cannot place 0 or a domain that crosses it, so a ${source} bound ≤ 0 is replaced with a positive one (the ${source} is [1, 10] when no bound is positive).`;
