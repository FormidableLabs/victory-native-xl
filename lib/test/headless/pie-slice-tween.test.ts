import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as React from "react";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildSlicePath,
  getSliceGeometry,
  type SliceGeometry,
} from "../../src/pie/utils/buildSlicePath";
import {
  enteringSliceGeometry,
  lerpSliceGeometry,
  retargetSliceTween,
} from "../../src/pie/utils/sliceGeometryTween";
import {
  type EnterState,
  type PieGridCapture,
  type PieGridOptions,
  pieRows,
  renderPieGridChart,
} from "./fixtures/pieGrid";
import { mountPieScene } from "./utils/pieScene";

// An animated slice tweens its geometry and rebuilds the path with
// buildSlicePath every frame. The tween tests run the pure tween as plain JS;
// the enter tests mount Pie.Chart with the Reanimated stub (an animation lands
// on its end value at once, so a render shows the state before the effect that
// starts it).

const TWEEN_SEED = 20261029;
const RUNS = 300;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const NUMERIC_FIELDS = [
  "cx",
  "cy",
  "innerRadius",
  "radius",
  "startAngle",
  "endAngle",
  "padAngle",
  "cornerRadius",
] as const;

const geometryArb: fc.Arbitrary<SliceGeometry> = fc
  .record({
    cx: fc.double({ min: 0, max: 400, noNaN: true }),
    cy: fc.double({ min: 0, max: 400, noNaN: true }),
    radius: fc.double({ min: 20, max: 200, noNaN: true }),
    hole: fc.double({ min: 0, max: 0.9, noNaN: true }),
    startAngle: fc.double({ min: -360, max: 360, noNaN: true }),
    sweep: fc.double({ min: -359, max: 359, noNaN: true }),
    padAngle: fc.oneof(
      fc.constant(0),
      fc.double({ min: 0, max: 20, noNaN: true }),
    ),
    cornerRadius: fc.oneof(
      fc.constant(0),
      fc.double({ min: 0, max: 40, noNaN: true }),
    ),
  })
  .map((g) => ({
    cx: g.cx,
    cy: g.cy,
    innerRadius: g.radius * g.hole,
    radius: g.radius,
    startAngle: g.startAngle,
    endAngle: g.startAngle + g.sweep,
    padAngle: g.padAngle,
    cornerRadius: g.cornerRadius,
    sliceIsEntireCircle: false,
  }));

const progressArb = fc.double({ min: 0, max: 1, noNaN: true });
const svg = (geometry: SliceGeometry) => buildSlicePath(geometry).toSVGString();

describe("lerpSliceGeometry", () => {
  it("is the start geometry at 0 and the target at 1, exactly", () => {
    fc.assert(
      fc.property(geometryArb, geometryArb, (from, to) => {
        expect(lerpSliceGeometry(from, to, 0)).toBe(from);
        expect(lerpSliceGeometry(from, to, 1)).toBe(to);
      }),
      { seed: TWEEN_SEED, numRuns: RUNS },
    );
  });

  it("ends on the static path of the target slice", async () => {
    const before = await renderSlices([10, 20, 30], { innerRadius: "40%" });
    const after = await renderSlices([30, 5, 25], { innerRadius: "40%" });
    after.forEach((slice, index) => {
      const from = getSliceGeometry(before[index]!);
      const to = getSliceGeometry(slice);
      expect(svg(lerpSliceGeometry(from, to, 1))).toBe(
        buildSlicePath(getSliceGeometry(slice)).toSVGString(),
      );
    });
  });

  it("moves every field linearly with progress", () => {
    fc.assert(
      fc.property(geometryArb, geometryArb, progressArb, (from, to, t) => {
        const mid = lerpSliceGeometry(from, to, t);
        for (const field of NUMERIC_FIELDS) {
          const expected = from[field] + (to[field] - from[field]) * t;
          expect(mid[field]).toBeCloseTo(expected, 9);
        }
      }),
      { seed: TWEEN_SEED, numRuns: RUNS },
    );
  });

  it("draws a frame between the ends while the sweep changes, with no snap", () => {
    const from: SliceGeometry = {
      cx: 160,
      cy: 160,
      innerRadius: 60,
      radius: 150,
      startAngle: 0,
      endAngle: 90,
      padAngle: 0,
      cornerRadius: 0,
      sliceIsEntireCircle: false,
    };
    const to = { ...from, startAngle: 30, endAngle: 250 };
    for (const t of [0.25, 0.5, 0.75]) {
      const frame = svg(lerpSliceGeometry(from, to, t));
      expect(frame).not.toBe(svg(from));
      expect(frame).not.toBe(svg(to));
      expect(lerpSliceGeometry(from, to, t).endAngle).toBeCloseTo(
        90 + 160 * t,
        9,
      );
    }
  });

  it("stays a full circle between two full circles", () => {
    const from: SliceGeometry = {
      cx: 160,
      cy: 160,
      innerRadius: 50,
      radius: 150,
      startAngle: 0,
      endAngle: 360,
      padAngle: 0,
      cornerRadius: 0,
      sliceIsEntireCircle: true,
    };
    const to = { ...from, startAngle: 90.1, endAngle: 450.1, radius: 120 };
    for (const t of [0.1, 0.3, 0.7]) {
      expect(lerpSliceGeometry(from, to, t).sliceIsEntireCircle).toBe(true);
    }
    const split = { ...from, endAngle: 250, sliceIsEntireCircle: false };
    expect(lerpSliceGeometry(from, split, 0.5).sliceIsEntireCircle).toBe(false);
  });

  it("never builds through an SVG string", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "../../src/pie/utils/sliceGeometryTween.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/SVGString|isInterpolatable/);
  });

  it("calls only worklets", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "../../src/pie/utils/sliceGeometryTween.ts"),
      "utf8",
    );
    const functions = [
      ...source.matchAll(/^(?:export )?const (\w+) = \(/gm),
    ].map((match) => match[1]!);
    expect(functions).toEqual([
      "lerpSliceGeometry",
      "enteringSliceGeometry",
      "isSameSliceGeometry",
      "retargetSliceTween",
    ]);
    for (const name of functions) {
      const body = source.slice(source.indexOf(`const ${name} = (`));
      expect(body, name).toMatch(/^[^{]*\)(?::[^{]*)? =>\s*\{\s*"worklet";/);
    }
  });
});

