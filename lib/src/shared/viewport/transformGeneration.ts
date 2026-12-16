import type { Matrix4 } from "react-native-skia";
import type { ViewportPhase } from "./reduceChartViewport";
import {
  matrixOnPlot,
  sameLayout,
  viewportAxisLength,
  viewportAxisStart,
  type ViewportLayout,
  type ViewportSpan,
  type ViewportWindow,
} from "./viewportMath";

/** Ticks are rendered this many visible spans beyond each edge. */
export const TICK_COVERAGE = 0.5;
/** A span change beyond this fraction of the generated span regenerates. */
export const SPAN_TOLERANCE = 0.1;

/** `start` and `end` are the current span's, as numbers, so nothing allocates. */
const axisNeedsRegeneration = (
  generated: ViewportSpan,
  start: number,
  end: number,
) => {
  "worklet";
  const generatedSpan = generated[1] - generated[0];
  const currentSpan = end - start;
  if (Math.abs(currentSpan / generatedSpan - 1) > SPAN_TOLERANCE) return true;
  // Half way into the coverage, so the leading edge still has ticks while
  // React renders the next set.
  const margin = (TICK_COVERAGE / 2) * generatedSpan;
  return start < generated[0] - margin || end > generated[1] + margin;
};

/**
 * The window and plot layout the transform was last sent to React for, and
 * that transform: the components of the matrix the chart draws.
 */
export type TransformGeneration = {
  window: ViewportWindow;
  layout: ViewportLayout;
  transform: { kx: number; ky: number; tx: number; ty: number };
};

/**
 * The transform provider's gate: whether to send the chart's transform to
 * React. Charts that share a transformState share its window; the state's
 * matrix shows it on `plot`, one chart's plot, so the gate first makes the
 * matrix for this chart's own plot layout and judges that. Returns the
 * generation to record when it sends, otherwise null.
 *
 * It waits until the chart has applied a plot layout, then sends the first
 * time, whenever the plot layout changes (the window is resize-invariant but
 * the matrix that shows it is not), whenever the axes need a new tick set
 * (the window moved more than a quarter of the generated span, or a span
 * changed by more than SPAN_TOLERANCE), and whenever the phase is "idle" and
 * the window is not the one last sent, so the values are exact at rest, on
 * every chart that shares the state: after every gesture and every settle,
 * and after a bounds or zoom-limit change that moves the view at rest. That
 * is no send per frame: an animation that writes the matrix at rest is a
 * settle, so the phase is not "idle" while it runs. For a chart on the plot
 * the matrix is made for, nothing allocates unless it sends.
 */
export const nextTransformGeneration = (
  generated: TransformGeneration | null,
  current: {
    /** The transformState's matrix. */
    matrix: Matrix4;
    /** The plot that matrix is made for; null while the state has none. */
    plot: ViewportLayout | null;
    /** The plot layout this chart's viewport last applied. */
    layout: ViewportLayout | null;
    phase?: ViewportPhase;
  },
): TransformGeneration | null => {
  "worklet";
  const { layout, phase } = current;
  if (layout === null) return null;
  const matrix = matrixOnPlot(current.matrix, current.plot, layout);
  const x0 = viewportAxisStart(matrix[0], matrix[3], layout.left, layout.width);
  const x1 = x0 + viewportAxisLength(matrix[0]);
  const y0 = viewportAxisStart(matrix[5], matrix[7], layout.top, layout.height);
  const y1 = y0 + viewportAxisLength(matrix[5]);

  const send =
    generated === null ||
    !sameLayout(generated.layout, layout) ||
    axisNeedsRegeneration(generated.window.x, x0, x1) ||
    axisNeedsRegeneration(generated.window.y, y0, y1) ||
    (phase === "idle" &&
      !(
        generated.window.x[0] === x0 &&
        generated.window.x[1] === x1 &&
        generated.window.y[0] === y0 &&
        generated.window.y[1] === y1
      ));
  return send
    ? {
        window: { x: [x0, x1], y: [y0, y1] },
        layout,
        transform: {
          kx: matrix[0],
          ky: matrix[5],
          tx: matrix[3],
          ty: matrix[7],
        },
      }
    : null;
};
