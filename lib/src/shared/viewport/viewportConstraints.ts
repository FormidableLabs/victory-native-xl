import type {
  ViewportAxisConstraint,
  ViewportConstraints,
  ViewportLayout,
  ViewportSpan,
} from "./viewportMath";
import { UNCONSTRAINED, UNCONSTRAINED_AXIS } from "./viewportMath";
import type { ViewportInput } from "../../types";

/** Pan bounds for one axis: a range in that axis's data units, or "data". */
export type ViewportBoundsInput = [number, number] | "data";

/** Zoom limits for one axis as scale factors relative to the unzoomed plot. */
export type ViewportZoomInput = { min?: number; max?: number };

export type ViewportConstraintsInput = {
  bounds?: { x?: ViewportBoundsInput; y?: ViewportBoundsInput };
  zoom?: { x?: ViewportZoomInput; y?: ViewportZoomInput };
};

type AxisInput = {
  bounds: ViewportBoundsInput | undefined;
  zoom: ViewportZoomInput | undefined;
  /** Maps a data value to a canvas position (the chart's base scale). */
  project: (value: number) => number;
  /** Canvas positions of the data along this axis, for "data" bounds. */
  positions: () => Iterable<number | null | undefined>;
  /** Pixels "data" bounds reach past the outermost positions. */
  dataPad: number;
  start: number;
  size: number;
};

const isPositiveFinite = (value: number | undefined): value is number =>
  typeof value === "number" && value > 0 && Number.isFinite(value);

const getAxisBounds = ({
  bounds,
  project,
  positions,
  dataPad,
  start,
  size,
}: AxisInput): [number, number] | null => {
  let low = Infinity;
  let high = -Infinity;
  const include = (position: number | null | undefined) => {
    if (typeof position !== "number" || !Number.isFinite(position)) return;
    low = Math.min(low, position);
    high = Math.max(high, position);
  };

  if (bounds === "data") {
    for (const position of positions()) include(position);
    low -= dataPad;
    high += dataPad;
  } else if (bounds) {
    const p0 = project(bounds[0]);
    const p1 = project(bounds[1]);
    // A bound the scale cannot place (a log scale at 0, say) leaves the
    // axis unbounded rather than half bounded.
    if (!Number.isFinite(p0) || !Number.isFinite(p1)) return null;
    include(p0);
    include(p1);
  }

  if (low > high) return null;
  // Bounds never constrain tighter than the unzoomed plot: a pan stops at
  // whichever is further out, the bound or the plot's edge, and the unzoomed
  // chart stays where it is.
  return [
    Math.min((low - start) / size, 0),
    Math.max((high - start) / size, 1),
  ];
};

const getAxisConstraint = (input: AxisInput): ViewportAxisConstraint => {
  if (!(input.size > 0) || !Number.isFinite(input.start)) {
    return UNCONSTRAINED_AXIS;
  }
  const { zoom } = input;
  return {
    bounds: input.bounds === undefined ? null : getAxisBounds(input),
    // Zooming in to `max` shows 1 / max of the plot; zooming out to `min`
    // shows 1 / min of it.
    minSpan: isPositiveFinite(zoom?.max) ? 1 / zoom.max : 0,
    maxSpan: isPositiveFinite(zoom?.min) ? 1 / zoom.min : Infinity,
  };
};

/**
 * Convert `transformConfig.panBounds` (data units, or "data" for the extent
 * of the plotted points) and `transformConfig.zoomLimits` (scale factors)
 * into the viewport's constraints: bounds as fractions of the base plot,
 * widened to contain the whole plot, and zoom limits as span limits. Data
 * units go through the chart's base scales, so log scales convert exactly. Runs on the JS thread; the result holds only
 * numbers, so it can cross into a worklet.
 */
export const getViewportConstraints = ({
  config,
  layout,
  xScale,
  yScale,
  xPositions,
  yPositions,
  xDataPad = 0,
  yDataPad = 0,
}: {
  config: ViewportConstraintsInput | undefined;
  layout: ViewportLayout;
  xScale: (value: number) => number;
  yScale: (value: number) => number;
  /** Canvas x positions of the plotted points; gaps are skipped. */
  xPositions: () => Iterable<number | null | undefined>;
  /** Canvas y positions of the plotted points; gaps are skipped. */
  yPositions: () => Iterable<number | null | undefined>;
  /**
   * Pixels x "data" bounds reach past the outermost points: half a band step on
   * a band category axis, else 0.
   */
  xDataPad?: number;
  /** As `xDataPad`, for y. */
  yDataPad?: number;
}): ViewportConstraints => {
  if (!config?.bounds && !config?.zoom) return UNCONSTRAINED;

  return {
    x: getAxisConstraint({
      bounds: config.bounds?.x,
      zoom: config.zoom?.x,
      project: xScale,
      positions: xPositions,
      dataPad: xDataPad,
      start: layout.left,
      size: layout.width,
    }),
    y: getAxisConstraint({
      bounds: config.bounds?.y,
      zoom: config.zoom?.y,
      project: yScale,
      positions: yPositions,
      dataPad: yDataPad,
      start: layout.top,
      size: layout.height,
    }),
  };
};

const getAxisSpan = (
  values: readonly [number | Date, number | Date],
  project: (value: number) => number,
  start: number,
  size: number,
): ViewportSpan | null => {
  const a = Number(values[0]);
  const b = Number(values[1]);
  if (!(Number.isFinite(a) && Number.isFinite(b) && a < b)) return null;
  const f0 = (project(a) - start) / size;
  const f1 = (project(b) - start) / size;
  if (!Number.isFinite(f0) || !Number.isFinite(f1) || f0 === f1) return null;
  // A y scale grows upwards, so its fractions come out reversed.
  return [Math.min(f0, f1), Math.max(f0, f1)];
};

/**
 * Convert a window in data units (setViewport) into base-plot fractions,
 * through the chart's base scales as `transformConfig.panBounds` are, so log scales convert
 * exactly. An omitted axis is left out, so the viewport keeps its window.
 * Returns null for a reversed, empty or non-finite window, one the scale cannot
 * place (a log scale at 0), or before the plot is laid out.
 */
export const getViewportWindow = ({
  window,
  layout,
  xScale,
  yScale,
}: {
  window: ViewportInput;
  layout: ViewportLayout;
  xScale: (value: number) => number;
  yScale: (value: number) => number;
}): { x?: ViewportSpan; y?: ViewportSpan } | null => {
  if (!(layout.width > 0 && layout.height > 0)) return null;
  const result: { x?: ViewportSpan; y?: ViewportSpan } = {};
  if (window.x) {
    const x = getAxisSpan(window.x, xScale, layout.left, layout.width);
    if (!x) return null;
    result.x = x;
  }
  if (window.y) {
    const y = getAxisSpan(window.y, yScale, layout.top, layout.height);
    if (!y) return null;
    result.y = y;
  }
  return result;
};

/** The ease setViewport and resetViewport use for `animate: true`, in ms. */
const DEFAULT_VIEWPORT_DURATION = 300;

/**
 * The ease duration in ms for setViewport's and resetViewport's `animate`
 * option: 0 (at once) when off, 300 for `true`, else its `duration`.
 */
export const getViewportDuration = (options?: {
  animate?: boolean | { duration?: number };
}) => {
  "worklet";
  const animate = options?.animate;
  if (!animate) return 0;
  if (animate === true) return DEFAULT_VIEWPORT_DURATION;
  const duration = animate.duration ?? DEFAULT_VIEWPORT_DURATION;
  return duration > 0 && Number.isFinite(duration) ? duration : 0;
};
