import type { Matrix4 } from "react-native-skia";

/**
 * Pure viewport math for pan and zoom.
 *
 * The viewport is a window onto the base plot, stored per axis as a span in
 * fractions of the plot's extent: `{ x: [0, 1], y: [0, 1] }` is the whole
 * plot, untransformed. Fractions are affine with the matrix for every scale
 * type (linear or log), do not change when the chart is resized, and hold
 * only numbers, so every function here runs as a worklet. The matrix that
 * marks are drawn under is derived from the window and the plot layout.
 */

/** `[start, end]` with `end > start`, in fractions of the base plot. */
export type ViewportSpan = [number, number];

export type ViewportWindow = { x: ViewportSpan; y: ViewportSpan };

/** The base plot bounds in canvas pixels. */
export type ViewportLayout = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type ViewportAxisConstraint = {
  /** Pannable extent in base-plot fractions; null means unbounded. */
  bounds: ViewportSpan | null;
  /** Smallest visible span (`1 / zoom.max`); 0 means unlimited. */
  minSpan: number;
  /** Largest visible span (`1 / zoom.min`); Infinity means unlimited. */
  maxSpan: number;
};

export type ViewportConstraints = {
  x: ViewportAxisConstraint;
  y: ViewportAxisConstraint;
};

export type ViewportDimensions = { x: boolean; y: boolean };

export const IDENTITY_WINDOW: ViewportWindow = { x: [0, 1], y: [0, 1] };

export const UNCONSTRAINED_AXIS: ViewportAxisConstraint = {
  bounds: null,
  minSpan: 0,
  maxSpan: Infinity,
};

export const UNCONSTRAINED: ViewportConstraints = {
  x: UNCONSTRAINED_AXIS,
  y: UNCONSTRAINED_AXIS,
};

const isPositive = (value: number) => {
  "worklet";
  return value > 0 && Number.isFinite(value);
};

/** Whether a layout has a measured, finite plot to map fractions onto. */
export const isViewportLayoutMeasured = (layout: ViewportLayout) => {
  "worklet";
  return (
    Number.isFinite(layout.left) &&
    Number.isFinite(layout.top) &&
    isPositive(layout.width) &&
    isPositive(layout.height)
  );
};

/** Whether a span is finite with `end > start`. */
export const isViewportSpanValid = (span: ViewportSpan) => {
  "worklet";
  return (
    Number.isFinite(span[0]) &&
    Number.isFinite(span[1]) &&
    isPositive(span[1] - span[0])
  );
};

export const clampSpan = (span: number, constraint: ViewportAxisConstraint) => {
  "worklet";
  return Math.min(Math.max(span, constraint.minSpan), constraint.maxSpan);
};

/**
 * The matrix that shows `window` of the base plot in `layout`: a scale and a
 * translation in the slots `getTransformComponents` reads, about the canvas
 * origin, as marks are drawn under it.
 */
export const matrixFromWindow = (
  window: ViewportWindow,
  layout: ViewportLayout,
): Matrix4 => {
  "worklet";
  const [x0, x1] = window.x;
  const [y0, y1] = window.y;
  const kx = 1 / (x1 - x0);
  const ky = 1 / (y1 - y0);
  const tx = layout.left * (1 - kx) - kx * x0 * layout.width;
  const ty = layout.top * (1 - ky) - ky * y0 * layout.height;

  return [kx, 0, 0, tx, 0, ky, 0, ty, 0, 0, 1, 0, 0, 0, 0, 1];
};

/** A scale that is zero, negative, or not finite reads as 1. */
const safeScale = (k: number) => {
  "worklet";
  return isPositive(k) ? k : 1;
};

const safeTranslate = (t: number) => {
  "worklet";
  return Number.isFinite(t) ? t : 0;
};

/**
 * Where the span that a scale `k` and a translation `t` show on one axis
 * starts; it is `viewportAxisLength(k)` long. The same guards as
 * windowFromTransform, without allocating, for checks that run every frame.
 */
export const viewportAxisStart = (
  k: number,
  t: number,
  start: number,
  size: number,
) => {
  "worklet";
  return ((start - safeTranslate(t)) / safeScale(k) - start) / size;
};

export const viewportAxisLength = (k: number) => {
  "worklet";
  return 1 / safeScale(k);
};

const axisFromScale = (
  k: number,
  t: number,
  start: number,
  size: number,
): ViewportSpan => {
  "worklet";
  const x0 = viewportAxisStart(k, t, start, size);
  return [x0, x0 + viewportAxisLength(k)];
};