const DEG = Math.PI / 180;
const containsAt = (
  geometry: SliceGeometry,
  degrees: number,
  distance: number,
) =>
  buildSlicePath(geometry).contains(
    geometry.cx + distance * Math.cos(degrees * DEG),
    geometry.cy + distance * Math.sin(degrees * DEG),
  );

describe("lerpSliceGeometry under overshoot", () => {
  const ring: SliceGeometry = {
    cx: 160,
    cy: 160,
    innerRadius: 50,
    radius: 150,
    startAngle: 0,
    endAngle: 360,
    padAngle: 0,
    cornerRadius: 0,
    sliceIsEntireCircle: true,
  };

  it("draws a full ring, not a ring with a hole, past a full circle", () => {
    const half = { ...ring, endAngle: 180, sliceIsEntireCircle: false };
    const frame = lerpSliceGeometry(half, ring, 1.163);
    expect(frame.endAngle - frame.startAngle).toBe(360);
    expect(frame.sliceIsEntireCircle).toBe(true);
    expect(containsAt(ring, 14, 148)).toBe(true);
    expect(containsAt(frame, 14, 148)).toBe(true);
    expect(containsAt(frame, 200, 148)).toBe(true);
  });

  it("draws a full ring past a counterclockwise full circle", () => {
    const ccw = { ...ring, endAngle: -360 };
    const half = { ...ccw, endAngle: -180, sliceIsEntireCircle: false };
    const frame = lerpSliceGeometry(half, ccw, 1.163);
    expect(frame.endAngle - frame.startAngle).toBe(-360);
    expect(frame.sliceIsEntireCircle).toBe(true);
    expect(containsAt(frame, 14, 148)).toBe(true);
    expect(containsAt(frame, 200, 148)).toBe(true);
  });

  it("never reverses a slice that shrinks to zero (B-3)", () => {
    const from: SliceGeometry = {
      ...ring,
      innerRadius: 0,
      endAngle: 30,
      padAngle: 4,
      sliceIsEntireCircle: false,
    };
    const to = { ...from, startAngle: 30, endAngle: 30, padAngle: 0 };
    const frame = lerpSliceGeometry(from, to, 1.1);
    expect(frame.startAngle).toBeCloseTo(33, 9);
    expect(frame.endAngle - frame.startAngle).toBeGreaterThanOrEqual(0);
    expect(containsAt(frame, 31, 100)).toBe(false);
  });

  it("clamps the sweep to [0, 360] in the target's direction, keeping the start", () => {
    fc.assert(
      fc.property(
        geometryArb,
        geometryArb,
        fc.oneof(
          fc.double({ min: -0.5, max: -1e-6, noNaN: true }),
          fc.double({ min: 1 + 1e-6, max: 1.5, noNaN: true }),
        ),
        (from, to, t) => {
          const frame = lerpSliceGeometry(from, to, t);
          const s =
            Math.sign(to.endAngle - to.startAngle) ||
            Math.sign(from.endAngle - from.startAngle) ||
            1;
          const sweep = s * (frame.endAngle - frame.startAngle);
          expect(sweep).toBeGreaterThanOrEqual(-1e-9);
          expect(sweep).toBeLessThanOrEqual(360 + 1e-9);
          expect(frame.startAngle).toBeCloseTo(
            from.startAngle + (to.startAngle - from.startAngle) * t,
            9,
          );
        },
      ),
      { seed: TWEEN_SEED, numRuns: RUNS },
    );
  });
});

