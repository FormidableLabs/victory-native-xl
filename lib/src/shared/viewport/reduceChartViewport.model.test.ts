import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type { Matrix4 } from "react-native-skia";
import {
  createProviderGate,
  createRecordedOutputs,
  createSteppedChart,
  FRACTION_TOLERANCE,
  MATRIX_TOLERANCE,
  plainValue,
  runSyncedStep,
  runViewportStep,
  type SteppedChart,
  startViewportRun,
  stepViewportRun,
} from "../../../test/viewport/viewportHarness";
import { identity4, setScale, setTranslate } from "../../utils/transform";
import {
  createViewportModel,
  reduceChartViewport,
  type ViewportEvent,
} from "./reduceChartViewport";
import {
  type ViewportAxisConstraint,
  type ViewportConstraints,
  type ViewportDimensions,
  type ViewportLayout,
  type ViewportWindow,
  windowFromMatrix,
} from "./viewportMath";

/** Fixed so a failure reproduces. */
const MODEL_TEST_SEED = 20261023;

const layoutArb: fc.Arbitrary<ViewportLayout> = fc.record({
  left: fc.integer({ min: 0, max: 80 }),
  top: fc.integer({ min: 0, max: 80 }),
  width: fc.integer({ min: 40, max: 900 }),
  height: fc.integer({ min: 40, max: 900 }),
});

const dimsArb: fc.Arbitrary<ViewportDimensions> = fc.constantFrom(
  { x: true, y: true },
  { x: true, y: false },
  { x: false, y: true },
);

const axisConstraintArb: fc.Arbitrary<ViewportAxisConstraint> = fc
  .record({
    bounded: fc.boolean(),
    b0: fc.double({ min: -0.5, max: 0.5, noNaN: true }),
    bLength: fc.double({ min: 0.2, max: 3, noNaN: true }),
    minSpan: fc.oneof(
      fc.constant(0),
      fc.double({ min: 0.02, max: 0.5, noNaN: true }),
    ),
    maxExtra: fc.oneof(
      fc.constant(Infinity),
      fc.double({ min: 0.1, max: 4, noNaN: true }),
    ),
  })
  .map(({ bounded, b0, bLength, minSpan, maxExtra }) => ({
    bounds: bounded ? [b0, b0 + bLength] : null,
    minSpan,
    maxSpan: minSpan + maxExtra,
  }));

/** Focal points and deltas in canvas pixels, partly outside the plot. */
const coordinateArb = fc.double({ min: -100, max: 1100, noNaN: true });
const deltaArb = fc.double({ min: -150, max: 150, noNaN: true });
const factorArb = fc.double({ min: 0.6, max: 1.6, noNaN: true });

/**
 * Hostile event streams: any order, gestures overlapping or never started,
 * pinch scales that jump, plus layout, constraint, window, matrix, and reset
 * events. Pinch scales are cumulative, as RNGH reports them.
 */
