import type { SliceGeometry } from "./buildSlicePath";

/**
 * The slice geometry at `progress` between `from` (0) and `to` (1): every
 * number moves linearly, so a spring's overshoot carries on past the ends, with
 * the sweep clamped to [0, 360] there. At exactly 0 and 1 it is `from` and `to`
 * themselves, so the last frame is the static path of the target.
 */
export const lerpSliceGeometry = (
  from: SliceGeometry,
  to: SliceGeometry,
  progress: number,
): SliceGeometry => {
  "worklet";

  if (progress === 0) return from;
  if (progress === 1) return to;
  const mix = (a: number, b: number) => a + (b - a) * progress;
  const startAngle = mix(from.startAngle, to.startAngle);
  let endAngle = mix(from.endAngle, to.endAngle);
  if (progress < 0 || progress > 1) {
    // An overshoot never reverses a slice or wraps it past a full circle: the
    // sweep stays in [0, 360] in the target's direction.
    const direction =
      Math.sign(to.endAngle - to.startAngle) ||
      Math.sign(from.endAngle - from.startAngle) ||
      1;
    const sweep = direction * (endAngle - startAngle);
    endAngle = startAngle + direction * Math.min(360, Math.max(0, sweep));
  }

  // An overshoot never makes a length negative, or the hole wider than the
  // slice.
  const radius = Math.max(0, mix(from.radius, to.radius));

  return {
    cx: mix(from.cx, to.cx),
    cy: mix(from.cy, to.cy),
    innerRadius: Math.min(
      radius,
      Math.max(0, mix(from.innerRadius, to.innerRadius)),
    ),
    radius,
    startAngle,
    endAngle,
    padAngle: Math.max(0, mix(from.padAngle, to.padAngle)),
    cornerRadius: Math.max(0, mix(from.cornerRadius, to.cornerRadius)),
    // As computePieSlices decides it, and kept between two full circles
    // that rounding could leave a hair short of 360.
    sliceIsEntireCircle:
      (from.sliceIsEntireCircle && to.sliceIsEntireCircle) ||
      Math.abs(endAngle - startAngle) >= 360,
  };
};

/**
 * Where a slice added after the chart's first render starts: zero sweep at
 * `enterAngle`, the end of the previous data's sweep (or the chart's start
 * angle when it had no slices), so it grows into place while its neighbours
 * make room.
 */
export const enteringSliceGeometry = (
  target: SliceGeometry,
  enterAngle: number,
) => {
  "worklet";

  return {
    ...target,
    startAngle: enterAngle,
    endAngle: enterAngle,
    padAngle: 0,
    sliceIsEntireCircle: false,
  };
};

const isSameSliceGeometry = (a: SliceGeometry, b: SliceGeometry) => {
  "worklet";

  return (
    a.cx === b.cx &&
    a.cy === b.cy &&
    a.innerRadius === b.innerRadius &&
    a.radius === b.radius &&
    a.startAngle === b.startAngle &&
    a.endAngle === b.endAngle &&
    a.padAngle === b.padAngle &&
    a.cornerRadius === b.cornerRadius &&
    a.sliceIsEntireCircle === b.sliceIsEntireCircle
  );
};

/**
 * A new target for a tween at `progress`: the next tween starts from the frame
 * drawn now, not from the previous target. When that frame already is the
 * target there is nothing to animate.
 */
export const retargetSliceTween = (
  from: SliceGeometry,
  to: SliceGeometry,
  progress: number,
  next: SliceGeometry,
) => {
  "worklet";

  const current = lerpSliceGeometry(from, to, progress);
  if (isSameSliceGeometry(current, next)) {
    return { from: next, to: next, progress: 1, animate: false };
  }
  return { from: current, to: next, progress: 0, animate: true };
};
