import {
  FillType,
  Skia,
  type SkPath,
  type SkPathBuilder,
  type SkRect,
} from "react-native-skia";
import { getSliceCornerRadii, type SliceGeometry } from "./sliceGeometry";

// The geometry has no Skia dependency, so the polar tap hit can use it on
// any thread; it is re-exported here for the slice path's callers.
export {
  getSliceCornerRadii,
  getSliceGeometry,
  type SliceGeometry,
} from "./sliceGeometry";

const DEGREES = 180 / Math.PI;

/**
 * `arcToOval` for any sweep. An arc of more than 359° collapses to nothing
 * at some start angles (a float near the full turn), so it is drawn as two
 * halves; shorter arcs are one call, as before.
 */
const addArc = (
  builder: SkPathBuilder,
  oval: SkRect,
  start: number,
  sweep: number,
) => {
  "worklet";

  if (Math.abs(sweep) > 359) {
    builder.arcToOval(oval, start, sweep / 2, false);
    builder.arcToOval(oval, start + sweep / 2, sweep / 2, false);
  } else {
    builder.arcToOval(oval, start, sweep, false);
  }
};

/**
 * A slice with rounded corners, from `a0` to `a1` (the drawn arc). Each
 * corner is an arc of its corner circle: an outer one centred `R - c` from
 * the centre, an inner one `r + c`, and `δ` (the angle from the edge to the
 * corner centre) satisfies `sin δ = c / (R - c)` or `c / (r + c)`.
 */
const buildRoundedSlicePath = (
  geometry: SliceGeometry,
  a0: number,
  a1: number,
  outer: number,
  inner: number,
): SkPath => {
  "worklet";

  const { cx, cy, radius, innerRadius } = geometry;
  const dir = a1 < a0 ? -1 : 1;
  const builder = Skia.PathBuilder.Make();
  const circle = (x: number, y: number, r: number) =>
    Skia.XYWHRect(x - r, y - r, r * 2, r * 2);
  const at = (degrees: number, distance: number) => ({
    x: cx + distance * Math.cos(degrees / DEGREES),
    y: cy + distance * Math.sin(degrees / DEGREES),
  });

  // Outer arc between the corners, then the corner at a1.
  const outerDelta =
    outer > 0 ? Math.asin(outer / (radius - outer)) * DEGREES : 0;
  addArc(
    builder,
    circle(cx, cy, radius),
    a0 + dir * outerDelta,
    a1 - a0 - 2 * dir * outerDelta,
  );
  if (outer > 0) {
    const centre = at(a1 - dir * outerDelta, radius - outer);
    builder.arcToOval(
      circle(centre.x, centre.y, outer),
      a1 - dir * outerDelta,
      dir * (90 + outerDelta),
      false,
    );
  }

  if (innerRadius > 0) {
    // Corner at a1, inner arc back towards a0, corner at a0.
    const innerDelta =
      inner > 0 ? Math.asin(inner / (innerRadius + inner)) * DEGREES : 0;
    if (inner > 0) {
      const centre = at(a1 - dir * innerDelta, innerRadius + inner);
      builder.arcToOval(
        circle(centre.x, centre.y, inner),
        a1 + dir * 90,
        dir * (90 - innerDelta),
        false,
      );
    }
    addArc(
      builder,
      circle(cx, cy, innerRadius),
      a1 - dir * innerDelta,
      a0 - a1 + 2 * dir * innerDelta,
    );
    if (inner > 0) {
      const centre = at(a0 + dir * innerDelta, innerRadius + inner);
      builder.arcToOval(
        circle(centre.x, centre.y, inner),
        a0 + dir * innerDelta + 180,
        dir * (90 - innerDelta),
        false,
      );
    }
  } else {
    builder.lineTo(cx, cy);
  }

  if (outer > 0) {
    // Up the edge at a0 and round into the outer arc.
    const centre = at(a0 + dir * outerDelta, radius - outer);
    builder.arcToOval(
      circle(centre.x, centre.y, outer),
      a0 - dir * 90,
      dir * (90 + outerDelta),
      false,
    );
  }
  builder.close();

  return builder.build();
};

/**
 * The path of one slice. The only slice path code: `useSlicePath` calls it
 * on the JS thread, and an animated slice on the UI thread.
 */
export const buildSlicePath = (geometry: SliceGeometry): SkPath => {
  "worklet";

  const { cx, cy, radius, innerRadius } = geometry;
  let { startAngle, endAngle } = geometry;
  if (geometry.padAngle > 0) {
    // The drawn arc is the slot less half the pad at each end, in the sweep's
    // direction, so the edges stay radial.
    const direction = endAngle < startAngle ? -1 : 1;
    const half =
      Math.min(geometry.padAngle, Math.abs(endAngle - startAngle)) / 2;
    startAngle += direction * half;
    endAngle -= direction * half;
  }

  if (geometry.cornerRadius > 0 && !geometry.sliceIsEntireCircle) {
    const corners = getSliceCornerRadii(
      geometry.cornerRadius,
      radius,
      innerRadius,
      endAngle - startAngle,
    );
    if (corners.outer > 0 || corners.inner > 0) {
      return buildRoundedSlicePath(
        geometry,
        startAngle,
        endAngle,
        corners.outer,
        corners.inner,
      );
    }
  }
  const builder = Skia.PathBuilder.Make();
  const outerOval = Skia.XYWHRect(
    cx - radius,
    cy - radius,
    radius * 2,
    radius * 2,
  );
  const innerOval = Skia.XYWHRect(
    cx - innerRadius,
    cy - innerRadius,
    innerRadius * 2,
    innerRadius * 2,
  );

  if (geometry.sliceIsEntireCircle) {
    // A full circle is its ovals only. An arc of ±360° here would add a
    // contour that cancels the disc or fills the hole at most start angles.
    builder.addOval(outerOval);
    if (innerRadius > 0) {
      builder.addOval(innerOval);
      builder.setFillType(FillType.EvenOdd);
    }
    return builder.build();
  }

  // The outer arc, then the inner arc in reverse, or (no inner radius) a
  // line back to the centre, as a traditional pie slice.
  addArc(builder, outerOval, startAngle, endAngle - startAngle);
  if (innerRadius > 0) {
    addArc(builder, innerOval, endAngle, startAngle - endAngle);
  } else {
    builder.lineTo(cx, cy);
  }

  return builder.build();
};
