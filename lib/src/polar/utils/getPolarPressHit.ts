import type { PieSliceData } from "../../pie/PieSlice";
import {
  getSliceGeometry,
  type SliceGeometry,
} from "../../pie/utils/sliceGeometry";

/**
 * The press geometry of one `Pie.Chart`, as it registers with its
 * `PolarChart`. Angles are degrees, 0 = 3 o'clock, increasing clockwise;
 * radii and the centre are canvas pixels before the chart transform.
 * Internal: not exported from the package root.
 */
export type PolarHitLayer = {
  /** Registration counter; lower = earlier. Breaks layer-choice ties. */
  order: number;
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  /** The `Pie.Chart` `startAngle`, unnormalised. */
  startAngle: number;
  /** `circleSweepDegrees`; negative runs counterclockwise. */
  sweep: number;
  /**
   * Each slice's slot, by data index, and the geometry its path is drawn from
   * (the tap hit tests the drawn shape).
   */
  slices: {
    start: number;
    end: number;
    value: number;
    padAngle: number;
    geometry: SliceGeometry;
  }[];
};

export type PolarPressHit = {
  /** Index into `layers` of the chosen layer; -1 with no layer. */
  layerIndex: number;
  /** Data index of the matched slice in the chosen layer; -1 for none. */
  matchedIndex: number;
  /** The pointer's angle from the chosen layer's centre, degrees in [0, 360). */
  angle: number;
  /** The pointer's distance from the chosen layer's centre. */
  radius: number;
  /** The matched slice's centroid; (0, 0) with no match. */
  centroid: { x: number; y: number };
};

/** The hit layer for a `Pie.Chart`'s computed slices. */
export const createPolarHitLayer = ({
  order,
  slices,
  center,
  innerRadius,
  outerRadius,
  startAngle,
  sweep,
}: {
  order: number;
  slices: readonly PieSliceData[];
  center: { x: number; y: number };
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  sweep: number;
}): PolarHitLayer => ({
  order,
  cx: center.x,
  cy: center.y,
  innerRadius,
  outerRadius,
  startAngle,
  sweep,
  slices: slices.map((slice) => ({
    start: slice.startAngle,
    end: slice.endAngle,
    value: Number(slice.value),
    padAngle: slice.padAngle ?? 0,
    // The same call Pie.Slice draws with, so the press, the tap and the
    // drawing cannot disagree.
    geometry: getSliceGeometry(slice),
  })),
});

const mod360 = (value: number) => {
  "worklet";

  const result = ((value % 360) + 360) % 360;
  // A tiny negative input rounds up to exactly 360.
  return result === 360 ? 0 : result;
};

const getLayerDistance = (layer: PolarHitLayer, r: number) => {
  "worklet";

  if (r < layer.innerRadius) return layer.innerRadius - r;
  if (r > layer.outerRadius) return r - layer.outerRadius;
  return 0;
};

const getMatchedSlice = (layer: PolarHitLayer, theta: number) => {
  "worklet";

  const s = layer.sweep < 0 ? -1 : 1;
  const span = Math.min(Math.abs(layer.sweep), 360);
  let rel = mod360(s * (theta - layer.startAngle));
  if (span < 360 && rel > span) {
    // Outside a partial sweep: the nearer end; a tie goes to the end.
    rel = rel - span <= 360 - rel ? span : 0;
  }

  let lastHittable = -1;
  for (let i = 0; i < layer.slices.length; i++) {
    const slice = layer.slices[i];
    if (slice === undefined) continue;
    const width = s * (slice.end - slice.start);
    // Hittable: a positive, finite sweep and value. The value check only
    // matters when the values sum below zero, where computePieSlices gives the
    // negative values the forward sweeps.
    if (!(width > 0) || !Number.isFinite(width)) continue;
    if (!(slice.value > 0) || !Number.isFinite(slice.value)) continue;
    const low = s * (slice.start - layer.startAngle);
    const high = s * (slice.end - layer.startAngle);
    if (low <= rel && rel < high) return i;
    lastHittable = i;
  }
  // The slots cover [0, span) without gaps, so only `rel = span` (or a
  // float gap just below it, where the summed slices end short of the
  // sweep) reaches here: the last hittable slice.
  return lastHittable;
};

/**
 * The press hit for `point` on the layer at `layerIndex`: the pointer's
 * angle and distance from that layer's centre, and the slice `slice` (by
 * default the one under the pointer's angle) with its centroid.
 */
export const getPolarLayerHit = (
  point: { x: number; y: number },
  layers: readonly PolarHitLayer[],
  layerIndex: number,
  slice?: number,
): PolarPressHit => {
  "worklet";

  const layer = layers[layerIndex];
  if (!layer) {
    return {
      layerIndex: -1,
      matchedIndex: -1,
      angle: 0,
      radius: 0,
      centroid: { x: 0, y: 0 },
    };
  }

  const dx = point.x - layer.cx;
  const dy = point.y - layer.cy;
  // At the exact centre the angle is 0; atan2 of signed zeros would give 180.
  const angle =
    dx === 0 && dy === 0 ? 0 : mod360((Math.atan2(dy, dx) * 180) / Math.PI);
  const radius = Math.hypot(dx, dy);
  const matchedIndex = slice ?? getMatchedSlice(layer, angle);
  const matched = layer.slices[matchedIndex];
  if (!matched) {
    return {
      layerIndex,
      matchedIndex: -1,
      angle,
      radius,
      centroid: { x: 0, y: 0 },
    };
  }

  const middle = (((matched.start + matched.end) / 2) * Math.PI) / 180;
  const centroidRadius = (layer.innerRadius + layer.outerRadius) / 2;
  return {
    layerIndex,
    matchedIndex,
    angle,
    radius,
    centroid: {
      x: layer.cx + centroidRadius * Math.cos(middle),
      y: layer.cy + centroidRadius * Math.sin(middle),
    },
  };
};

/**
 * The polar press hit for a pointer in canvas coordinates (already inverted
 * through the chart transform): the nearest layer by radius, then the slice
 * under the pointer's angle. The radius never rejects a match, so the hole,
 * the outside and pad gaps select by angle.
 */
export const getPolarPressHit = (
  point: { x: number; y: number },
  layers: readonly PolarHitLayer[],
): PolarPressHit => {
  "worklet";

  let layerIndex = -1;
  let bestDistance = Infinity;
  let bestOrder = Infinity;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer === undefined) continue;
    const d = getLayerDistance(
      layer,
      Math.hypot(point.x - layer.cx, point.y - layer.cy),
    );
    if (
      layerIndex === -1 ||
      d < bestDistance ||
      (d === bestDistance && layer.order < bestOrder)
    ) {
      layerIndex = i;
      bestDistance = d;
      bestOrder = layer.order;
    }
  }

  return getPolarLayerHit(point, layers, layerIndex);
};