/**
 * The window shown by a matrix with scale `(kx, ky)` and translation
 * `(tx, ty)`. A scale that is zero, negative, or not finite reads as 1, and a
 * translation that is not finite as 0, so the result always has finite,
 * positive spans. The layout must be measured.
 */
export const windowFromTransform = (
  kx: number,
  ky: number,
  tx: number,
  ty: number,
  layout: ViewportLayout,
): ViewportWindow => {
  "worklet";
  return {
    x: axisFromScale(
      safeScale(kx),
      safeTranslate(tx),
      layout.left,
      layout.width,
    ),
    y: axisFromScale(
      safeScale(ky),
      safeTranslate(ty),
      layout.top,
      layout.height,
    ),
  };
};

/** The window a matrix shows, reading only its scale and translation. */
export const windowFromMatrix = (
  m: Matrix4,
  layout: ViewportLayout,
): ViewportWindow => {
  "worklet";
  return windowFromTransform(m[0], m[5], m[3], m[7], layout);
};

const panAxis = (
  span: ViewportSpan,
  delta: number,
  size: number,
): ViewportSpan => {
  "worklet";
  const length = span[1] - span[0];
  const start = span[0] - (delta * length) / size;
  return [start, start + length];
};

/** Move the content by `(dx, dy)` canvas pixels on the enabled dimensions. */
export const panStep = (
  window: ViewportWindow,
  dx: number,
  dy: number,
  layout: ViewportLayout,
  dims: ViewportDimensions,
): ViewportWindow => {
  "worklet";
  return {
    x:
      dims.x && dx !== 0 && Number.isFinite(dx)
        ? panAxis(window.x, dx, layout.width)
        : window.x,
    y:
      dims.y && dy !== 0 && Number.isFinite(dy)
        ? panAxis(window.y, dy, layout.height)
        : window.y,
  };
};

const zoomAxis = (
  span: ViewportSpan,
  factor: number,
  focal: number,
  start: number,
  size: number,
  constraint: ViewportAxisConstraint,
): ViewportSpan => {
  "worklet";
  const length = span[1] - span[0];
  // The focal point's position in the visible plot; it may lie outside it.
  const p = (focal - start) / size;
  const content = span[0] + p * length;
  // Clamped before it is applied, so the content under the focal stays put.
  const next = clampSpan(length / factor, constraint);
  if (next === length) return span;
  const x0 = content - p * next;
  return [x0, x0 + next];
};

/**
 * Zoom by `factor` about the canvas point `(focalX, focalY)` on the enabled
 * dimensions. The span limits apply before the zoom, so the content under the
 * focal point stays under it whenever no bounds move the window afterwards.
 */
export const zoomStep = (
  window: ViewportWindow,
  factor: number,
  focalX: number,
  focalY: number,
  layout: ViewportLayout,
  dims: ViewportDimensions,
  constraints: ViewportConstraints,
): ViewportWindow => {
  "worklet";
  if (!isPositive(factor) || factor === 1) return window;
  return {
    x:
      dims.x && Number.isFinite(focalX)
        ? zoomAxis(
            window.x,
            factor,
            focalX,
            layout.left,
            layout.width,
            constraints.x,
          )
        : window.x,
    y:
      dims.y && Number.isFinite(focalY)
        ? zoomAxis(
            window.y,
            factor,
            focalY,
            layout.top,
            layout.height,
            constraints.y,
          )
        : window.y,
  };
};

export const constrainAxis = (
  span: ViewportSpan,
  constraint: ViewportAxisConstraint,
): ViewportSpan => {
  "worklet";
  let [x0, x1] = span;
  const length = x1 - x0;
  const clamped = clampSpan(length, constraint);
  if (clamped !== length) {
    // Keep the window centre.
    x0 = (x0 + x1) / 2 - clamped / 2;
    x1 = x0 + clamped;
  }

  const bounds = constraint.bounds;
  if (bounds) {
    const [b0, b1] = bounds;
    if (clamped >= b1 - b0) {
      // Larger than the bounds: centre on them. A window centred already
      // (within float noise) stays as it is, so constrain is idempotent.
      const centred = (b0 + b1) / 2 - clamped / 2;
      if (Math.abs(centred - x0) > 1e-12 * Math.max(1, Math.abs(b1 - b0))) {
        x0 = centred;
        x1 = x0 + clamped;
      }
    } else if (x0 < b0) {
      x0 = b0;
      x1 = b0 + clamped;
    } else if (x1 > b1) {
      x1 = b1;
      x0 = b1 - clamped;
    }
  }

  return x0 === span[0] && x1 === span[1] ? span : [x0, x1];
};