type Op =
  | { kind: "event"; event: ViewportEvent }
  | {
      kind: "pinchChange";
      factor: number;
      x: number;
      y: number;
      dims: ViewportDimensions;
    };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 5,
    arbitrary: fc.tuple(deltaArb, deltaArb, dimsArb).map(([dx, dy, dims]) => ({
      kind: "event" as const,
      event: { type: "PAN_CHANGE" as const, dx, dy, dims },
    })),
  },
  {
    weight: 5,
    arbitrary: fc
      .tuple(factorArb, coordinateArb, coordinateArb, dimsArb)
      .map(([factor, x, y, dims]) => ({
        kind: "pinchChange" as const,
        factor,
        x,
        y,
        dims,
      })),
  },
  {
    weight: 6,
    arbitrary: fc
      .constantFrom<ViewportEvent>(
        { type: "PAN_START" },
        { type: "PAN_END", vx: 0, vy: 0 },
        { type: "PINCH_END" },
        { type: "CANCEL", gesture: "pan" },
        { type: "CANCEL", gesture: "pinch" },
        { type: "RESET" },
      )
      .map((event) => ({ kind: "event" as const, event })),
  },
  {
    weight: 2,
    arbitrary: fc
      .tuple(coordinateArb, coordinateArb)
      .map(([focalX, focalY]) => ({
        kind: "event" as const,
        event: { type: "PINCH_START" as const, focalX, focalY },
      })),
  },
  {
    weight: 1,
    arbitrary: layoutArb.map((layout) => ({
      kind: "event" as const,
      event: { type: "LAYOUT" as const, ...layout },
    })),
  },
  {
    weight: 1,
    arbitrary: fc.tuple(axisConstraintArb, axisConstraintArb).map(([x, y]) => ({
      kind: "event" as const,
      event: { type: "CONSTRAINTS" as const, x, y },
    })),
  },
  {
    weight: 1,
    arbitrary: fc
      .tuple(
        fc.double({ min: -2, max: 2, noNaN: true }),
        fc.double({ min: 0.01, max: 3, noNaN: true }),
        fc.double({ min: -2, max: 2, noNaN: true }),
        fc.double({ min: 0.01, max: 3, noNaN: true }),
      )
      .map(
        ([x0, xs, y0, ys]): Op => ({
          kind: "event",
          event: {
            type: "SET_WINDOW",
            window: { x: [x0, x0 + xs], y: [y0, y0 + ys] },
          },
        }),
      ),
  },
  {
    weight: 1,
    arbitrary: fc
      .tuple(
        fc.oneof(
          fc.double({ min: 0.2, max: 6, noNaN: true }),
          fc.constantFrom(0, Number.NaN, -1),
        ),
        fc.double({ min: 0.2, max: 6, noNaN: true }),
        deltaArb,
        deltaArb,
      )
      .map(([kx, ky, tx, ty]) => ({
        kind: "event" as const,
        event: { type: "SET_MATRIX" as const, kx, ky, tx: tx * 5, ty: ty * 5 },
      })),
  },
);

/** 4x4 row-major multiply, as Skia's multiply4 does. */
const multiply4 = (a: Matrix4, b: Matrix4): Matrix4 => {
  const at = (row: number, col: number) => {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[row * 4 + k]! * b[k * 4 + col]!;
    return sum;
  };
  // prettier-ignore
  return [
    at(0, 0), at(0, 1), at(0, 2), at(0, 3),
    at(1, 0), at(1, 1), at(1, 2), at(1, 3),
    at(2, 0), at(2, 1), at(2, 2), at(2, 3),
    at(3, 0), at(3, 1), at(3, 2), at(3, 3),
  ];
};

// prettier-ignore
const translate4 = (x: number, y: number): Matrix4 => [
  1, 0, 0, x,
  0, 1, 0, y,
  0, 0, 1, 0,
  0, 0, 0, 1,
];

// prettier-ignore
const scale4 = (x: number, y: number): Matrix4 => [
  x, 0, 0, 0,
  0, y, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
];

