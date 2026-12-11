import { scaleLinear } from "d3-scale";
import { domainEnds } from "./tuples";

/** One histogram bin: values in `[x0, x1)`, or `[x0, x1]` for the last. */
export type HistogramBin = {
  x0: number;
  x1: number;
  /** The bin's centre, `(x0 + x1) / 2`: the bar's position. */
  x: number;
  count: number;
  values: number[];
};

export type BinDataOptions = {
  /**
   * A bin count (a hint, as for ticks: the bins are nice and uniform;
   * default Sturges' formula) or explicit thresholds between bins.
   */
  thresholds?: number | readonly number[];
  /**
   * The values to bin, inclusive at both ends; values outside it are
   * dropped. Defaults to the extent of the finite values, niced when
   * `thresholds` is a count.
   */
  domain?: readonly [number, number];
};

/**
 * Bins numbers into a histogram, with d3-array `bin`'s semantics: each bin
 * includes its lower edge and excludes its upper edge, except the last,
 * which includes both. Non-finite values are dropped. Chart the result with
 * `xKey="x"`, `yKeys={["count"]}` and `categoryLayout="band"`.
 */
export function binData(
  values: readonly number[],
  options: BinDataOptions = {},
): HistogramBin[] {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) return [];

  const thresholdOption = options.thresholds ?? sturges(finite.length);
  let lo: number;
  let hi: number;
  let thresholds: number[];
  if (options.domain) {
    [lo, hi] = options.domain;
    thresholds =
      typeof thresholdOption === "number"
        ? getTicks(lo, hi, thresholdOption)
        : [...thresholdOption];
  } else {
    const [min, max] = getExtent(finite);
    if (typeof thresholdOption === "number") {
      ({ lo, hi, thresholds } = getNiceBins(min, max, thresholdOption));
    } else {
      [lo, hi] = [min, max];
      thresholds = [...thresholdOption];
    }
  }
  const inDomain = finite.filter((value) => value >= lo && value <= hi);

  // Finite thresholds strictly inside the domain, sorted: each starts a
  // bin. Filter first: a NaN makes the sort comparator inconsistent.
  thresholds = thresholds
    .filter((threshold) => threshold > lo && threshold < hi)
    .sort((a, b) => a - b);

  const bins: HistogramBin[] = [];
  let x0 = lo;
  for (const x1 of [...thresholds, hi]) {
    bins.push({ x0, x1, x: getMidpoint(x0, x1), count: 0, values: [] });
    x0 = x1;
  }
  for (const value of inDomain) {
    const bin = bins[countAtOrBelow(thresholds, value)];
    if (bin === undefined) continue;
    bin.values.push(value);
    bin.count += 1;
  }
  return bins;
}

/**
 * The middle of finite `a` and `b`. Their sum overflows only when both are
 * large and share a sign; their difference is then finite.
 */
const getMidpoint = (a: number, b: number) => {
  const middle = (a + b) / 2;
  return Number.isFinite(middle) ? middle : a + (b - a) / 2;
};

/** The extent in one pass: spreading a large array into `Math.min` overflows the stack. */
const getExtent = (values: readonly number[]): [number, number] => {
  let min = values[0];
  if (min === undefined) return [NaN, NaN];
  let max = min;
  for (const value of values) {
    if (value < min) min = value;
    else if (value > max) max = value;
  }
  return [min, max];
};

/**
 * The extent niced to the tick step for `count`, with the ticks inside it,
 * so every bin has the same width. d3's `nice` does not always get there:
 * a count of 1 over an extent that spans 0 never settles, and rounding can
 * leave a tiny extreme outside. Then the bins run from the first tick to
 * the last, each end moved out one step where a value lies beyond it, or,
 * with fewer than two ticks, the extent is one bin.
 */
const getNiceBins = (min: number, max: number, count: number) => {
  if (!isTickable(min, max, count)) {
    return { lo: min, hi: max, thresholds: [] };
  }
  const [lo, hi] = domainEnds(scaleLinear().domain([min, max]).nice(count));
  const ticks = getTicks(lo, hi, count);
  const first = ticks[0];
  const second = ticks[1];
  const last = ticks[ticks.length - 1];
  if (first === lo && last === hi && lo <= min && hi >= max) {
    return { lo, hi, thresholds: ticks };
  }
  if (first === undefined || second === undefined || last === undefined) {
    return { lo: Math.min(lo, min), hi: Math.max(hi, max), thresholds: [] };
  }
  const step = second - first;
  // At the limit of float precision a step out can still miss an extreme.
  return {
    lo: Math.min(first > min ? first - step : first, min),
    hi: Math.max(last < max ? last + step : last, max),
    thresholds: ticks,
  };
};

/**
 * Whether d3 can tick `[lo, hi]` at `count`: its tick step must be a normal
 * float (below that d3's `ticks` throws), and the extent must be non-empty.
 */
const isTickable = (lo: number, hi: number, count: number) =>
  (hi - lo) / count >= 1e-300;

const getTicks = (lo: number, hi: number, count: number) =>
  isTickable(lo, hi, count) ? scaleLinear().domain([lo, hi]).ticks(count) : [];

/** Sturges' formula, as d3-array's `thresholdSturges`. */
const sturges = (count: number) =>
  Math.max(1, Math.ceil(Math.log(count) / Math.LN2) + 1);

/** How many of the sorted `thresholds` are at or below `value`. */
const countAtOrBelow = (thresholds: readonly number[], value: number) => {
  let low = 0;
  let high = thresholds.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const threshold = thresholds[mid];
    if (threshold !== undefined && threshold <= value) low = mid + 1;
    else high = mid;
  }
  return low;
};