/**
 * Apply the span limits (keeping each window's centre), then the bounds:
 * a window larger than its bounds is centred on them, otherwise it is moved
 * inside them. A window that already satisfies the constraints comes back
 * unchanged, so applying it twice equals applying it once.
 */
export const constrain = (
  window: ViewportWindow,
  constraints: ViewportConstraints,
): ViewportWindow => {
  "worklet";
  const x = constrainAxis(window.x, constraints.x);
  const y = constrainAxis(window.y, constraints.y);
  return x === window.x && y === window.y ? window : { x, y };
};

const sameAxisConstraint = (
  a: ViewportAxisConstraint,
  b: ViewportAxisConstraint,
) => {
  "worklet";
  return (
    a.minSpan === b.minSpan &&
    a.maxSpan === b.maxSpan &&
    (a.bounds === b.bounds ||
      (a.bounds !== null &&
        b.bounds !== null &&
        a.bounds[0] === b.bounds[0] &&
        a.bounds[1] === b.bounds[1]))
  );
};

export const sameConstraints = (
  a: ViewportConstraints,
  b: ViewportConstraints,
) => {
  "worklet";
  return sameAxisConstraint(a.x, b.x) && sameAxisConstraint(a.y, b.y);
};

export const sameLayout = (a: ViewportLayout, b: ViewportLayout) => {
  "worklet";
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height
  );
};

/**
 * How far apart two matrix entries may be and still count as the same write,
 * relative to the entry's scale.
 *
 * Every entry the step writes is a few float operations on the window and
 * the layout, so two computations of the same matrix (one chart reading back
 * another chart's write through its own layout, when charts share a
 * transformState) differ by a few ulps of the largest term: about 1e-16 of
 * k for a scale and of k * (|start| + size) for a translation. 1e-9 is seven
 * orders above that noise. A real write is still seen: a 1 px translation
 * while k * (|start| + size) < 1e9 (a 1000 px plot zoomed a million times),
 * and any scale write that changes k by more than a billionth of itself.
 */
const MATRIX_EPSILON = 1e-9;

const closeScale = (a: number, b: number) => {
  "worklet";
  const difference = Math.abs(a - b);
  return (
    Number.isFinite(difference) &&
    difference <= MATRIX_EPSILON * Math.max(Math.abs(a), Math.abs(b))
  );
};

const closeTranslate = (
  a: number,
  b: number,
  k: number,
  start: number,
  size: number,
) => {
  "worklet";
  const difference = Math.abs(a - b);
  return (
    Number.isFinite(difference) &&
    difference <=
      MATRIX_EPSILON *
        Math.max(Math.abs(a), Math.abs(b), k * (Math.abs(start) + size))
  );
};

/**
 * Whether two matrices show the same viewport within float noise (scale and
 * translation only, the entries the viewport writes). Anything not finite
 * compares as different.
 */
export const sameViewportMatrix = (
  a: Matrix4,
  b: Matrix4,
  layout: ViewportLayout,
) => {
  "worklet";
  const kx = Math.max(Math.abs(a[0]), Math.abs(b[0]));
  const ky = Math.max(Math.abs(a[5]), Math.abs(b[5]));
  return (
    closeScale(a[0], b[0]) &&
    closeScale(a[5], b[5]) &&
    closeTranslate(a[3], b[3], kx, layout.left, layout.width) &&
    closeTranslate(a[7], b[7], ky, layout.top, layout.height)
  );
};

/**
 * A matrix made for the plot `from`, for the plot `to`: the matrix that
 * shows in `to` the window the given one shows in `from`. Charts that share
 * a transformState show one window, each in its own plot, so each chart
 * draws the shared matrix through this.
 *
 * Returns the given matrix itself, not a copy, when either plot is missing
 * or not measured, or when they are equal: a lone chart draws exactly the
 * matrix that was written, with whatever else it holds.
 */
export const matrixOnPlot = (
  matrix: Matrix4,
  from: ViewportLayout | null,
  to: ViewportLayout | null,
): Matrix4 => {
  "worklet";
  if (
    from === null ||
    to === null ||
    !isViewportLayoutMeasured(from) ||
    !isViewportLayoutMeasured(to) ||
    sameLayout(from, to)
  ) {
    return matrix;
  }
  return matrixFromWindow(windowFromMatrix(matrix, from), to);
};
