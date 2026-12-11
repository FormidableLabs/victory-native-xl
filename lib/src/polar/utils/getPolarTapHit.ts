import {
  getSliceCornerRadii,
  type SliceGeometry,
} from "../../pie/utils/sliceGeometry";
import type { PolarHitLayer } from "./getPolarPressHit";

const RADIANS = Math.PI / 180;

const mod360 = (value: number) => {
  "worklet";

  const result = ((value % 360) + 360) % 360;
  return result === 360 ? 0 : result;
};

/**
 * Whether a corner circle rounds `p` off a slice. The circle of radius `c`,
 * centred `distance` from the slice centre at `delta` degrees inside the edge,
 * touches the edge and an arc; the corner cut off lies between the edge and the
 * circle's angle (`t < delta`, `t` measured inward from the edge), on the
 * corner's side of the circle's tangent point on the edge (`beyond` the
 * projection `distance·cos δ`), and outside the circle. Angles in degrees, `p`
 * relative to the slice centre.
 */
const isCutByCorner = (
  dx: number,
  dy: number,
  t: number,
  edge: number,
  inward: number,
  c: number,
  distance: number,
  delta: number,
  outer: boolean,
) => {
  "worklet";

  if (!(c > 0) || t >= delta) return false;
  const projection =
    dx * Math.cos(edge * RADIANS) + dy * Math.sin(edge * RADIANS);
  const tangent = distance * Math.cos(delta * RADIANS);
  if (outer ? projection <= tangent : projection >= tangent) return false;
  const angle = (edge + inward * delta) * RADIANS;
  const qx = distance * Math.cos(angle);
  const qy = distance * Math.sin(angle);
  return Math.hypot(dx - qx, dy - qy) > c;
};

/**
 * Whether `point` lies inside the shape `buildSlicePath` draws for
 * `geometry`: the ring between the radii, the slot less half the pad at each
 * end, less the rounded-off corners; a full circle is the whole ring.
 * Analytic, so it runs on any thread without building a path; a headless
 * property test checks it against `buildSlicePath(geometry).contains`.
 */
export const isPointInSlice = (
  point: { x: number; y: number },
  geometry: SliceGeometry,
) => {
  "worklet";

  const { radius, innerRadius } = geometry;
  const dx = point.x - geometry.cx;
  const dy = point.y - geometry.cy;
  const d = Math.hypot(dx, dy);
  if (!(d <= radius) || d < innerRadius) return false;
  if (geometry.sliceIsEntireCircle) return true;

  const dir = geometry.endAngle < geometry.startAngle ? -1 : 1;
  const half =
    geometry.padAngle > 0
      ? Math.min(
          geometry.padAngle,
          Math.abs(geometry.endAngle - geometry.startAngle),
        ) / 2
      : 0;
  const a0 = geometry.startAngle + dir * half;
  const a1 = geometry.endAngle - dir * half;
  const span = dir * (a1 - a0);
  if (!(span > 0)) return false;
  const theta = d === 0 ? 0 : Math.atan2(dy, dx) / RADIANS;
  const rel = mod360(dir * (theta - a0));
  if (rel > span) return false;

  if (!(geometry.cornerRadius > 0)) return true;
  const corners = getSliceCornerRadii(
    geometry.cornerRadius,
    radius,
    innerRadius,
    a1 - a0,
  );
  const outerDelta =
    corners.outer > 0
      ? Math.asin(corners.outer / (radius - corners.outer)) / RADIANS
      : 0;
  const innerDelta =
    corners.inner > 0 && innerRadius > 0
      ? Math.asin(corners.inner / (innerRadius + corners.inner)) / RADIANS
      : 0;
  const outerDistance = radius - corners.outer;
  const innerDistance = innerRadius + corners.inner;
  // Each end: its edge angle, the inward direction, and `t` from the edge.
  for (let end = 0; end < 2; end++) {
    const edge = end === 0 ? a0 : a1;
    const inward = end === 0 ? dir : -dir;
    const t = end === 0 ? rel : span - rel;
    if (
      isCutByCorner(
        dx,
        dy,
        t,
        edge,
        inward,
        corners.outer,
        outerDistance,
        outerDelta,
        true,
      ) ||
      (innerRadius > 0 &&
        isCutByCorner(
          dx,
          dy,
          t,
          edge,
          inward,
          corners.inner,
          innerDistance,
          innerDelta,
          false,
        ))
    ) {
      return false;
    }
  }
  return true;
};

/**
 * The slice whose drawn shape contains `point` (canvas coordinates, already
 * inverted through the chart transform) in the topmost layer that has one:
 * its layer's index in `layers` and its data index, or -1 for both. The
 * hole, pad gaps, rounded-off corners and the outside miss. As for the
 * press, only slices with a positive, finite value and sweep can be hit, so
 * zero-value slices (which draw nothing) never are; hittable slices in one
 * layer never overlap.
 */
export const getPolarDrawnHit = (
  point: { x: number; y: number },
  layers: readonly PolarHitLayer[],
) => {
  "worklet";

  // Layers are in registration order, so the last one is drawn on top.
  for (let l = layers.length - 1; l >= 0; l--) {
    const layer = layers[l];
    if (layer === undefined) continue;
    const s = layer.sweep < 0 ? -1 : 1;
    for (let i = 0; i < layer.slices.length; i++) {
      const slice = layer.slices[i];
      if (slice === undefined) continue;
      const width = s * (slice.end - slice.start);
      if (!(width > 0) || !Number.isFinite(width)) continue;
      if (!(slice.value > 0) || !Number.isFinite(slice.value)) continue;
      if (isPointInSlice(point, slice.geometry)) {
        return { layerIndex: l, matchedIndex: i };
      }
    }
  }
  return { layerIndex: -1, matchedIndex: -1 };
};

/** The polar tap hit: the data index of `getPolarDrawnHit`'s slice, or -1. */
export const getPolarTapHit = (
  point: { x: number; y: number },
  layers: readonly PolarHitLayer[],
) => {
  "worklet";
  return getPolarDrawnHit(point, layers).matchedIndex;
};
