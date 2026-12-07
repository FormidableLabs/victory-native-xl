import type { PieSliceData } from "../PieSlice";

/**
 * Everything a slice path is built from. Angles are degrees (0 = 3 o'clock,
 * increasing clockwise); radii and the centre are canvas pixels.
 */
export type SliceGeometry = {
  cx: number;
  cy: number;
  innerRadius: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  /** Degrees left out of the slot, half at each end. */
  padAngle: number;
  /** Requested corner radius in pixels; each corner clamps it. */
  cornerRadius: number;
  sliceIsEntireCircle: boolean;
};

export const getSliceGeometry = (slice: PieSliceData): SliceGeometry => ({
  cx: slice.center.x,
  cy: slice.center.y,
  innerRadius: slice.innerRadius,
  radius: slice.radius,
  startAngle: slice.startAngle,
  endAngle: slice.endAngle,
  padAngle: slice.padAngle ?? 0,
  cornerRadius: slice.cornerRadius ?? 0,
  sliceIsEntireCircle: slice.sliceIsEntireCircle,
});

/**
 * The outer and inner corner radii of a slice whose drawn arc sweeps `sweep`
 * degrees. A corner circle touches the arc and the radial edge; for a slice
 * narrower than a half circle the corners shrink so the two at each radius meet
 * at most on the slice's middle.
 */
export const getSliceCornerRadii = (
  cornerRadius: number,
  radius: number,
  innerRadius: number,
  sweep: number,
) => {
  "worklet";

  const c0 = Math.min(cornerRadius, (radius - innerRadius) / 2);
  if (!(c0 > 0)) return { outer: 0, inner: 0 };
  const halfSweep = (Math.abs(sweep) / 2) * (Math.PI / 180);
  if (halfSweep >= Math.PI / 2) {
    return { outer: c0, inner: innerRadius > 0 ? c0 : 0 };
  }
  const sinHalf = Math.sin(halfSweep);
  return {
    outer: Math.min(c0, (radius * sinHalf) / (1 + sinHalf)),
    inner:
      innerRadius > 0
        ? Math.min(c0, (innerRadius * sinHalf) / (1 - sinHalf))
        : 0,
  };
};
