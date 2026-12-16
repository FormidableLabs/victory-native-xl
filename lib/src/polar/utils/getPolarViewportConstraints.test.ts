import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  startViewportRun,
  stepViewportRun,
} from "../../../test/viewport/viewportHarness";
import type { ViewportEvent } from "../../shared/viewport/reduceChartViewport";
import { UNCONSTRAINED } from "../../shared/viewport/viewportMath";
import { getViewportSettings } from "../../shared/viewport/viewportSettings";
import { getPolarViewportConstraints } from "./getPolarViewportConstraints";

const LAYOUT = { left: 0, top: 0, width: 320, height: 240 };
const BOTH = { x: true, y: true };

/** Fixed so a failure reproduces. */
const POLAR_VIEWPORT_SEED = 20261028;

const constrainedRun = (
  config: Parameters<typeof getPolarViewportConstraints>[0],
) => {
  const run = startViewportRun(LAYOUT);
  stepViewportRun(
    run,
    {
      event: {
        type: "CONSTRAINTS",
        ...getPolarViewportConstraints(config, LAYOUT),
      },
    },
    "constraints",
  );
  return run;
};

describe("getPolarViewportConstraints", () => {
  it("is UNCONSTRAINED itself without bounds or zoom", () => {
    expect(getPolarViewportConstraints(undefined, LAYOUT)).toBe(UNCONSTRAINED);
    expect(getPolarViewportConstraints({}, LAYOUT)).toBe(UNCONSTRAINED);
  });

  it("bounds the canvas at [0, 1] on both axes", () => {
    expect(getPolarViewportConstraints({ bounds: "canvas" }, LAYOUT)).toEqual({
      x: { bounds: [0, 1], minSpan: 0, maxSpan: Infinity },
      y: { bounds: [0, 1], minSpan: 0, maxSpan: Infinity },
    });
    // An offset layout is still the whole canvas.
    expect(
      getPolarViewportConstraints(
        { bounds: "canvas" },
        { left: 10, top: 20, width: 100, height: 50 },
      ).x.bounds,
    ).toEqual([0, 1]);
  });

  it("turns zoom limits into span limits, with no bounds", () => {
    expect(
      getPolarViewportConstraints(
        { zoom: { x: { min: 0.5, max: 4 }, y: { max: 2 } } },
        LAYOUT,
      ),
    ).toEqual({
      x: { bounds: null, minSpan: 0.25, maxSpan: 2 },
      y: { bounds: null, minSpan: 0.5, maxSpan: Infinity },
    });
  });

  it("leaves a zero-size canvas unconstrained", () => {
    expect(
      getPolarViewportConstraints(
        { bounds: "canvas", zoom: { x: { max: 2 } } },
        { left: 0, top: 0, width: 0, height: 0 },
      ),
    ).toEqual(UNCONSTRAINED);
  });

  it("stops a pinch at zoom.x.max 2", () => {
    const run = constrainedRun({ zoom: { x: { max: 2 } } });
    const events: ViewportEvent[] = [
      { type: "PINCH_START", focalX: 160, focalY: 120 },
      {
        type: "PINCH_CHANGE",
        scale: 1.5,
        focalX: 160,
        focalY: 120,
        dims: BOTH,
      },
      { type: "PINCH_CHANGE", scale: 5, focalX: 160, focalY: 120, dims: BOTH },
      { type: "PINCH_END" },
    ];
    events.forEach((event, i) =>
      stepViewportRun(run, { event }, `zoom limit event ${i}`),
    );

    const { x, y } = run.outputs.window.value;
    expect(x[1] - x[0]).toBeCloseTo(0.5, 9);
    // y has no limit.
    expect(y[1] - y[0]).toBeCloseTo(0.2, 9);
  });

  it("keeps the window inside the canvas whenever its span is at most 1", () => {
    const coordinate = fc.double({ min: -100, max: 450, noNaN: true });
    const op: fc.Arbitrary<ViewportEvent> = fc.oneof(
      fc.constant<ViewportEvent>({ type: "PAN_START" }),
      fc
        .tuple(
          fc.double({ min: -300, max: 300, noNaN: true }),
          fc.double({ min: -300, max: 300, noNaN: true }),
        )
        .map(([dx, dy]) => ({
          type: "PAN_CHANGE" as const,
          dx,
          dy,
          dims: BOTH,
        })),
      fc.constant<ViewportEvent>({ type: "PAN_END", vx: 0, vy: 0 }),
      fc.tuple(coordinate, coordinate).map(([focalX, focalY]) => ({
        type: "PINCH_START" as const,
        focalX,
        focalY,
      })),
      fc
        .tuple(
          fc.double({ min: 0.3, max: 4, noNaN: true }),
          coordinate,
          coordinate,
        )
        .map(([scale, focalX, focalY]) => ({
          type: "PINCH_CHANGE" as const,
          scale,
          focalX,
          focalY,
          dims: BOTH,
        })),
      fc.constant<ViewportEvent>({ type: "PINCH_END" }),
    );
    const zoom = fc.option(
      fc.record({
        min: fc.option(fc.double({ min: 0.25, max: 1, noNaN: true }), {
          nil: undefined,
        }),
        max: fc.option(fc.double({ min: 1, max: 8, noNaN: true }), {
          nil: undefined,
        }),
      }),
      { nil: undefined },
    );

    fc.assert(
      fc.property(zoom, fc.array(op, { maxLength: 60 }), (x, events) => {
        const run = constrainedRun({ bounds: "canvas", zoom: { x, y: x } });
        events.forEach((event, i) => {
          // J1-J8 (see reduceChartViewport) are checked inside
          // stepViewportRun.
          stepViewportRun(run, { event }, `canvas bounds event ${i}`);
          const window = run.outputs.window.value;
          for (const span of [window.x, window.y]) {
            if (span[1] - span[0] > 1 + 1e-9) continue;
            expect(span[0]).toBeGreaterThanOrEqual(-1e-9);
            expect(span[1]).toBeLessThanOrEqual(1 + 1e-9);
          }
        });
      }),
      { seed: POLAR_VIEWPORT_SEED, numRuns: 300 },
    );
  });
});

