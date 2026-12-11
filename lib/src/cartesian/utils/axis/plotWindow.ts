import { downsampleTicks } from "../../../utils/tickHelpers";
import {
  SPAN_TOLERANCE,
  TICK_COVERAGE,
} from "../../../shared/viewport/transformGeneration";

/**
 * How far past each plot end, as a fraction of the plot length, the window
 * reaches, so a tick exactly at a plot edge survives the float error of
 * `invert`.
 */
export const PLOT_WINDOW_TOLERANCE = 1e-9;

/**
 * The domain an axis shows under a static viewport: the scale's inverse at
 * the plot ends (`plot`, in pixels, in either order), in domain order. Ticks
 * for a viewport axis are generated over this window, not over the full
 * domain the viewported scale keeps. `undefined` when the scale cannot
 * invert the plot ends to two distinct finite values (padding took the
 * whole plot); callers then keep the full domain.
 */
export const getPlotWindow = (
  scale: { range: () => number[]; invert: (value: number) => number },
  plot: readonly [number, number],
): [number, number] | undefined => {
  const [r0 = 0, r1 = 0] = scale.range();
  const low = Math.min(plot[0], plot[1]);
  const high = Math.max(plot[0], plot[1]);
  const tolerance = PLOT_WINDOW_TOLERANCE * (high - low);
  const [start, end] =
    r0 <= r1
      ? [low - tolerance, high + tolerance]
      : [high + tolerance, low - tolerance];
  const window: [number, number] = [scale.invert(start), scale.invert(end)];
  if (!window.every(Number.isFinite) || window[0] === window[1]) {
    return undefined;
  }
  return window;
};

/** The indexes in `indexes` that are multiples of `stride`. */
export const getCategoryStrideIndexes = (
  indexes: readonly number[],
  stride: number,
) => indexes.filter((index) => index % stride === 0);

/**
 * A categorical axis's ticks under a static viewport: the category indexes
 * inside `window`, downsampled to `tickCount` as the full list would be, or
 * the multiples of `stride` among them when it is set.
 */
export const getCategoryWindowTicks = (
  categoryCount: number,
  tickCount: number,
  window: readonly [number, number],
  stride?: number,
) => {
  const [first, last] = getCategoryWindowRange(categoryCount, window);
  const indexes = Array.from(
    { length: Math.max(0, last - first + 1) },
    (_, offset) => first + offset,
  );
  if (stride !== undefined) return getCategoryStrideIndexes(indexes, stride);
  return downsampleTicks(indexes, tickCount);
};

/** The first and last category index inside `window`. */
const getCategoryWindowRange = (
  categoryCount: number,
  window: readonly [number, number],
) =>
  [
    Math.max(0, Math.ceil(Math.min(window[0], window[1]))),
    Math.min(categoryCount - 1, Math.floor(Math.max(window[0], window[1]))),
  ] as const;

const getCategoryWindowIndexCount = (
  categoryCount: number,
  window: readonly [number, number],
) => {
  const [first, last] = getCategoryWindowRange(categoryCount, window);
  return Math.max(0, last - first + 1);
};

/**
 * A window list's stride: `ticks[1] - ticks[0]`; with one tick, the number
 * of category indexes in `window`; at least 1.
 */
const getCategoryListStride = (
  categoryCount: number,
  ticks: readonly number[],
  window: readonly [number, number],
) =>
  Math.max(
    1,
    ticks[0] === undefined || ticks[1] === undefined
      ? getCategoryWindowIndexCount(categoryCount, window)
      : ticks[1] - ticks[0],
  );

/**
 * The window a live axis renders ticks over: `window` plus TICK_COVERAGE
 * of its span on each side, in ascending order.
 */
export const getCoveredWindow = (
  window: readonly [number, number],
): [number, number] => {
  const low = Math.min(window[0], window[1]);
  const high = Math.max(window[0], window[1]);
  const margin = TICK_COVERAGE * (high - low);
  return [low - margin, high + margin];
};

/**
 * A categorical axis's rendered ticks under a live transform on a static
 * viewport: the window list `windowTicks`, extended past each end at its
 * stride, so a pan finds labels at the window's density and the plot shows
 * the window list at identity. The stride is
 * `windowTicks[1] - windowTicks[0]`; with one tick, the number of category
 * indexes in `window` (at least 1). With no tick (no index in the window),
 * every category index renders, so a pan still finds labels. `covered`
 * (`getCoveredWindow`) limits the extension to the indexes inside it, so a
 * long axis lays out only the labels a pan can reach before the next
 * render; the window list itself always renders.
 */