describe("retargetSliceTween", () => {
  it("starts a new target from the current frame", () => {
    fc.assert(
      fc.property(
        geometryArb,
        geometryArb,
        progressArb,
        geometryArb,
        (from, to, progress, next) => {
          const last = lerpSliceGeometry(from, to, progress);
          const tween = retargetSliceTween(from, to, progress, next);
          const first = lerpSliceGeometry(tween.from, tween.to, tween.progress);
          for (const field of NUMERIC_FIELDS) {
            expect(Math.abs(first[field] - last[field])).toBeLessThan(1e-6);
          }
          expect(first.sliceIsEntireCircle).toBe(last.sliceIsEntireCircle);
          expect(tween.to).toBe(next);
          expect(tween.progress).toBe(0);
          expect(tween.animate).toBe(true);
          // The first frame of the new tween is the last frame drawn.
          expect(svg(first)).toBe(svg(last));
        },
      ),
      { seed: TWEEN_SEED, numRuns: RUNS },
    );
  });

  it("does not animate towards the geometry already drawn", () => {
    fc.assert(
      fc.property(geometryArb, (geometry) => {
        const tween = retargetSliceTween(geometry, geometry, 1, {
          ...geometry,
        });
        expect(tween.animate).toBe(false);
        expect(tween.progress).toBe(1);
        expect(lerpSliceGeometry(tween.from, tween.to, 1)).toEqual(geometry);
      }),
      { seed: TWEEN_SEED, numRuns: 50 },
    );
  });
});

describe("enteringSliceGeometry", () => {
  it("is the target with zero sweep at the enter angle", () => {
    fc.assert(
      fc.property(
        geometryArb,
        fc.double({ min: -720, max: 720, noNaN: true }),
        (target, enterAngle) => {
          const entering = enteringSliceGeometry(target, enterAngle);
          expect(entering).toEqual({
            ...target,
            startAngle: enterAngle,
            endAngle: enterAngle,
            padAngle: 0,
            sliceIsEntireCircle: false,
          });
        },
      ),
      { seed: TWEEN_SEED, numRuns: 50 },
    );
  });
});

const ANIMATED: PieGridOptions = { innerRadius: "40%", animate: true };

async function renderSlices(values: number[], options: PieGridOptions) {
  const capture: PieGridCapture = { slices: [], labels: [] };
  const scene = await mountPieScene(
    renderPieGridChart(pieRows(values), options, capture),
  );
  await scene.unmount();
  return capture.slices.slice(-values.length);
}

// The Reanimated stub lands an animation at once, and PieChart re-renders after
// a commit that added slices, so a test cannot see the first frame of a grow.
// It reads the enter state each slice rendered with instead.
const mountAnimated = async (
  values: number[],
  wrap: (element: React.ReactElement) => React.ReactElement = (e) => e,
) => {
  let capture: PieGridCapture = { slices: [], labels: [] };
  let enter: EnterState[] = [];
  const options = (): PieGridOptions => ({
    ...ANIMATED,
    enterProbe: (state) => enter.push(state),
  });
  const scene = await mountPieScene(
    wrap(renderPieGridChart(pieRows(values), options(), capture)),
  );
  return {
    fills: () => scene.paths().filter((drawn) => drawn.style === "fill"),
    slices: () => capture.slices,
    /** Enter states since the last rerender for the slice starting at `angle`. */
    enterAt: (angle: number) =>
      enter.filter((state) => state.startAngle === angle),
    rerender: async (next: number[]) => {
      capture = { slices: [], labels: [] };
      enter = [];
      await scene.rerender(
        wrap(renderPieGridChart(pieRows(next), options(), capture)),
      );
      return capture.slices.slice(-next.length);
    },
    unmount: () => scene.unmount(),
  };
};