describe("reduceChartViewport model test", () => {
  it("holds the reducer's invariants after every event of a hostile stream", () => {
    let runs = 0;
    fc.assert(
      fc.property(
        layoutArb,
        fc.array(opArb, { minLength: 1, maxLength: 80 }),
        (layout, ops) => {
          runs += 1;
          const run = startViewportRun(layout);
          let pinchScale = 1;
          ops.forEach((op, index) => {
            let event: ViewportEvent;
            if (op.kind === "pinchChange") {
              pinchScale *= op.factor;
              event = {
                type: "PINCH_CHANGE",
                scale: pinchScale,
                focalX: op.x,
                focalY: op.y,
                dims: op.dims,
              };
            } else {
              event = op.event;
              if (
                event.type === "PINCH_START" ||
                event.type === "PINCH_END" ||
                (event.type === "CANCEL" && event.gesture === "pinch")
              ) {
                pinchScale = 1;
              }
            }
            stepViewportRun(
              run,
              { event },
              `step ${index} ${JSON.stringify(event)}`,
            );
          });
        },
      ),
      { seed: MODEL_TEST_SEED, numRuns: 300 },
    );
    expect(runs).toBe(300);
  });

  it("never returns an outward rubber-band pan to its bound while the finger moves", () => {
    const bandArb = fc.record({
      layout: layoutArb,
      b0: fc.oneof(
        fc.constant(0),
        fc.double({ min: -0.5, max: 0.5, noNaN: true }),
      ),
      bLength: fc.oneof(
        fc.constant(1),
        fc.double({ min: 0.2, max: 3, noNaN: true }),
      ),
      // 1: a window as wide as its bounds (kx 1 when they are [0, 1]).
      fraction: fc.oneof(
        fc.constant(1),
        fc.double({ min: 0.2, max: 1, noNaN: true }),
      ),
      capSpan: fc.boolean(),
      left: fc.boolean(),
      steps: fc.array(fc.double({ min: 0.5, max: 60, noNaN: true }), {
        minLength: 2,
        maxLength: 40,
      }),
    });
    fc.assert(
      fc.property(
        bandArb,
        ({ layout, b0, bLength, fraction, capSpan, left, steps }) => {
          const b1 = b0 + bLength;
          const span = bLength * fraction;
          const window: ViewportWindow = {
            x: left ? [b0, b0 + span] : [b1 - span, b1],
            y: [0, 1],
          };
          const setup: ViewportEvent[] = [
            {
              type: "SETTINGS",
              momentum: { enabled: false, deceleration: 0.998 },
              snap: { x: null, y: null },
              overscroll: "rubberBand",
            },
            {
              type: "CONSTRAINTS",
              x: {
                bounds: [b0, b1],
                minSpan: 0,
                maxSpan: capSpan ? span : Infinity,
              },
              y: { bounds: null, minSpan: 0, maxSpan: Infinity },
            },
            { type: "SET_WINDOW", window },
            { type: "SETTLE_END" },
            { type: "PAN_START" },
          ];
          let model = setup.reduce(
            (m, e) => reduceChartViewport(m, e),
            createViewportModel(layout),
          );
          // A positive dx shows content further left: the window moves left.
          const sign = left ? 1 : -1;
          let previous = left ? model.window.x[0] : model.window.x[1];
          const pull = (dx: number, label: string) => {
            model = reduceChartViewport(model, {
              type: "PAN_CHANGE",
              dx: sign * dx,
              dy: 0,
              dims: { x: true, y: false },
            });
            const edge = left ? model.window.x[0] : model.window.x[1];
            const where = `${label}: ${previous} -> ${edge}`;
            expect(sign * (previous - edge), where).toBeGreaterThan(0);
            expect(model.over.x?.kind, where).toBe("band");
            previous = edge;
          };
          steps.forEach((dx, index) => pull(dx, `step ${index}`));
          // A finger that stops the spring-back at once and pulls again
          // resumes from the overshoot.
          const resume: ViewportEvent[] = [
            { type: "PAN_END", vx: 0, vy: 0 },
            { type: "INTERRUPT" },
            { type: "PAN_START" },
          ];
          model = resume.reduce((m, e) => reduceChartViewport(m, e), model);
          expect(model.over.x?.kind, "held").toBe("band");
          pull(steps[0]!, "resumed");
        },
      ),
      { seed: MODEL_TEST_SEED, numRuns: 2000 },
    );
  });

  it("composes pans and pinches like screen-space affine maps", () => {
    // With no constraints, a stream of pan and pinch frames, interleaved in
    // any order, must equal composing per frame in screen space:
    // T(d) for a pan, T(f) S(Δs) T(-f) for a pinch, each left-multiplied
    // onto the matrix so far.
    const frameArb = fc.oneof(
      fc
        .tuple(deltaArb, deltaArb, dimsArb)
        .map(([dx, dy, dims]) => ({ pan: { dx, dy, dims } })),
      fc
        .tuple(factorArb, coordinateArb, coordinateArb, dimsArb)
        .map(([factor, x, y, dims]) => ({ pinch: { factor, x, y, dims } })),
      fc.constant({ restart: true }),
    );

    fc.assert(
      fc.property(
        layoutArb,
        fc.array(frameArb, { minLength: 1, maxLength: 24 }),
        (layout, frames) => {
          const run = startViewportRun(layout);
          let expected: Matrix4 = identity4;
          let pinchScale = 1;
          stepViewportRun(run, { event: { type: "PAN_START" } }, "pan start");
          stepViewportRun(
            run,
            { event: { type: "PINCH_START", focalX: 0, focalY: 0 } },
            "pinch start",
          );

          frames.forEach((frame, index) => {
            const where = `frame ${index} ${JSON.stringify(frame)}`;
            if ("pan" in frame) {
              const { dx, dy, dims } = frame.pan;
              stepViewportRun(
                run,
                { event: { type: "PAN_CHANGE", dx, dy, dims } },
                where,
              );
              expected = multiply4(
                translate4(dims.x ? dx : 0, dims.y ? dy : 0),
                expected,
              );
            } else if ("pinch" in frame) {
              const { factor, x, y, dims } = frame.pinch;
              pinchScale *= factor;
              stepViewportRun(
                run,
                {
                  event: {
                    type: "PINCH_CHANGE",
                    scale: pinchScale,
                    focalX: x,
                    focalY: y,
                    dims,
                  },
                },
                where,
              );
              const s = scale4(dims.x ? factor : 1, dims.y ? factor : 1);
              expected = multiply4(
                multiply4(multiply4(translate4(x, y), s), translate4(-x, -y)),
                expected,
              );
            } else {
              // A new pinch: the cumulative scale starts again at 1.
              pinchScale = 1;
              stepViewportRun(run, { event: { type: "PINCH_END" } }, where);
              stepViewportRun(
                run,
                { event: { type: "PINCH_START", focalX: 0, focalY: 0 } },
                where,
              );
            }

            const actual = run.outputs.matrix.value;
            expected.forEach((value, i) => {
              expect(
                Math.abs(actual[i]! - value),
                `${where}: matrix[${i}] ${actual[i]} vs ${value}`,
              ).toBeLessThanOrEqual(MATRIX_TOLERANCE * (1 + Math.abs(value)));
            });
          });
        },
      ),
      { seed: MODEL_TEST_SEED, numRuns: 300 },
    );
  });

  it("keeps the content under the focal point for every unconstrained pinch", () => {
    fc.assert(
      fc.property(
        layoutArb,
        fc.array(fc.tuple(factorArb, coordinateArb, coordinateArb, deltaArb), {
          minLength: 1,
          maxLength: 20,
        }),
        (layout, frames) => {
          const run = startViewportRun(layout);
          let pinchScale = 1;
          frames.forEach(([factor, x, y, dx], index) => {
            // A pan first, so the pivot is tested away from the identity
            // (the drift the old composition had).
            stepViewportRun(
              run,
              {
                event: {
                  type: "PAN_CHANGE",
                  dx,
                  dy: -dx,
                  dims: { x: true, y: true },
                },
              },
              `pan ${index}`,
            );
            const before = run.outputs.matrix.value;
            pinchScale *= factor;
            stepViewportRun(
              run,
              {
                event: {
                  type: "PINCH_CHANGE",
                  scale: pinchScale,
                  focalX: x,
                  focalY: y,
                  dims: { x: true, y: true },
                },
              },
              `pinch ${index}`,
            );
            const after = run.outputs.matrix.value;
            // The content point under (x, y) before the step...
            const cx = (x - before[3]!) / before[0]!;
            const cy = (y - before[7]!) / before[5]!;
            // ...is still under it after.
            expect(Math.abs(after[0]! * cx + after[3]! - x)).toBeLessThan(
              MATRIX_TOLERANCE * (1 + Math.abs(x)),
            );
            expect(Math.abs(after[5]! * cy + after[7]! - y)).toBeLessThan(
              MATRIX_TOLERANCE * (1 + Math.abs(y)),
            );
          });
        },
      ),
      { seed: MODEL_TEST_SEED, numRuns: 300 },
    );
  });
});

