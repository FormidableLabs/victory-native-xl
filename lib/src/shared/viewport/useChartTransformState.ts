import { type SharedValue, useSharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import { useMemo } from "react";
import { identity4, setScale } from "../../utils/transform";
import type { ChartFollow } from "./useChartFollowState";

export type ChartTransformState = {
  /** True while a pan gesture is active. */
  panActive: SharedValue<boolean>;
  /** True while a pinch gesture is active. */
  zoomActive: SharedValue<boolean>;
  /**
   * @deprecated No longer written. Kept for type compatibility; read
   * `window` or `matrix` instead.
   */
  origin: SharedValue<{ x: number; y: number }>;
  /**
   * The transform the chart content is drawn under, derived from `window`.
   * Writing it still works: the chart converts the new matrix back into the
   * window (applying any pan bounds and zoom limits) and writes the result.
   * For charts that share one state it is the matrix of one chart: the
   * first, in mount order, that has a layout. A chart with another plot area
   * draws its own matrix for the same window, and a write is read on that
   * first chart's plot area.
   */
  matrix: SharedValue<Matrix4>;
  /**
   * @deprecated No longer written. Kept for type compatibility; read
   * `window` or `matrix` instead.
   */
  offset: SharedValue<Matrix4>;
  /**
   * The visible part of the chart's plot, per axis, as fractions of the
   * untransformed plot: `{ x: [0, 1], y: [0, 1] }` is no pan or zoom. Read
   * only. It updates on the UI thread on every frame of a gesture or a
   * settle, and after each move from code. For charts that share one state
   * it is the same for every chart: fractions of each chart's own plot.
   */
  window: SharedValue<{ x: [number, number]; y: [number, number] }>;
  /**
   * "gesturing" while a pan or a pinch is active. "settling" while the view
   * moves on its own: a momentum glide, a rubber band's spring-back, an ease
   * onto the snap lattice or into new bounds, and an animated `setViewport`
   * or `resetViewport`. It is also "settling" for a quiet frame after an
   * immediate `setViewport` or `resetViewport` at rest, and after a write
   * to `matrix` at rest until a frame passes without another. Otherwise
   * "idle". Charts that share one state share the phase: it stays
   * "gesturing" or "settling" while any of them is. While follow mode is
   * on, it is "settling".
   */
  phase: SharedValue<"idle" | "gesturing" | "settling">;
  /** Follow mode, from useChartFollowState; none by default. */
  follow?: ChartFollow;
};

export type ChartTransformStateConfig = {
  scaleX?: number;
  scaleY?: number;
};
export const useChartTransformState = (
  config?: ChartTransformStateConfig,
): {
  state: ChartTransformState;
} => {
  // Every shared value is created once, so a re-render mid-gesture never
  // swaps out a flag that a gesture or a reaction holds.
  const panActive = useSharedValue(false);
  const zoomActive = useSharedValue(false);
  const origin = useSharedValue({ x: 0, y: 0 });
  // The initial scale is applied about the canvas origin; once the chart is
  // laid out it converts the matrix into a window.
  const matrix = useSharedValue<Matrix4>(
    setScale(identity4, config?.scaleX ?? 1, config?.scaleY ?? 1),
  );
  const offset = useSharedValue<Matrix4>(identity4);
  const window = useSharedValue<{ x: [number, number]; y: [number, number] }>({
    x: [0, 1],
    y: [0, 1],
  });
  const phase = useSharedValue<"idle" | "gesturing" | "settling">("idle");

  // A stable state object, so it can sit in dependency arrays.
  const state = useMemo(
    () => ({
      panActive,
      zoomActive,
      origin,
      matrix,
      offset,
      window,
      phase,
    }),
    [panActive, zoomActive, origin, matrix, offset, window, phase],
  );

  return { state };
};
