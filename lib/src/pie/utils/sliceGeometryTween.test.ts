import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePieSlices } from "./computePieSlices";
import type { SliceGeometry } from "./buildSlicePath";
import { enteringSliceGeometry, lerpSliceGeometry } from "./sliceGeometryTween";

// A slice added after the first render grows in from the end of the
// previous data's sweep, so during the tween the slots stay contiguous: no
// overlap with the shrinking neighbours and no hole.

const SEED = 20261027;

const layout = (
  values: number[],
  sweep: { startAngle: number; circleSweepDegrees: number; padAngle: number },
) =>
  computePieSlices({
    data: values.map((value, i) => ({ value, label: `${i}`, color: "red" })),
    valueKey: "value",
    labelKey: "label",
    colorKey: "color",
    innerRadius: 40,
    radius: 100,
    center: { x: 100, y: 100 },
    ...sweep,
  }).map(
    // getSliceGeometry, without loading Skia in a unit test.
    (slice): SliceGeometry => ({
      cx: slice.center.x,
      cy: slice.center.y,
      innerRadius: slice.innerRadius,
      radius: slice.radius,
      startAngle: slice.startAngle,
      endAngle: slice.endAngle,
      padAngle: slice.padAngle ?? 0,
      cornerRadius: slice.cornerRadius ?? 0,
      sliceIsEntireCircle: slice.sliceIsEntireCircle,
    }),
  );

/** Where `PieChart` starts an entering slice. */
const enterAngle = (previous: SliceGeometry[], startAngle: number) =>
  previous.length > 0 ? previous[previous.length - 1]!.endAngle : startAngle;

const frames = (
  before: SliceGeometry[],
  after: SliceGeometry[],
  startAngle: number,
  t: number,
) => {
  const angle = enterAngle(before, startAngle);
  return after.map((to, i) =>
    lerpSliceGeometry(before[i] ?? enteringSliceGeometry(to, angle), to, t),
  );
};

/** `end` is where the last slot must end; null while slices grow in from nothing. */
const expectContiguous = (
  slots: SliceGeometry[],
  start: number,
  end: number | null,
) => {
  expect(slots[0]!.startAngle).toBeCloseTo(start, 9);
  for (let i = 1; i < slots.length; i++) {
    expect(
      slots[i]!.startAngle,
      `slot ${i} starts at ${i - 1}'s end`,
    ).toBeCloseTo(slots[i - 1]!.endAngle, 9);
  }
  if (end !== null) {
    expect(slots[slots.length - 1]!.endAngle).toBeCloseTo(end, 9);
  }
};

describe("entering slices", () => {
  it("start with zero sweep at the enter angle", () => {
    const [target] = layout([1, 2], {
      startAngle: 30,
      circleSweepDegrees: 360,
      padAngle: 6,
    });
    expect(enteringSliceGeometry(target!, 250)).toEqual({
      ...target,
      startAngle: 250,
      endAngle: 250,
      padAngle: 0,
      sliceIsEntireCircle: false,
    });
  });

  it("keeps [1,1,1] -> [1,1,1,1] contiguous mid-tween", () => {
    const sweep = { startAngle: 0, circleSweepDegrees: 360, padAngle: 0 };
    const before = layout([1, 1, 1], sweep);
    const after = layout([1, 1, 1, 1], sweep);
    const mid = frames(before, after, 0, 0.5);
    // Slice 2 shrinks from [240, 360] to [180, 270]; slice 3 grows from 360.
    expect(mid[2]).toMatchObject({ startAngle: 210, endAngle: 315 });
    expect(mid[3]).toMatchObject({ startAngle: 315, endAngle: 360 });
    expectContiguous(mid, 0, 360);
  });

  it("grows the first slices from startAngle when there was no data", () => {
    const sweep = { startAngle: 45, circleSweepDegrees: -270, padAngle: 0 };
    const after = layout([1, 2, 3], sweep);
    for (const t of [0.25, 0.5, 0.75]) {
      const slots = frames([], after, 45, t);
      expectContiguous(slots, 45, null);
      // Every slot grows from 45, so the sweep so far is t of the target.
      expect(slots[2]!.endAngle).toBeCloseTo(45 - 270 * t, 9);
    }
  });

  it("keeps the slots contiguous for any add, sweep, direction and pad", () => {
    const values = fc.array(fc.integer({ min: 1, max: 50 }), {
      minLength: 0,
      maxLength: 6,
    });
    fc.assert(
      fc.property(
        values,
        fc.array(fc.integer({ min: 1, max: 50 }), {
          minLength: 1,
          maxLength: 4,
        }),
        values,
        fc.double({ min: -360, max: 360, noNaN: true }),
        fc.oneof(
          fc.constantFrom(360, -360),
          fc.double({ min: 10, max: 359, noNaN: true }),
          fc.double({ min: -359, max: -10, noNaN: true }),
        ),
        fc.constantFrom(0, 6),
        (old, added, reweighted, startAngle, circleSweepDegrees, padAngle) => {
          // New data: the old length plus at least one, with new values.
          const next = old
            .map((value, i) => reweighted[i] ?? value)
            .concat(added);
          const sweep = { startAngle, circleSweepDegrees, padAngle };
          const before = layout(old, sweep);
          const after = layout(next, sweep);
          for (const t of [0.25, 0.5, 0.75]) {
            expectContiguous(
              frames(before, after, startAngle, t),
              startAngle,
              old.length > 0 ? startAngle + circleSweepDegrees : null,
            );
          }
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });
});

describe("lerpSliceGeometry radii under an overshooting spring", () => {
  const slice = (innerRadius: number, radius: number): SliceGeometry => ({
    cx: 100,
    cy: 100,
    innerRadius,
    radius,
    startAngle: 0,
    endAngle: 90,
    padAngle: 0,
    cornerRadius: 0,
    sliceIsEntireCircle: false,
  });

  it("keeps the inner radius at most the outer radius past the target", () => {
    // A donut that thickens its hole while its outer radius shrinks.
    const tweened = lerpSliceGeometry(slice(20, 100), slice(55, 60), 1.3);
    expect(tweened.radius).toBeCloseTo(48, 9);
    expect(tweened.innerRadius).toBe(tweened.radius);
  });

  it("keeps 0 ≤ innerRadius ≤ radius for any overshoot", () => {
    const radii = fc
      .tuple(
        fc.double({ min: 0, max: 200, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
      )
      .map(([radius, ratio]) => [radius * ratio, radius] as const);
    fc.assert(
      fc.property(
        radii,
        radii,
        fc.double({ min: -0.6, max: 1.6, noNaN: true }),
        ([fromInner, fromOuter], [toInner, toOuter], progress) => {
          const { innerRadius, radius } = lerpSliceGeometry(
            slice(fromInner, fromOuter),
            slice(toInner, toOuter),
            progress,
          );
          expect(innerRadius).toBeGreaterThanOrEqual(0);
          expect(innerRadius).toBeLessThanOrEqual(radius);
        },
      ),
      { seed: SEED },
    );
  });
});