/**
 * Bounds that contain the unzoomed plot and span limits that keep the
 * window inside them, as two synced charts would share.
 */
const sharedAxisConstraintArb: fc.Arbitrary<ViewportAxisConstraint> = fc
  .record({
    bounded: fc.boolean(),
    before: fc.double({ min: 0, max: 1, noNaN: true }),
    after: fc.double({ min: 0, max: 1, noNaN: true }),
    minSpan: fc.oneof(
      fc.constant(0),
      fc.double({ min: 0.02, max: 0.5, noNaN: true }),
    ),
  })
  .map(({ bounded, before, after, minSpan }) => ({
    bounds: bounded ? [-before, 1 + after] : null,
    minSpan,
    maxSpan: 1,
  }));

/** Two plots that overlap on the canvas, as charts sharing a pan do. */
const layoutPairArb = fc
  .tuple(layoutArb, layoutArb)
  .filter(
    ([a, b]) =>
      a.left < b.left + b.width &&
      b.left < a.left + a.width &&
      a.top < b.top + b.height &&
      b.top < a.top + a.height,
  );

type SyncOp =
  | { kind: "gesture"; chart: 0 | 1; event: ViewportEvent }
  | { kind: "pinchChange"; chart: 0 | 1; factor: number; x: number; y: number }
  | { kind: "external"; kx: number; ky: number; tx: number; ty: number };

