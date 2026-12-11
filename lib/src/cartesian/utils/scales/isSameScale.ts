import { isDeepEqual } from "../../../utils/isDeepEqual";
import type { ChartScale } from "../../../types";

/** Whether two scales give the same ticks at `count`, compared as numbers. */
const isSameTicks = (a: ChartScale, b: ChartScale, count?: number) => {
  const ticks = a.ticks(count);
  const other = b.ticks(count);
  return (
    ticks.length === other.length &&
    ticks.every((tick, i) => Object.is(Number(tick), Number(other[i])))
  );
};

/**
 * Whether two scales are the same by value: equal domain and range, equal
 * outputs at three interior points of the domain, so a different scale
 * kind over the same domain and range (linear to sqrt) differs, and equal
 * ticks, by default and at the axis's `tickCount`, so a factory that
 * changes only its ticks (a log base) differs too.
 */
export const isSameScale = (
  a: ChartScale | undefined,
  b: ChartScale,
  tickCount?: number,
) => {
  if (!a) return false;
  const domain = b.domain();
  if (!isDeepEqual(a.domain(), domain) || !isDeepEqual(a.range(), b.range())) {
    return false;
  }
  const d0 = +(domain[0] ?? NaN);
  const d1 = +(domain.at(-1) ?? NaN);
  return (
    [0.25, 0.5, 0.75].every((t) => {
      const value = d0 + t * (d1 - d0);
      return Object.is(a(value), b(value));
    }) &&
    isSameTicks(a, b) &&
    (tickCount === undefined || isSameTicks(a, b, tickCount))
  );
};