describe("mounted animated Pie.Slice", () => {
  it("draws slices present on the first render at their target", async () => {
    const chart = await mountAnimated([10, 20, 30]);
    const slices = chart.slices().slice(-3);
    expect(chart.fills().map((drawn) => drawn.svg)).toEqual(
      slices.map((slice) => svg(getSliceGeometry(slice))),
    );
    await chart.unmount();
  });

  it("grows a slice added after the first render from zero sweep", async () => {
    const chart = await mountAnimated([10, 20, 30]);
    const before = chart.slices().slice(-3);
    const slices = await chart.rerender([10, 20, 30, 40]);
    const added = getSliceGeometry(slices[3]!);
    // It mounts entering, growing from the end of the previous sweep; once
    // that render has committed it is no longer entering.
    const states = chart.enterAt(added.startAngle);
    expect(states[0]).toEqual({
      startAngle: added.startAngle,
      entering: true,
      enterAngle: before[2]!.endAngle,
    });
    expect(states[states.length - 1]!.entering).toBe(false);
    // Existing slices never enter.
    for (const slice of slices.slice(0, 3)) {
      expect(
        chart.enterAt(slice.startAngle).some((state) => state.entering),
      ).toBe(false);
    }
    // The (stubbed) animation has ended: it draws its target.
    const fills = chart.fills();
    expect(fills).toHaveLength(4);
    expect(fills[3]!.svg).toBe(svg(added));
    await chart.unmount();
  });

  it("drops removed slices and grows an index that comes back", async () => {
    const chart = await mountAnimated([10, 20, 30]);
    const shorter = await chart.rerender([10, 20]);
    expect(chart.fills()).toHaveLength(2);
    const slices = await chart.rerender([10, 20, 30]);
    const back = getSliceGeometry(slices[2]!);
    expect(chart.enterAt(back.startAngle)[0]).toEqual({
      startAngle: back.startAngle,
      entering: true,
      enterAngle: shorter[1]!.endAngle,
    });
    expect(chart.fills()[2]!.svg).toBe(svg(back));
    await chart.unmount();
  });

  it("does not grow a slice mounted after the render that added it", async () => {
    const options: PieGridOptions = { innerRadius: "40%" };
    // The same rows on every later render: only the first change adds index 2.
    const rows = pieRows([10, 20, 30]);
    let capture: PieGridCapture = { slices: [], labels: [] };
    const scene = await mountPieScene(
      renderPieGridChart(pieRows([10, 20]), options, capture),
    );
    await scene.rerender(renderPieGridChart(rows, options, capture));
    await scene.rerender(renderPieGridChart(rows, options, capture));
    // Turning animate on mounts an AnimatedSlicePath for every slice; none
    // of them is entering any more.
    capture = { slices: [], labels: [] };
    await scene.rerender(renderPieGridChart(rows, ANIMATED, capture));
    const slices = capture.slices.slice(-3);
    expect(
      scene
        .paths()
        .filter((drawn) => drawn.style === "fill")
        .map((drawn) => drawn.svg),
    ).toEqual(slices.map((slice) => svg(getSliceGeometry(slice))));
    await scene.unmount();
  });

  it("grows an added slice once under StrictMode", async () => {
    const chart = await mountAnimated([10, 20, 30], (element) =>
      React.createElement(React.StrictMode, null, element),
    );
    const before = chart.slices().slice(-3);
    const slices = await chart.rerender([10, 20, 30, 40]);
    const added = getSliceGeometry(slices[3]!);
    const states = chart.enterAt(added.startAngle);
    expect(states[0]).toMatchObject({
      entering: true,
      enterAngle: before[2]!.endAngle,
    });
    expect(states[states.length - 1]!.entering).toBe(false);
    expect(chart.fills()[3]!.svg).toBe(svg(added));
    await chart.unmount();
  });

  it("does not grow slices that were already there when data changes", async () => {
    const chart = await mountAnimated([10, 20, 30]);
    const before = chart.slices().slice(-3);
    await chart.rerender([30, 20, 10]);
    // The re-render draws the frame before the new tween starts: the old
    // geometry, not a zero sweep.
    expect(chart.fills().map((drawn) => drawn.svg)).toEqual(
      before.map((slice) => svg(getSliceGeometry(slice))),
    );
    const after = await chart.rerender([30, 20, 10]);
    expect(chart.fills().map((drawn) => drawn.svg)).toEqual(
      after.map((slice) => svg(getSliceGeometry(slice))),
    );
    await chart.unmount();
  });
});