const chartArb = fc.constantFrom<0 | 1>(0, 1);
const syncOpArb: fc.Arbitrary<SyncOp> = fc.oneof(
  {
    weight: 5,
    arbitrary: fc
      .tuple(chartArb, deltaArb, deltaArb)
      .map(([chart, dx, dy]) => ({
        kind: "gesture" as const,
        chart,
        event: {
          type: "PAN_CHANGE" as const,
          dx,
          dy,
          dims: { x: true, y: true },
        },
      })),
  },
  {
    weight: 5,
    arbitrary: fc
      .tuple(chartArb, factorArb, coordinateArb, coordinateArb)
      .map(([chart, factor, x, y]) => ({
        kind: "pinchChange" as const,
        chart,
        factor,
        x,
        y,
      })),
  },
  {
    weight: 2,
    arbitrary: fc
      .tuple(
        chartArb,
        fc.constantFrom<ViewportEvent>(
          { type: "PAN_START" },
          { type: "PAN_END", vx: 0, vy: 0 },
          { type: "PINCH_START", focalX: 0, focalY: 0 },
          { type: "PINCH_END" },
        ),
      )
      .map(([chart, event]) => ({ kind: "gesture" as const, chart, event })),
  },
  {
    weight: 1,
    arbitrary: fc
      .tuple(
        fc.double({ min: 0.5, max: 8, noNaN: true }),
        fc.double({ min: 0.5, max: 8, noNaN: true }),
        deltaArb,
        deltaArb,
      )
      .map(([kx, ky, tx, ty]) => ({
        kind: "external" as const,
        kx,
        ky,
        tx: tx * 5,
        ty: ty * 5,
      })),
  },
);

/**
 * Reanimated runs every chart's reaction after a write to the shared
 * matrix. Run rounds of both until one writes nothing; return how many
 * rounds wrote.
 */
const settle = (charts: SteppedChart[], maxRounds: number) => {
  for (let round = 0; round < maxRounds; round++) {
    let wrote = false;
    for (const chart of charts) {
      if (runViewportStep(chart)) wrote = true;
    }
    if (!wrote) return round;
  }
  return Infinity;
};

/** Whether `window` is within FRACTION_TOLERANCE of `other`. */
const closeWindow = (
  window: { x: number[]; y: number[] },
  other: { x: number[]; y: number[] },
) =>
  (["x", "y"] as const).every((axis) =>
    [0, 1].every(
      (i) => Math.abs(window[axis][i]! - other[axis][i]!) <= FRACTION_TOLERANCE,
    ),
  );