export const getCategoryStrideTicks = (
  categoryCount: number,
  windowTicks: readonly number[],
  window: readonly [number, number],
  covered: readonly [number, number] = [0, categoryCount - 1],
  knownStride?: number,
) => {
  const [low, high] = getCategoryWindowRange(categoryCount, covered);
  const first = windowTicks[0];
  const last = windowTicks[windowTicks.length - 1];
  if (first === undefined || last === undefined) {
    return Array.from(
      { length: Math.max(0, high - low + 1) },
      (_, i) => low + i,
    );
  }
  const stride =
    knownStride ?? getCategoryListStride(categoryCount, windowTicks, window);
  // The stride lattice before `first` and after `last`, from its first
  // point inside the covered window: a static window list (CategoryYAxis)
  // may lie outside that window after a long pan.
  const ticks: number[] = [];
  for (
    let tick = first + Math.ceil((low - first) / stride) * stride;
    tick < first && tick <= high;
    tick += stride
  ) {
    ticks.push(tick);
  }
  // The window list itself always renders: axes measure their labels
  // from it.
  ticks.push(...windowTicks);
  for (
    let tick = last + Math.max(1, Math.ceil((low - last) / stride)) * stride;
    tick <= high;
    tick += stride
  ) {
    ticks.push(tick);
  }
  return ticks;
};

/**
 * A categorical axis's ticks under a committed transform on a static
 * viewport, for `XAxis` and `CategoryYAxis` alike. The lattice keeps the
 * phase of the static window list `staticTicks` (the list over
 * `staticWindow`), so a whole-band pan never re-anchors the labels. While
 * the committed `window`'s span is within SPAN_TOLERANCE of the static
 * span, the stride is `staticTicks`'s (`getCategoryStrideTicks` over the
 * covered window); past it, a zoom, the stride comes from the committed
 * window's own list of `tickCount` ticks, still from `staticTicks[0]`, and
 * every index on that lattice inside the covered window renders.
 * `measured` is the list the axis measures its labels from: `staticTicks`,
 * or after a re-stride the rendered ticks inside `window`, or
 * `staticTicks` when none is inside it (the layout reserved space from
 * `staticTicks`). With `tickCount` 0 and no `stride` there are no ticks.
 */
export const getAnchoredCategoryTicks = ({
  categoryCount,
  tickCount,
  staticTicks,
  stride: knownStride,
  zoomedStride,
  staticWindow,
  window,
}: {
  categoryCount: number;
  tickCount: number;
  staticTicks: readonly number[];
  /** The lattice step when the axis knows it (a fitted category stride). */
  stride?: number;
  /**
   * With `stride`: the step past a zoom, a multiple of `stride`. The
   * lattice then runs from category 0.
   */
  zoomedStride?: number;
  staticWindow: readonly [number, number];
  window: readonly [number, number];
}): { ticks: number[]; measured: number[] } => {
  // `tickCount: 0` hides the axis's ticks; an empty static list then means
  // none, not a window with no category in it. A fitted axis (with
  // `stride`) passes its static list's length, which is 0 when the window
  // holds no labelled category; its labels were not hidden.
  if (!(tickCount > 0) && knownStride === undefined) {
    return { ticks: [], measured: [] };
  }
  const covered = getCoveredWindow(window);
  const staticSpan = Math.abs(staticWindow[1] - staticWindow[0]);
  const span = Math.abs(window[1] - window[0]);
  if (Math.abs(span / staticSpan - 1) <= SPAN_TOLERANCE) {
    return {
      ticks: getCategoryStrideTicks(
        categoryCount,
        staticTicks,
        staticWindow,
        covered,
        knownStride,
      ),
      measured: [...staticTicks],
    };
  }
  const windowTicks = getCategoryWindowTicks(categoryCount, tickCount, window);
  const fitted = knownStride !== undefined && zoomedStride !== undefined;
  const anchor = fitted ? 0 : staticTicks[0] ?? windowTicks[0];
  const [low, high] = getCategoryWindowRange(categoryCount, covered);
  if (anchor === undefined) {
    const ticks = Array.from(
      { length: Math.max(0, high - low + 1) },
      (_, i) => low + i,
    );
    return { ticks, measured: [] };
  }
  const stride = fitted
    ? zoomedStride
    : getCategoryListStride(categoryCount, windowTicks, window);
  const ticks: number[] = [];
  for (
    let tick = anchor + Math.ceil((low - anchor) / stride) * stride;
    tick <= high;
    tick += stride
  ) {
    ticks.push(tick);
  }
  const [first, last] = getCategoryWindowRange(categoryCount, window);
  const measured = ticks.filter((tick) => tick >= first && tick <= last);
  return {
    ticks,
    measured: measured.length > 0 ? measured : [...staticTicks],
  };
};