describe("polar momentum, rubber band and reset", () => {
  const polarRun = (config: Parameters<typeof getViewportSettings>[0]) => {
    const run = startViewportRun(LAYOUT, getViewportSettings(config).settings);
    stepViewportRun(
      run,
      {
        event: {
          type: "CONSTRAINTS",
          ...getPolarViewportConstraints({ bounds: "canvas" }, LAYOUT),
        },
      },
      "constraints",
    );
    return run;
  };
  const steps = (
    run: ReturnType<typeof polarRun>,
    events: ViewportEvent[],
    where: string,
  ) =>
    events.forEach((event, i) =>
      stepViewportRun(run, { event }, `${where} event ${i}`),
    );

  it("glides after a flick and stops at the canvas edge", () => {
    const run = polarRun({ momentum: true });
    steps(
      run,
      [
        { type: "SET_WINDOW", window: { x: [0.25, 0.75], y: [0.25, 0.75] } },
        { type: "SETTLE_END" },
        { type: "PAN_START" },
        { type: "PAN_CHANGE", dx: -10, dy: 0, dims: BOTH },
        { type: "PAN_END", vx: -3000, vy: 0 },
      ],
      "flick",
    );
    expect(run.model.settle?.kind).toBe("momentum");
    stepViewportRun(
      run,
      { event: { type: "SETTLE_FRAME", dt: 16 }, repeat: 200 },
      "flick frames",
    );
    expect(run.model.phase).toBe("idle");
    const [x0, x1] = run.outputs.window.value.x;
    expect(x0).toBeCloseTo(0.5, 12);
    expect(x1).toBe(1);
  });

  it("resists a pan past the canvas and springs back", () => {
    const run = polarRun({ overscroll: "rubberBand" });
    steps(
      run,
      [
        { type: "PAN_START" },
        { type: "PAN_CHANGE", dx: 80, dy: 0, dims: BOTH },
      ],
      "pan past the canvas",
    );
    const [x0] = run.outputs.window.value.x;
    // 80 px of 320 is a quarter past the edge, shown resisted.
    expect(x0).toBeLessThan(0);
    expect(x0).toBeGreaterThan(-0.25);
    steps(
      run,
      [
        { type: "PAN_END", vx: 0, vy: 0 },
        { type: "SETTLE_FRAME", dt: 150 },
        { type: "SETTLE_FRAME", dt: 150 },
      ],
      "pan release",
    );
    // The spring-back lands at 300 ms; the phase goes idle a quiet frame on.
    expect(run.outputs.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    expect(run.model.phase).toBe("settling");
    stepViewportRun(
      run,
      { event: { type: "SETTLE_FRAME", dt: 16 } },
      "spring-back",
    );
    expect(run.model.phase).toBe("idle");
  });

  it("eases back to the full chart on an animated reset", () => {
    const run = polarRun(undefined);
    steps(
      run,
      [
        { type: "SET_WINDOW", window: { x: [0.25, 0.75], y: [0.25, 0.75] } },
        { type: "SETTLE_END" },
        { type: "RESET", duration: 300 },
        { type: "SETTLE_FRAME", dt: 150 },
      ],
      "animated reset",
    );
    expect(run.model.phase).toBe("settling");
    stepViewportRun(
      run,
      { event: { type: "SETTLE_FRAME", dt: 150 } },
      "animated reset",
    );
    expect(run.outputs.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    expect(run.model.phase).toBe("settling");
    stepViewportRun(
      run,
      { event: { type: "SETTLE_FRAME", dt: 16 } },
      "animated reset",
    );
    expect(run.model.phase).toBe("idle");
  });
});