describe("one matrix shared by two charts", () => {
  // "outputs": one transformState passed to both charts, as users sync
  // charts; "matrix": only the matrix shared.
  it.each(["matrix", "outputs"] as const)(
    "converges within 2 rounds after every step, sharing the %s",
    (sharing) => {
      fc.assert(
        fc.property(
          layoutPairArb,
          fc.tuple(sharedAxisConstraintArb, sharedAxisConstraintArb),
          fc.array(syncOpArb, { minLength: 1, maxLength: 40 }),
          ([layoutA, layoutB], [x, y], ops) => {
            const constraints: ViewportConstraints = { x, y };
            const outputs =
              sharing === "outputs" ? createRecordedOutputs() : undefined;
            const matrix = outputs?.matrix ?? plainValue(identity4);
            const charts = [
              createSteppedChart(layoutA, { constraints, matrix, outputs }),
              createSteppedChart(layoutB, { constraints, matrix, outputs }),
            ];
            expect(settle(charts, 10), "mount").toBeLessThanOrEqual(2);
            const pinchScales: [number, number] = [1, 1];

            ops.forEach((op, index) => {
              const where = `op ${index} ${JSON.stringify(op)}`;
              if (op.kind === "external") {
                // A programmatic write, as setScale / setTranslate make.
                matrix.value = setTranslate(
                  setScale(matrix.value, op.kx, op.ky),
                  op.tx,
                  op.ty,
                );
              } else if (op.kind === "pinchChange") {
                pinchScales[op.chart] *= op.factor;
                runViewportStep(charts[op.chart]!, {
                  type: "PINCH_CHANGE",
                  scale: pinchScales[op.chart],
                  focalX: op.x,
                  focalY: op.y,
                  dims: { x: true, y: true },
                });
              } else {
                if (
                  op.event.type === "PINCH_START" ||
                  op.event.type === "PINCH_END"
                ) {
                  pinchScales[op.chart] = 1;
                }
                runViewportStep(charts[op.chart]!, op.event);
              }

              expect(settle(charts, 10), where).toBeLessThanOrEqual(2);
              // The charts share one window. The state's matrix shows it on
              // the first chart's plot, and each chart draws it on its own:
              // the same fractions of a different plot.
              const { window } = charts[0]!.group.value.model;
              const close = (shown: ViewportWindow, what: string) => {
                (["x", "y"] as const).forEach((axis) => {
                  [0, 1].forEach((i) => {
                    expect(
                      Math.abs(window[axis][i]! - shown[axis][i]!),
                      `${where}: ${what}: ${axis}[${i}]`,
                    ).toBeLessThanOrEqual(FRACTION_TOLERANCE);
                  });
                });
              };
              close(windowFromMatrix(matrix.value, layoutA), "state matrix");
              for (const chart of charts) {
                close(
                  windowFromMatrix(chart.matrix, chart.layout),
                  "chart matrix",
                );
              }
              if (outputs) {
                // Every output says something true about the charts: the
                // window is the one they share, and a flag is only set while
                // a chart's gesture is active.
                expect(
                  closeWindow(outputs.window.value, window),
                  `${where}: window is the charts'`,
                ).toBe(true);
                if (outputs.phase.value === "gesturing") {
                  expect(
                    charts.some((chart) => chart.model.phase === "gesturing"),
                    `${where}: phase`,
                  ).toBe(true);
                }
                if (outputs.panActive.value) {
                  expect(
                    charts.some((chart) => chart.model.active.pan),
                    `${where}: panActive`,
                  ).toBe(true);
                }
                if (outputs.zoomActive.value) {
                  expect(
                    charts.some((chart) => chart.model.active.pinch),
                    `${where}: zoomActive`,
                  ).toBe(true);
                }
              }
            });
          },
        ),
        { seed: MODEL_TEST_SEED, numRuns: 300 },
      );
    },
  );
});

/**
 * Two charts sharing one transformState (every output), with different y
 * gutters, so their plots differ, as /synced-charts-debug shows them.
 */
const PLOT_A: ViewportLayout = { left: 64, top: 10, width: 296, height: 200 };
const PLOT_B: ViewportLayout = { left: 30, top: 10, width: 330, height: 200 };
const PAN_FRAMES = 30;
const PAN_DELTA = -8;

const panEvents = (): ViewportEvent[] => [
  { type: "PAN_START" },
  ...Array.from({ length: PAN_FRAMES }, () => ({
    type: "PAN_CHANGE" as const,
    dx: PAN_DELTA,
    dy: 0,
    dims: { x: true, y: false },
  })),
  { type: "PAN_END", vx: 0, vy: 0 },
];

const syncedCharts = (layouts: ViewportLayout[]) => {
  const outputs = createRecordedOutputs();
  // Zoomed in 2x first, as the debug route starts, so the pan has room.
  outputs.matrix.value = setScale(identity4, 2, 1);
  const charts = layouts.map((layout) =>
    createSteppedChart(layout, { outputs }),
  );
  const gates = charts.map(createProviderGate);
  expect(runSyncedStep(charts, gates, charts[0]!, null), "mount").toBe(0);
  for (const value of Object.values(outputs)) value.writes.length = 0;
  return { outputs, charts, gates };
};

/** Regenerations of a lone chart's provider for the same pan. */
const loneRegenerations = (layout: ViewportLayout) => {
  const { charts, gates } = syncedCharts([layout]);
  for (const event of panEvents()) {
    runSyncedStep(charts, gates, charts[0]!, event);
  }
  return gates[0]!.regenerations;
};

describe("charts sharing every transform state output", () => {
  it("changes phase and panActive only at the driving gesture's transitions", () => {
    const { outputs, charts, gates } = syncedCharts([PLOT_A, PLOT_B]);
    const [driver] = charts;
    panEvents().forEach((event, frame) => {
      runSyncedStep(charts, gates, driver!, event);
      if (frame >= 1 && frame <= PAN_FRAMES) {
        expect(outputs.phase.value, `frame ${frame} phase`).toBe("gesturing");
        expect(outputs.panActive.value, `frame ${frame} panActive`).toBe(true);
      }
    });
    expect(outputs.phase.writes).toEqual(["gesturing", "idle"]);
    expect(outputs.panActive.writes).toEqual([true, false]);
    expect(outputs.zoomActive.writes).toEqual([]);
  });

  it("keeps the driving chart's window in state.window during its gesture", () => {
    const { outputs, charts, gates } = syncedCharts([PLOT_A, PLOT_B]);
    const [driver] = charts;
    for (const event of panEvents()) {
      runSyncedStep(charts, gates, driver!, event);
      expect(outputs.window.value).toEqual(driver!.model.window);
    }
  });

  it("regenerates each chart's transform at most once more than a lone chart", () => {
    const { charts, gates } = syncedCharts([PLOT_A, PLOT_B]);
    for (const event of panEvents()) {
      runSyncedStep(charts, gates, charts[0]!, event);
    }
    const lone = [loneRegenerations(PLOT_A), loneRegenerations(PLOT_B)];
    // The pan crosses the tick cadence a few times; it is not per frame.
    expect(lone[0]).toBeLessThan(PAN_FRAMES / 4);
    expect(gates[0]!.regenerations).toBeLessThanOrEqual(lone[0]! + 1);
    expect(gates[1]!.regenerations).toBeLessThanOrEqual(lone[1]! + 1);
  });

  it("gates each chart's transform on the shared window, shown on its own plot", () => {
    const { outputs, charts, gates } = syncedCharts([PLOT_A, PLOT_B]);
    for (const event of panEvents()) {
      runSyncedStep(charts, gates, charts[0]!, event);
    }
    // After the gesture both providers flushed the window their own chart
    // shows, so each chart's React transform is exact. The charts share one
    // window: the state's matrix shows it on the first chart's plot, and
    // each chart's transform shows it on its own.
    const { window } = charts[0]!.group.value.model;
    expect(
      closeWindow(window, windowFromMatrix(outputs.matrix.value, PLOT_A)),
      `state matrix: ${JSON.stringify(window)}`,
    ).toBe(true);
    charts.forEach((chart, index) => {
      const generation = gates[index]!.generation;
      expect(generation?.layout).toEqual(chart.layout);
      expect(
        closeWindow(generation!.window, window),
        `chart ${index}: ${JSON.stringify(generation!.window)}`,
      ).toBe(true);
      const { kx, ky, tx, ty } = generation!.transform;
      expect(
        closeWindow(
          windowFromMatrix(
            setTranslate(setScale(identity4, kx, ky), tx, ty),
            chart.layout,
          ),
          window,
        ),
        `chart ${index}: ${JSON.stringify(generation!.transform)}`,
      ).toBe(true);
    });
  });
});
