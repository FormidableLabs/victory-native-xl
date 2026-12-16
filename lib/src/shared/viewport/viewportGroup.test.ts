import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Matrix4 } from "react-native-skia";
import {
  createProviderGate,
  createRecordedOutputs,
  observeProviderGate,
  createSteppedChart,
  plainValue,
  runViewportHandOver,
  runViewportStep,
} from "../../../test/viewport/viewportHarness";
import { identity4, setScale, setTranslate } from "../../utils/transform";
import {
  reduceChartViewport,
  type ViewportEvent,
  type ViewportModel,
} from "./reduceChartViewport";
import { sameViewportLimits } from "./viewportGroup";
import { getViewportSettings } from "./viewportSettings";
import {
  matrixFromWindow,
  sameViewportMatrix,
  UNCONSTRAINED,
  windowFromMatrix,
  type ViewportConstraints,
  type ViewportLayout,
} from "./viewportMath";

const PLOT: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
const BOTH = { x: true, y: true };
const BOUNDED_X: ViewportConstraints = {
  x: { bounds: [0, 1], minSpan: 0, maxSpan: Infinity },
  y: { bounds: null, minSpan: 0, maxSpan: Infinity },
};

/** The matrix a fraction t of the way from one matrix to another. */
const lerp4 = (from: Matrix4, to: Matrix4, t: number): Matrix4 => {
  const at = (i: number) => from[i]! + (to[i]! - from[i]!) * t;
  // prettier-ignore
  return [
    at(0), at(1), at(2), at(3),
    at(4), at(5), at(6), at(7),
    at(8), at(9), at(10), at(11),
    at(12), at(13), at(14), at(15),
  ];
};
const bandRawOf = (model: ViewportModel) =>
  model.over.x?.kind === "band" ? model.over.x.raw : null;
const expectMatrix = (actual: Matrix4 | null, expected: Matrix4) => {
  expect(actual).not.toBeNull();
  expected.forEach((value, i) => {
    expect(actual![i]).toBeCloseTo(value, 9);
  });
};

/** A chart on PLOT that has run its first step. */
const mounted = (constraints: ViewportConstraints = UNCONSTRAINED) => {
  const chart = createSteppedChart(PLOT, { constraints });
  runViewportStep(chart);
  return chart;
};

describe("stepViewportGroup", () => {
  it("changes nothing until the layout is measured", () => {
    const chart = createSteppedChart({ left: 0, top: 0, width: 0, height: 0 });
    const model = chart.model;
    expect(
      runViewportStep(chart, {
        type: "PAN_CHANGE",
        dx: 10,
        dy: 0,
        dims: BOTH,
      }),
    ).toBeNull();
    expect(chart.model).toBe(model);
    expect(chart.applied).toBeNull();
  });

  it("returns its input when nothing changes", () => {
    const chart = mounted();
    const group = chart.group.value;
    expect(runViewportStep(chart)).toBeNull();
    expect(chart.group.value).toBe(group);
  });

  it("adopts the initial matrix once the layout is measured, without a write", () => {
    // useChartTransformState({ scaleX: 2 }) starts with this matrix.
    const initial = setScale(identity4, 2, 1);
    const matrix = plainValue(initial);
    const chart = createSteppedChart(PLOT, { matrix });

    expect(runViewportStep(chart)).toBeNull();
    // Scaled about the canvas origin, as before the viewport model.
    expect(chart.model.layout).toEqual(PLOT);
    expect(chart.model.window.x[0]).toBeCloseTo(-25 / 400, 12);
    expect(chart.model.window.x[1]).toBeCloseTo(-25 / 400 + 0.5, 12);
    expect(chart.model.window.y).toEqual([0, 1]);
    expect(chart.outputs.window.value).toBe(chart.model.window);
    expect(matrix.value).toBe(initial);
    expect(chart.applied).toBe(initial);
  });

  it("does not read its own write back as an external one", () => {
    const chart = mounted();
    runViewportStep(chart, { type: "PAN_CHANGE", dx: 30, dy: 0, dims: BOTH });
    const model = chart.model;
    expect(runViewportStep(chart)).toBeNull();
    expect(chart.model).toBe(model);
  });

  it("adopts an external write inside the limits without writing it back", () => {
    const chart = mounted(BOUNDED_X);
    runViewportStep(chart, { type: "PINCH_START", focalX: 250, focalY: 170 });
    runViewportStep(chart, {
      type: "PINCH_CHANGE",
      scale: 2,
      focalX: 250,
      focalY: 170,
      dims: BOTH,
    });
    const external = setTranslate(chart.outputs.matrix.value, -80, 0);
    chart.outputs.matrix.value = external;

    expect(runViewportStep(chart)).toBeNull();
    expect(chart.model.window.x[0]).toBeCloseTo(15 / 400, 12);
    expect(chart.outputs.window.value).toBe(chart.model.window);
    expect(chart.outputs.matrix.value).toBe(external);
    expect(chart.applied).toBe(external);
    expect(runViewportStep(chart)).toBeNull();
  });

  it("follows an animation on the matrix without writing", () => {
    // What withTiming on state.matrix does: a new interpolated matrix every
    // frame. A write from the chart would cancel the animation, so neither
    // the adoption nor the settle frames write. In a frame, Reanimated runs
    // the animation's step, then the settle frame (both requestAnimationFrame
    // callbacks, in the order they were requested), then the reaction; the
    // settle frame's step adopts the new matrix first, so the settle holds
    // while the animation runs.
    const chart = mounted();
    const from = matrixFromWindow({ x: [0.3, 0.55], y: [0.1, 0.6] }, PLOT);
    for (let frame = 0; frame <= 30; frame++) {
      const t = frame / 30;
      const m = lerp4(from, identity4, t);
      chart.outputs.matrix.value = m;
      if (frame > 0) {
        expect(
          runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 }),
          `settle frame ${frame}`,
        ).toBeNull();
      }
      expect(runViewportStep(chart), `frame ${frame}`).toBeNull();
      const shown = windowFromMatrix(m, PLOT);
      expect(chart.model.window.x[0]).toBeCloseTo(shown.x[0], 12);
      expect(chart.model.window.y[1]).toBeCloseTo(shown.y[1], 12);
      expect(chart.outputs.window.value).toBe(chart.model.window);
      expect(chart.model.phase).toBe("settling");
      expect(chart.outputs.phase.value).toBe("settling");
    }
    expect(chart.model.window).toEqual({ x: [0, 1], y: [0, 1] });
    // The first frame without a write ends the settle.
    expect(runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 })).toBeNull();
    expect(chart.model.phase).toBe("idle");
    expect(chart.outputs.phase.value).toBe("idle");
  });

  it("lets a gesture take over from an animation once it moves the chart", () => {
    const chart = mounted();
    const frame = matrixFromWindow({ x: [0.2, 0.7], y: [0, 1] }, PLOT);
    chart.outputs.matrix.value = frame;
    expect(runViewportStep(chart, { type: "PAN_START" })).toBeNull();
    expect(chart.model.phase).toBe("gesturing");

    const next = setTranslate(frame, frame[3] + 5, frame[7]);
    chart.outputs.matrix.value = next;
    const written = runViewportStep(chart, {
      type: "PAN_CHANGE",
      dx: 10,
      dy: 0,
      dims: BOTH,
    });
    expectMatrix(written, setTranslate(next, next[3] + 10, next[7]));
  });

  it("writes an external matrix that is not finite back as a valid one", () => {
    const chart = mounted();
    chart.outputs.matrix.value = setScale(identity4, Number.NaN, 1);
    const written = runViewportStep(chart);
    expectMatrix(written, identity4);
  });

  it("writes an external write outside the bounds back once, constrained", () => {
    const chart = mounted(BOUNDED_X);
    chart.outputs.matrix.value = setTranslate(identity4, 80, 0);
    const written = runViewportStep(chart);

    expect(chart.model.window.x).toEqual([0, 1]);
    expectMatrix(written, identity4);
    expect(chart.applied).toBe(written);
    expect(runViewportStep(chart)).toBeNull();
  });

  it("applies the layout, the constraints, an external write, then the event", () => {
    const chart = mounted();
    const before = chart.model;
    const layout = { left: 30, top: 20, width: 500, height: 300 };
    const external = setScale(setTranslate(identity4, -40, 0), 2, 1);
    const event: ViewportEvent = {
      type: "PAN_CHANGE",
      dx: -25,
      dy: 0,
      dims: BOTH,
    };
    chart.layout = layout;
    chart.constraints = BOUNDED_X;
    chart.outputs.matrix.value = external;
    const written = runViewportStep(chart, event);

    const events: ViewportEvent[] = [
      { type: "LAYOUT", ...layout },
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "SET_MATRIX", kx: 2, ky: 1, tx: -40, ty: 0 },
      event,
    ];
    const expected = events.reduce(
      (model, next) => reduceChartViewport(model, next),
      before,
    );
    expect(chart.model).toEqual(expected);
    expectMatrix(written, matrixFromWindow(expected.window, layout));
  });

  it("keeps the window and rewrites the matrix on a layout change", () => {
    const chart = mounted();
    runViewportStep(chart, { type: "PAN_CHANGE", dx: 40, dy: 0, dims: BOTH });
    const window = chart.model.window;
    chart.layout = { ...PLOT, left: 80, width: 300 };
    const written = runViewportStep(chart);

    expect(chart.model.window).toEqual(window);
    expectMatrix(written, matrixFromWindow(window, chart.layout));
  });
});

describe("stepViewportGroup unmeasured plot", () => {
  const UNMEASURED: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };
  const momentum = getViewportSettings({ momentum: true }).settings;

  /** A mounted chart mid-gesture whose plot then loses its layout. */
  const gesturingThenUnmeasured = (
    start: ViewportEvent,
    constraints: ViewportConstraints = UNCONSTRAINED,
  ) => {
    const chart = mounted(constraints);
    runViewportStep(chart, { type: "SETTINGS", ...momentum });
    runViewportStep(chart, start);
    runViewportStep(chart, { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH });
    chart.layout = { ...UNMEASURED };
    // Other events stay ignored while unmeasured.
    const model = chart.model;
    expect(
      runViewportStep(chart, {
        type: "PAN_CHANGE",
        dx: -40,
        dy: 0,
        dims: BOTH,
      }),
    ).toBeNull();
    expect(chart.model).toBe(model);
    return chart;
  };

  const expectEnded = (
    chart: ReturnType<typeof mounted>,
    window: typeof chart.model.window,
  ) => {
    expect(chart.model.phase).toBe("idle");
    expect(chart.model.active).toEqual({ pan: false, pinch: false });
    expect(chart.model.settle).toBeNull();
    expect(chart.model.window).toEqual(window);
    expect(chart.outputs.phase.value).toBe("idle");
    expect(chart.outputs.panActive.value).toBe(false);
    expect(chart.outputs.zoomActive.value).toBe(false);
  };

  it("ends a pan with PAN_END, starting no glide and moving nothing", () => {
    const chart = gesturingThenUnmeasured({ type: "PAN_START" });
    const window = chart.model.window;
    const matrix = chart.outputs.matrix.value;
    expect(
      runViewportStep(chart, { type: "PAN_END", vx: -3000, vy: 0 }),
    ).toBeNull();
    expectEnded(chart, window);
    expect(chart.outputs.matrix.value).toBe(matrix);
  });

  it("ends a pinch with PINCH_END", () => {
    const chart = gesturingThenUnmeasured({
      type: "PINCH_START",
      focalX: 250,
      focalY: 170,
    });
    expect(chart.outputs.zoomActive.value).toBe(true);
    const window = chart.model.window;
    expect(runViewportStep(chart, { type: "PINCH_END" })).toBeNull();
    expectEnded(chart, window);
  });

  it("ends a gesture with CANCEL and UNMOUNT", () => {
    for (const end of [
      { type: "CANCEL", gesture: "pan" },
      { type: "UNMOUNT" },
    ] as const) {
      const chart = gesturingThenUnmeasured({ type: "PAN_START" });
      const window = chart.model.window;
      expect(runViewportStep(chart, end)).toBeNull();
      expectEnded(chart, window);
    }
  });

  it("keeps a rubber band's overshoot until the plot is measured, then springs back", () => {
    const chart = mounted(BOUNDED_X);
    runViewportStep(chart, {
      type: "SETTINGS",
      ...getViewportSettings({ overscroll: "rubberBand" }).settings,
    });
    runViewportStep(chart, { type: "PINCH_START", focalX: 250, focalY: 170 });
    runViewportStep(chart, {
      type: "PINCH_CHANGE",
      scale: 2,
      focalX: 250,
      focalY: 170,
      dims: BOTH,
    });
    runViewportStep(chart, { type: "PINCH_END" });
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: 400, dy: 0, dims: BOTH });
    const window = chart.model.window;
    expect(window.x[0]).toBeLessThan(0);
    chart.layout = { ...UNMEASURED };
    runViewportStep(chart, { type: "PAN_END", vx: 0, vy: 0 });
    expectEnded(chart, window);
    chart.layout = { ...PLOT };
    runViewportStep(chart);
    expect(chart.model.settle?.kind).toBe("ease");
  });

  it("stops a running glide where it is when the plot loses its layout", () => {
    const chart = mounted();
    runViewportStep(chart, { type: "SETTINGS", ...momentum });
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH });
    runViewportStep(chart, { type: "PAN_END", vx: -3000, vy: 0 });
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expect(chart.model.settle?.kind).toBe("momentum");
    const window = chart.model.window;
    const matrix = chart.outputs.matrix.value;
    chart.layout = { ...UNMEASURED };
    runViewportStep(chart);
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expectEnded(chart, window);
    const model = chart.model;
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expect(chart.model).toBe(model);
    chart.layout = { ...PLOT };
    runViewportStep(chart);
    expect(chart.model.window).toEqual(window);
    expect(chart.model.settle).toBeNull();
    expect(chart.outputs.matrix.value).toEqual(matrix);
  });

  it("keeps a running spring-back's overshoot, and springs back once measured", () => {
    const chart = mounted(BOUNDED_X);
    runViewportStep(chart, {
      type: "SETTINGS",
      ...getViewportSettings({ overscroll: "rubberBand" }).settings,
    });
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: 200, dy: 0, dims: BOTH });
    runViewportStep(chart, { type: "PAN_END", vx: 0, vy: 0 });
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expect(chart.model.settle?.kind).toBe("ease");
    const shown = chart.model.window.x[0];
    expect(shown).toBeLessThan(0);
    chart.layout = { ...UNMEASURED };
    runViewportStep(chart);
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expect(chart.model.phase).toBe("idle");
    expect(chart.model.settle).toBeNull();
    expect(chart.model.over.x).not.toBeNull();
    expect(chart.model.window.x[0]).toBeCloseTo(shown, 9);
    expect(chart.outputs.phase.value).toBe("idle");
    chart.layout = { ...PLOT };
    runViewportStep(chart);
    const settle = chart.model.settle;
    expect(settle?.kind).toBe("ease");
    if (settle?.kind !== "ease") return;
    expect(settle.from.x[0]).toBeCloseTo(shown, 9);
    expect(settle.to.x[0]).toBe(0);
  });

  describe("a stop on an unmeasured plot keeps one window", () => {
    const FREE = { bounds: null, minSpan: 0, maxSpan: Infinity };
    const xBounds = (lo: number, hi: number): ViewportConstraints => ({
      x: { bounds: [lo, hi], minSpan: 0, maxSpan: Infinity },
      y: FREE,
    });
    /** The reaction to what the chart published, then the frames. */
    const frames = (chart: ReturnType<typeof mounted>, n: number) => {
      runViewportStep(chart);
      for (let i = 0; i < n; i++) {
        runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
      }
    };
    const toRest = (chart: ReturnType<typeof mounted>) => {
      for (let i = 0; i < 100 && chart.model.phase !== "idle"; i++) {
        runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
      }
      expect(chart.model.phase).toBe("idle");
    };
    const expectOneWindow = (chart: ReturnType<typeof mounted>) => {
      const shown = windowFromMatrix(chart.outputs.matrix.value, chart.layout);
      expect(shown.x[0]).toBeCloseTo(chart.model.window.x[0], 9);
      expect(shown.x[1]).toBeCloseTo(chart.model.window.x[1], 9);
      expect(shown.y[0]).toBeCloseTo(chart.model.window.y[0], 9);
      expect(shown.y[1]).toBeCloseTo(chart.model.window.y[1], 9);
    };
    /** Loses the layout for a frame, then gets the same layout back. */
    const blink = (chart: ReturnType<typeof mounted>) => {
      chart.layout = { ...UNMEASURED };
      frames(chart, 1);
      chart.layout = { ...PLOT };
      runViewportStep(chart);
      toRest(chart);
    };
    /** The next 1 px pan (away from the bound) moves the matrix by 1 px. */
    const expectNoJumpOnPan = (chart: ReturnType<typeof mounted>, dx = 1) => {
      const before = chart.outputs.matrix.value[3];
      runViewportStep(chart, { type: "PAN_START" });
      runViewportStep(chart, { type: "PAN_CHANGE", dx, dy: 0, dims: BOTH });
      expect(chart.outputs.matrix.value[3] - before).toBeCloseTo(dx, 6);
    };

    /** An animated setViewport whose bounds tighten past it mid-ease. */
    const easedPastNewBounds = (snap: number[] | null) => {
      const chart = mounted(xBounds(0, 2));
      runViewportStep(chart, {
        type: "SETTINGS",
        ...getViewportSettings({ snap: { x: snap } }).settings,
      });
      runViewportStep(chart, { type: "SET_WINDOW", window: { x: [0, 0.5] } });
      toRest(chart);
      runViewportStep(chart, {
        type: "SET_WINDOW",
        window: { x: [1, 1.5] },
        duration: 300,
      });
      frames(chart, 5);
      chart.constraints = xBounds(0, 0.6);
      frames(chart, 1);
      expect(chart.model.settle?.kind).toBe("ease");
      expect(chart.model.window.x[1]).toBeGreaterThan(0.6);
      return chart;
    };

    it("writes the clamped window when the same layout returns (animated setViewport)", () => {
      const chart = easedPastNewBounds(null);
      blink(chart);
      expectOneWindow(chart);
      expect(chart.model.window.x[1]).toBeCloseTo(0.6, 12);
      expectNoJumpOnPan(chart);
    });

    it("writes the clamped window of a glide eased into new bounds", () => {
      const chart = mounted(xBounds(0, 2));
      runViewportStep(chart, {
        type: "SETTINGS",
        ...getViewportSettings({ momentum: true }).settings,
      });
      runViewportStep(chart, { type: "SET_WINDOW", window: { x: [1, 1.5] } });
      toRest(chart);
      runViewportStep(chart, { type: "PAN_START" });
      runViewportStep(chart, {
        type: "PAN_CHANGE",
        dx: 40,
        dy: 0,
        dims: BOTH,
      });
      runViewportStep(chart, { type: "PAN_END", vx: 1500, vy: 0 });
      frames(chart, 1);
      expect(chart.model.settle?.kind).toBe("momentum");
      chart.constraints = xBounds(0, 0.6);
      frames(chart, 1);
      expect(chart.model.settle?.kind).toBe("ease");
      expect(chart.model.window.x[1]).toBeGreaterThan(0.6);
      blink(chart);
      expectOneWindow(chart);
      expect(chart.model.window.x[1]).toBeCloseTo(0.6, 12);
      expectNoJumpOnPan(chart);
    });

    it("rests a snap chart on its lattice after the stop", () => {
      const lattice = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5];
      const chart = easedPastNewBounds(lattice);
      blink(chart);
      expectOneWindow(chart);
      const [x0, x1] = chart.model.window.x;
      expect(x1).toBeLessThanOrEqual(0.6 + 1e-12);
      expect(lattice.some((entry) => Math.abs(entry - x0) < 1e-12)).toBe(true);
      expectNoJumpOnPan(chart, x0 > 0 ? 1 : -1);
    });
  });
});

const MOMENTUM = getViewportSettings({ momentum: true }).settings;
const RUBBER_BAND = getViewportSettings({ overscroll: "rubberBand" }).settings;

describe("the viewport step for one chart", () => {
  const moved = setTranslate(identity4, 40, 0);

  it("applies published settings before the event, and only when they change", () => {
    const chart = mounted();
    chart.settings = MOMENTUM;
    expect(runViewportStep(chart)).toBeNull();
    expect(chart.model.settings).toEqual(MOMENTUM);
    const model = chart.model;
    chart.settings = getViewportSettings({ momentum: true }).settings;
    runViewportStep(chart);
    expect(chart.model).toBe(model);
  });

  it("does not settle on the chart's first read of the matrix", () => {
    const chart = createSteppedChart(PLOT, { matrix: plainValue(moved) });
    runViewportStep(chart);
    expect(chart.model.phase).toBe("idle");
    expect(chart.outputs.phase.value).toBe("idle");
  });

  it("settles for a write at rest, and its frame writes neither the matrix nor the window", () => {
    const chart = mounted();
    chart.outputs.matrix.value = moved;
    expect(runViewportStep(chart)).toBeNull();
    expect(chart.outputs.phase.value).toBe("settling");
    const window = chart.outputs.window.value;
    const applied = chart.applied;
    expect(runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 })).toBeNull();
    expect(chart.outputs.phase.value).toBe("idle");
    expect(chart.applied).toBe(applied);
    expect(chart.outputs.window.value).toBe(window);
    expect(chart.outputs.matrix.value).toBe(moved);
  });

  it("stops its glide for a finger, and a finger at rest changes nothing", () => {
    const chart = mounted();
    chart.settings = MOMENTUM;
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH });
    runViewportStep(chart, { type: "PAN_END", vx: -3000, vy: 0 });
    const glided = chart.model.window.x[0];
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    expect(chart.model.window.x[0]).toBeGreaterThan(glided);
    expect(chart.outputs.phase.value).toBe("settling");
    runViewportStep(chart, { type: "INTERRUPT" });
    expect(chart.outputs.phase.value).toBe("idle");
    const model = chart.model;
    runViewportStep(chart, { type: "INTERRUPT" });
    expect(chart.model).toBe(model);
  });

  it("leaves a stopped spring-back to the gesture's end", () => {
    const chart = mounted(BOUNDED_X);
    chart.settings = RUBBER_BAND;
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: 200, dy: 0, dims: BOTH });
    runViewportStep(chart, { type: "PAN_END", vx: 0, vy: 0 });
    runViewportStep(chart, { type: "CANCEL", gesture: "pan" });
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    runViewportStep(chart, { type: "SETTLE_FRAME", dt: 16 });
    runViewportStep(chart, { type: "INTERRUPT" });
    expect(chart.model.phase).toBe("idle");
    expect(bandRawOf(chart.model)).not.toBeNull();
    const model = chart.model;
    runViewportStep(chart);
    expect(chart.model).toBe(model);
    runViewportStep(chart, { type: "CANCEL", gesture: "pan" });
    expect(chart.model.settle?.kind).toBe("ease");
  });

  it("changes and writes nothing for an event after UNMOUNT", () => {
    const chart = mounted(BOUNDED_X);
    chart.settings = MOMENTUM;
    runViewportStep(chart, { type: "INTERRUPT" });
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "UNMOUNT" });
    const group = chart.group.value;
    const matrix = chart.outputs.matrix.value;
    for (const event of [
      { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: 1500, vy: 0 },
      { type: "SETTLE_FRAME", dt: 16 },
      { type: "CANCEL", gesture: "pan" },
    ] satisfies ViewportEvent[]) {
      expect(runViewportStep(chart, event), event.type).toBeNull();
      expect(chart.group.value, event.type).toBe(group);
    }
    expect(chart.outputs.matrix.value).toBe(matrix);
    expect(chart.outputs.phase.value).toBe("idle");
    expect(chart.outputs.panActive.value).toBe(false);
    expect(group.ids).toEqual([]);
    expect(group.charts).toEqual({});
  });

  it("reads the matrix as a first read on MOUNT, then pans from it", () => {
    const chart = mounted();
    runViewportStep(chart, { type: "UNMOUNT" });
    // The view moved while the chart was away.
    chart.outputs.matrix.value = matrixFromWindow(
      { x: [0.25, 0.75], y: [0, 1] },
      PLOT,
    );
    runViewportStep(chart, { type: "MOUNT" });
    expect(chart.outputs.phase.value).toBe("idle");
    expect(chart.outputs.window.value.x[0]).toBeCloseTo(0.25, 9);
    runViewportStep(chart, { type: "INTERRUPT" });
    runViewportStep(chart, { type: "PAN_START" });
    runViewportStep(chart, { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH });
    expect(chart.outputs.window.value.x[0]).toBeCloseTo(
      0.25 + (40 / 400) * 0.5,
      9,
    );
  });
});

describe("sameViewportMatrix", () => {
  const zoomed = matrixFromWindow({ x: [0.731, 0.7312], y: [0.2, 0.9] }, PLOT);

  it("ignores last-bit noise", () => {
    for (const m of [identity4, zoomed]) {
      const noisy = setTranslate(
        setScale(m, m[0] * (1 + 4e-16), m[5] * (1 - 4e-16)),
        m[3] * (1 + 4e-16) + 1e-13,
        m[7] - 1e-13,
      );
      expect(sameViewportMatrix(m, noisy, PLOT)).toBe(true);
    }
  });

  it("sees a 1 px translation and a 2x scale, zoomed or not", () => {
    for (const m of [identity4, zoomed]) {
      expect(sameViewportMatrix(m, setTranslate(m, m[3] + 1, m[7]), PLOT)).toBe(
        false,
      );
      expect(sameViewportMatrix(m, setTranslate(m, m[3], m[7] - 1), PLOT)).toBe(
        false,
      );
      expect(sameViewportMatrix(m, setScale(m, m[0] * 2, m[5]), PLOT)).toBe(
        false,
      );
    }
    expect(sameViewportMatrix(identity4, setScale(identity4, 2, 1), PLOT)).toBe(
      false,
    );
  });

  it("reads anything not finite as different", () => {
    expect(
      sameViewportMatrix(identity4, setScale(identity4, Number.NaN, 1), PLOT),
    ).toBe(false);
    expect(
      sameViewportMatrix(identity4, setTranslate(identity4, Infinity, 0), PLOT),
    ).toBe(false);
  });
});

describe("stepViewportGroup external writes", () => {
  it("still reads a 1 px setTranslate and a setScale(m, 2, 1) as writes", () => {
    const chart = mounted();
    chart.outputs.matrix.value = setTranslate(chart.outputs.matrix.value, 1, 0);
    runViewportStep(chart);
    expect(chart.model.window.x[0]).toBeCloseTo(-1 / 400, 12);

    chart.outputs.matrix.value = setScale(chart.outputs.matrix.value, 2, 1);
    runViewportStep(chart);
    expect(chart.model.window.x[1] - chart.model.window.x[0]).toBeCloseTo(
      0.5,
      12,
    );
  });
});

describe("sameViewportLimits", () => {
  const limits = (
    bounds: [number, number] | null,
    minSpan = 0,
    overscroll: "clamp" | "rubberBand" = "clamp",
  ) => ({
    constraints: {
      x: { bounds, minSpan, maxSpan: Infinity },
      y: { bounds: null, minSpan: 0, maxSpan: Infinity },
    },
    overscroll,
  });

  it("reads bounds that differ by a plot's size difference as the same", () => {
    expect(sameViewportLimits(limits([0, 1]), limits([0.01, 0.99]))).toBe(true);
    expect(sameViewportLimits(limits(null), limits(null))).toBe(true);
  });

  it("sees other bounds, zoom limits and overscroll", () => {
    expect(sameViewportLimits(limits([0, 1]), limits(null))).toBe(false);
    expect(sameViewportLimits(limits([0, 1]), limits([0, 2]))).toBe(false);
    expect(sameViewportLimits(limits(null, 0.25), limits(null, 0.5))).toBe(
      false,
    );
    expect(
      sameViewportLimits(limits(null), limits(null, 0, "rubberBand")),
    ).toBe(false);
  });
});

describe("the transform provider's gate while the matrix is written at rest", () => {
  const FRAME: ViewportEvent = { type: "SETTLE_FRAME", dt: 16 };

  it("does not send on every frame of an animation", () => {
    const chart = mounted();
    const gate = createProviderGate(chart);
    observeProviderGate(gate);
    const sent = gate.regenerations;
    for (let frame = 0; frame < 20; frame++) {
      const { matrix } = chart.outputs;
      matrix.value = setTranslate(matrix.value, matrix.value[3] - 1, 0);
      // A frame: the animation and the settle loop, then the reactions.
      // The provider's reaction can run before the chart's.
      if (chart.outputs.phase.value === "settling") {
        runViewportStep(chart, FRAME);
      }
      observeProviderGate(gate);
      runViewportStep(chart);
      observeProviderGate(gate);
    }
    while (chart.outputs.phase.value !== "idle") {
      runViewportStep(chart, FRAME);
      observeProviderGate(gate);
    }
    // One when the first write arrives before the settle starts, one at
    // rest.
    expect(gate.regenerations - sent).toBeLessThanOrEqual(2);
    expect(gate.generation!.window.x[0]).toBeCloseTo(20 / 400, 9);
  });

  it("sends nothing while the chart has no plot", () => {
    const chart = mounted();
    const gate = createProviderGate(chart);
    observeProviderGate(gate);
    chart.layout = { left: 0, top: 0, width: 0, height: 0 };
    runViewportStep(chart);
    observeProviderGate(gate);
    const sent = gate.regenerations;
    for (let frame = 0; frame < 20; frame++) {
      const { matrix } = chart.outputs;
      matrix.value = setTranslate(matrix.value, matrix.value[3] - 1, 0);
      runViewportStep(chart);
      observeProviderGate(gate);
    }
    expect(gate.regenerations).toBe(sent);
  });

  it("sends the second chart's own window and transform", () => {
    const B: ViewportLayout = { left: 90, top: 30, width: 500, height: 260 };
    const outputs = createRecordedOutputs();
    const a = createSteppedChart(PLOT, { outputs });
    const b = createSteppedChart(B, { outputs });
    runViewportStep(a);
    runViewportStep(b);
    const gate = createProviderGate(b);
    runViewportStep(a, {
      type: "SET_WINDOW",
      window: { x: [0.4, 0.5], y: [0, 1] },
    });
    runViewportStep(a, { type: "SETTLE_END" });
    runViewportStep(b);
    observeProviderGate(gate);
    // The state's matrix is the first chart's: 50 · −9 − 10 · 0.4 · 400.
    expect(outputs.matrix.value[3]).toBeCloseTo(-2050, 9);
    expect(outputs.phase.value).toBe("idle");
    const { window, transform, layout } = gate.generation!;
    expect(layout).toEqual(B);
    expect(window.x[0]).toBeCloseTo(0.4, 12);
    expect(window.x[1]).toBeCloseTo(0.5, 12);
    // On the second chart's plot: 90 · −9 − 10 · 0.4 · 500.
    expect(transform.kx).toBeCloseTo(10, 9);
    expect(transform.tx).toBeCloseTo(-2810, 9);
    expect(transform.ky).toBeCloseTo(1, 12);
    expect(transform.ty).toBeCloseTo(0, 9);
  });
});

/**
 * Charts that share a transformState: one model, which any chart's events
 * move. The assertions read what a chart shows: the state's outputs and the
 * matrix every chart draws.
 */
describe("the viewport step for charts that share a transformState", () => {
  const WIDE: ViewportLayout = { left: 20, top: 20, width: 500, height: 300 };

  const pair = ({
    constraints = [UNCONSTRAINED, UNCONSTRAINED],
    settings = [undefined, undefined],
    layouts = [PLOT, PLOT],
  }: {
    constraints?: [ViewportConstraints, ViewportConstraints];
    settings?: [
      ReturnType<typeof getViewportSettings>["settings"] | undefined,
      ReturnType<typeof getViewportSettings>["settings"] | undefined,
    ];
    layouts?: [ViewportLayout, ViewportLayout];
  } = {}) => {
    const outputs = createRecordedOutputs();
    const chartAt = (i: 0 | 1) => {
      const chart = createSteppedChart(layouts[i], {
        outputs,
        constraints: constraints[i],
      });
      chart.settings = settings[i];
      return chart;
    };
    const a = chartAt(0);
    const b = chartAt(1);
    const charts = [a, b];
    /**
     * One event on a chart, then every chart's reaction, as a frame runs.
     * After an unmount comes the hand-over step of the next frame.
     */
    const send = (chart: typeof a, event: ViewportEvent | null = null) => {
      runViewportStep(chart, event);
      if (event?.type === "UNMOUNT") runViewportHandOver(chart);
      for (let round = 0; round < 3; round++) {
        let wrote = false;
        for (const each of charts) {
          if (each.mounted && runViewportStep(each)) wrote = true;
        }
        if (!wrote) return;
      }
      throw new Error("the reactions do not settle");
    };
    send(a);
    send(b);
    for (const value of Object.values(outputs)) value.writes.length = 0;
    const x = () => outputs.window.value.x;
    /** The window the matrix shows on the reference plot. */
    const drawn = () => windowFromMatrix(outputs.matrix.value, layouts[0]!);
    return { a, b, outputs, send, x, drawn };
  };

  const TIGHT: ViewportConstraints = {
    x: { bounds: [0.2, 0.8], minSpan: 0, maxSpan: Infinity },
    y: { bounds: null, minSpan: 0, maxSpan: Infinity },
  };
  const pan = (dx: number): ViewportEvent => ({
    type: "PAN_CHANGE",
    dx,
    dy: 0,
    dims: BOTH,
  });
  const frame: ViewportEvent = { type: "SETTLE_FRAME", dt: 16 };

  it("settles once for an animated move on the state's frames", () => {
    const { a, b, outputs, send, x, drawn } = pair();
    send(a, {
      type: "SET_WINDOW",
      window: { x: [0.25, 0.75], y: [0, 1] },
      duration: 100,
    });
    for (let i = 0; i < 20; i++) send(i % 2 === 0 ? b : a, frame);
    expect(outputs.phase.writes).toEqual(["settling", "idle"]);
    expect(x()).toEqual([0.25, 0.75]);
    expect(drawn().x[0]).toBeCloseTo(0.25, 9);
  });

  it("finishes a settle on the frames of the loop of a chart that unmounted", () => {
    const { a, outputs, send, x } = pair();
    send(a, {
      type: "SET_WINDOW",
      window: { x: [0.25, 0.75], y: [0, 1] },
      duration: 100,
    });
    send(a, { type: "UNMOUNT" });
    expect(outputs.phase.value).toBe("settling");
    for (let i = 0; i < 20; i++) send(a, frame);
    expect(outputs.phase.value).toBe("idle");
    expect(x()).toEqual([0.25, 0.75]);
  });

  it("stops one chart's glide when a finger lands on the other, and that chart's pan goes on from there", () => {
    const { a, b, outputs, send, x } = pair({ settings: [MOMENTUM, MOMENTUM] });
    send(a, { type: "PAN_START" });
    send(a, pan(-40));
    send(a, { type: "PAN_END", vx: -3000, vy: 0 });
    send(a, frame);
    expect(outputs.phase.value).toBe("settling");
    const stopped = x()[0];
    send(b, { type: "INTERRUPT" });
    expect(outputs.phase.value).toBe("idle");
    send(a, frame);
    expect(x()[0]).toBe(stopped);
    send(b, { type: "PAN_START" });
    send(b, pan(-40));
    expect(outputs.phase.value).toBe("gesturing");
    expect(x()[0]).toBeCloseTo(stopped + 40 / 400, 9);
  });

  it("replaces one chart's glide with the other chart's animated move", () => {
    const { a, b, outputs, send, x } = pair({
      settings: [MOMENTUM, undefined],
    });
    send(a, { type: "PAN_START" });
    send(a, pan(-40));
    send(a, { type: "PAN_END", vx: -3000, vy: 0 });
    send(a, frame);
    send(b, {
      type: "SET_WINDOW",
      window: { x: [0.5, 1.5], y: [0, 1] },
      duration: 100,
    });
    for (let i = 0; i < 20; i++) send(a, frame);
    expect(outputs.phase.value).toBe("idle");
    expect(x()).toEqual([0.5, 1.5]);
  });

  it("stays gesturing until the last pan lifts, and that chart's release glides", () => {
    const { a, b, outputs, send, x } = pair({
      settings: [undefined, MOMENTUM],
    });
    send(a, { type: "PAN_START" });
    send(b, { type: "PAN_START" });
    send(a, pan(-40));
    send(b, pan(-40));
    expect(x()[0]).toBeCloseTo(80 / 400, 9);
    send(a, { type: "PAN_END", vx: -3000, vy: 0 });
    send(a, { type: "CANCEL", gesture: "pan" });
    expect(outputs.phase.value).toBe("gesturing");
    expect(outputs.panActive.value).toBe(true);
    send(b, pan(-40));
    expect(x()[0]).toBeCloseTo(120 / 400, 9);
    send(b, { type: "PAN_END", vx: -3000, vy: 0 });
    expect(outputs.phase.value).toBe("settling");
    send(b, frame);
    send(b, frame);
    expect(x()[0]).toBeGreaterThan(120 / 400);
    expect(outputs.phase.writes).toEqual(["gesturing", "settling"]);
    expect(outputs.panActive.writes).toEqual([true, false]);
  });

  it("keeps the flags on while any chart's gesture is active", () => {
    const { a, b, outputs, send } = pair();
    send(a, { type: "PAN_START" });
    send(b, { type: "PINCH_START", focalX: 250, focalY: 170 });
    expect(outputs.panActive.value).toBe(true);
    expect(outputs.zoomActive.value).toBe(true);
    send(a, { type: "PAN_END", vx: 0, vy: 0 });
    expect(outputs.panActive.value).toBe(false);
    expect(outputs.zoomActive.value).toBe(true);
    expect(outputs.phase.value).toBe("gesturing");
    send(b, { type: "PINCH_END" });
    expect(outputs.phase.value).toBe("idle");
  });

  it("applies each chart's pinch relative to its own last scale", () => {
    const { a, b, send, x } = pair();
    const pinch = (scale: number): ViewportEvent => ({
      type: "PINCH_CHANGE",
      scale,
      focalX: 50,
      focalY: 20,
      dims: BOTH,
    });
    send(a, { type: "PINCH_START", focalX: 50, focalY: 20 });
    send(a, pinch(2));
    send(b, { type: "PINCH_START", focalX: 50, focalY: 20 });
    send(a, pinch(4));
    expect(x()[1] - x()[0]).toBeCloseTo(1 / 4, 12);
    send(b, pinch(2));
    expect(x()[1] - x()[0]).toBeCloseTo(1 / 8, 12);
    send(b, { type: "PINCH_END" });
    send(a, pinch(2));
    expect(x()[1] - x()[0]).toBeCloseTo(1 / 4, 12);
    send(a, { type: "PINCH_END" });
    send(a, { type: "PINCH_START", focalX: 50, focalY: 20 });
    send(a, pinch(2));
    expect(x()[1] - x()[0]).toBeCloseTo(1 / 8, 12);
  });

  it("moves at once for a programmatic move on one chart during the other's gesture", () => {
    const { a, b, outputs, send, x } = pair();
    send(a, { type: "PAN_START" });
    send(b, { type: "RESET", duration: 300 });
    expect(outputs.phase.value).toBe("gesturing");
    expect(x()).toEqual([0, 1]);
    send(a, pan(-40));
    expect(x()[0]).toBeCloseTo(40 / 400, 9);
  });

  describe("a rubber band", () => {
    const rubber = () =>
      pair({
        constraints: [BOUNDED_X, BOUNDED_X],
        settings: [RUBBER_BAND, RUBBER_BAND],
      });
    const pull = ({ a, send }: ReturnType<typeof rubber>) => {
      send(a, { type: "INTERRUPT" });
      send(a, { type: "PAN_START" });
      send(a, pan(200));
    };

    it("shows the overshoot in the matrix every chart draws", () => {
      const charts = rubber();
      pull(charts);
      expect(charts.x()[0]).toBeLessThan(0);
      expect(charts.drawn().x[0]).toBeCloseTo(charts.x()[0], 9);
    });

    it("holds a spring-back that a finger on the other chart stopped, and springs back when it lifts", () => {
      const charts = rubber();
      const { a, b, outputs, send, x } = charts;
      pull(charts);
      send(a, { type: "PAN_END", vx: 0, vy: 0 });
      send(a, { type: "CANCEL", gesture: "pan" });
      send(a, frame);
      send(a, frame);
      send(b, { type: "INTERRUPT" });
      expect(outputs.phase.value).toBe("idle");
      const held = x()[0];
      expect(held).toBeLessThan(0);
      send(a, frame);
      send(b);
      expect(x()[0]).toBe(held);
      send(b, { type: "CANCEL", gesture: "pan" });
      expect(outputs.phase.value).toBe("settling");
      for (let i = 0; i < 40; i++) send(b, frame);
      expect(outputs.phase.value).toBe("idle");
      expect(x()[0]).toBeCloseTo(0, 9);
    });

    it("holds the overshoot through a tap on the first chart while a finger rests on the other", () => {
      const charts = rubber();
      const { a, b, outputs, send, x } = charts;
      pull(charts);
      send(a, { type: "PAN_END", vx: 0, vy: 0 });
      send(a, { type: "CANCEL", gesture: "pan" });
      send(a, frame);
      send(b, { type: "INTERRUPT" });
      const held = x()[0];
      expect(held).toBeLessThan(0);
      send(a, { type: "INTERRUPT" });
      send(a, { type: "CANCEL", gesture: "pan" });
      expect(outputs.phase.value).toBe("idle");
      send(a, frame);
      expect(x()[0]).toBe(held);
      send(b, { type: "CANCEL", gesture: "pan" });
      expect(outputs.phase.value).toBe("settling");
    });

    it("holds the overshoot of a chart that unmounts mid-pull while a finger rests on the other", () => {
      const charts = rubber();
      const { a, b, outputs, send, x } = charts;
      send(b, { type: "INTERRUPT" });
      pull(charts);
      const held = x()[0];
      expect(held).toBeLessThan(0);
      send(a, { type: "UNMOUNT" });
      expect(outputs.phase.value).toBe("idle");
      expect(x()[0]).toBe(held);
      send(b, { type: "CANCEL", gesture: "pan" });
      expect(outputs.phase.value).toBe("settling");
      for (let i = 0; i < 40; i++) send(b, frame);
      expect(x()[0]).toBeCloseTo(0, 9);
    });

    it("goes on from the stopped overshoot when the other chart pans, and its end springs back", () => {
      const charts = rubber();
      const { a, b, outputs, send, x } = charts;
      pull(charts);
      send(a, { type: "PAN_END", vx: 0, vy: 0 });
      send(a, { type: "CANCEL", gesture: "pan" });
      send(a, frame);
      send(b, { type: "INTERRUPT" });
      const held = x()[0];
      send(b, { type: "PAN_START" });
      send(b, pan(40));
      expect(x()[0]).toBeLessThan(held);
      send(b, { type: "PAN_END", vx: 0, vy: 0 });
      expect(outputs.phase.value).toBe("settling");
      for (let i = 0; i < 40; i++) send(a, frame);
      expect(x()[0]).toBeCloseTo(0, 9);
    });

    it("shows the overshoot during two pulls, and the last lift springs back", () => {
      const charts = rubber();
      const { a, b, outputs, send, x } = charts;
      pull(charts);
      send(b, { type: "INTERRUPT" });
      send(b, { type: "PAN_START" });
      const one = x()[0];
      send(b, pan(100));
      expect(x()[0]).toBeLessThan(one);
      send(a, { type: "PAN_END", vx: 0, vy: 0 });
      send(a, { type: "CANCEL", gesture: "pan" });
      expect(outputs.phase.value).toBe("gesturing");
      expect(x()[0]).toBeLessThan(one);
      send(b, { type: "PAN_END", vx: 0, vy: 0 });
      expect(outputs.phase.value).toBe("settling");
    });
  });

  describe("limits", () => {
    it("runs with the first chart's bounds and overscroll, and the sender's momentum", () => {
      const { a, b, outputs, send, x } = pair({
        constraints: [BOUNDED_X, TIGHT],
        settings: [RUBBER_BAND, MOMENTUM],
      });
      expect(x()).toEqual([0, 1]);
      send(b, { type: "PAN_START" });
      send(b, pan(100));
      // The first chart's rubber band, on the first chart's bounds.
      expect(x()[0]).toBeLessThan(0);
      expect(x()[0]).toBeGreaterThan(-100 / 400);
      send(b, { type: "PAN_END", vx: 0, vy: 0 });
      for (let i = 0; i < 40; i++) send(a, frame);
      expect(x()[0]).toBeCloseTo(0, 9);
      // The second chart's momentum.
      send(b, { type: "PINCH_START", focalX: 250, focalY: 170 });
      send(b, {
        type: "PINCH_CHANGE",
        scale: 2,
        focalX: 250,
        focalY: 170,
        dims: BOTH,
      });
      send(b, { type: "PINCH_END" });
      send(b, { type: "PAN_START" });
      send(b, { type: "PAN_END", vx: -3000, vy: 0 });
      expect(outputs.phase.value).toBe("settling");
      const start = x()[0];
      send(a, frame);
      send(a, frame);
      expect(x()[0]).toBeGreaterThan(start);
    });

    it("applies the first chart's new bounds at rest, and ignores the second chart's", () => {
      const { a, b, send, x, drawn } = pair({
        constraints: [UNCONSTRAINED, UNCONSTRAINED],
      });
      send(a, pan(100));
      expect(x()[0]).toBeCloseTo(-0.25, 9);
      b.constraints = TIGHT;
      send(b);
      expect(x()[0]).toBeCloseTo(-0.25, 9);
      a.constraints = BOUNDED_X;
      send(a);
      expect(x()).toEqual([0, 1]);
      expect(drawn().x[0]).toBeCloseTo(0, 9);
    });

    it("hands the limits to the next chart when the first chart unmounts", () => {
      const { a, b, send, x } = pair({ constraints: [UNCONSTRAINED, TIGHT] });
      send(a, { type: "PINCH_START", focalX: 250, focalY: 170 });
      send(a, {
        type: "PINCH_CHANGE",
        scale: 4,
        focalX: 250,
        focalY: 170,
        dims: BOTH,
      });
      send(a, { type: "PINCH_END" });
      send(a, pan(400));
      expect(x()[0]).toBeLessThan(0.2);
      send(a, { type: "UNMOUNT" });
      expect(x()[0]).toBeCloseTo(0.2, 9);
      expect(b.group.value.ids).toEqual([b.id]);
    });

    it("glides on with the first chart's settings when the chart that flung it unmounts", () => {
      const lattice = (n: number) =>
        Array.from({ length: 20 * n + 1 }, (_, i) => -10 + i / n);
      const THIRDS = getViewportSettings({
        momentum: { deceleration: 0.99 },
        snap: { x: lattice(3) },
      }).settings;
      const EIGHTHS = getViewportSettings({
        momentum: true,
        snap: { x: lattice(8) },
      }).settings;
      const onLattice = (value: number, n: number) =>
        Math.abs(value * n - Math.round(value * n)) < 1e-6;
      const fling = (unmount: boolean) => {
        const { a, b, outputs, send, x } = pair({
          settings: [THIRDS, EIGHTHS],
        });
        send(b, { type: "PAN_START" });
        send(b, pan(-37));
        send(b, { type: "PAN_END", vx: -1234, vy: 0 });
        send(a, frame);
        expect(outputs.phase.value).toBe("settling");
        if (unmount) send(b, { type: "UNMOUNT" });
        for (let i = 0; i < 400; i++) send(a, frame);
        expect(outputs.phase.value).toBe("idle");
        return x()[0];
      };
      // The flinging chart's lattice holds the glide's end.
      const kept = fling(false);
      expect(onLattice(kept, 8)).toBe(true);
      expect(onLattice(kept, 3)).toBe(false);
      // Without it, the first chart's lattice holds it.
      const left = fling(true);
      expect(onLattice(left, 3)).toBe(true);
      expect(onLattice(left, 8)).toBe(false);
    });

    it("puts a chart that mounts again after the hand-over at the end", () => {
      const { a, b, send, x } = pair({ constraints: [UNCONSTRAINED, TIGHT] });
      send(a, { type: "UNMOUNT" });
      send(a, { type: "MOUNT" });
      expect(b.group.value.ids).toEqual([b.id, a.id]);
      // The limits stay the second chart's: its bounds stop the pan.
      send(a, { type: "PINCH_START", focalX: 250, focalY: 170 });
      send(a, {
        type: "PINCH_CHANGE",
        scale: 4,
        focalX: 250,
        focalY: 170,
        dims: BOTH,
      });
      send(a, { type: "PINCH_END" });
      send(a, pan(400));
      expect(x()[0]).toBeCloseTo(0.2, 9);
    });
  });

  it("keeps a glide's settings when another chart's finger lifts without a gesture", () => {
    const { a, b, send } = pair({
      settings: [
        getViewportSettings({ momentum: { deceleration: 0.99 } }).settings,
        getViewportSettings({ momentum: false }).settings,
      ],
    });
    // A finger rests on the second chart while the first chart is flicked.
    send(b, { type: "INTERRUPT" });
    send(a, { type: "INTERRUPT" });
    send(a, { type: "PAN_START" });
    send(a, { type: "PAN_END", vx: 3000, vy: 0 });
    send(a, { type: "CANCEL", gesture: "pan" });
    send(b, { type: "CANCEL", gesture: "pan" });
    expect(a.group.value.mover).toBe(a.id);
    send(a, frame);
    // One 16 ms frame at the first chart's 0.99 per ms: 3 · 0.99^16.
    const { settle } = a.group.value.model;
    expect(settle?.kind === "momentum" && settle.vx).toBeCloseTo(2.5543733, 6);
  });

  describe("a snap glide that stops without a last frame", () => {
    const SNAP_Y = getViewportSettings({
      momentum: true,
      snap: { y: [0, 0.25, 0.5, 0.75, 1] },
    }).settings;
    const NO_PLOT: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };
    // One 16 ms frame at 1.5 px/ms and 0.998 per ms moves the 300 px plot
    // 1.5 · (1 − 0.998^16) / −ln 0.998 = 23.62 px: 0.0787 of the window.
    const flick = (send: (event: ViewportEvent) => void) => {
      send({ type: "INTERRUPT" });
      send({ type: "PAN_START" });
      send({ type: "PAN_END", vx: 0, vy: -1500 });
      send({ type: "CANCEL", gesture: "pan" });
      send(frame);
    };

    it("rests on the snap points when the chart loses its layout", () => {
      const chart = mounted();
      chart.settings = SNAP_Y;
      flick((event) => runViewportStep(chart, event));
      expect(chart.model.window.y[0]).toBeCloseTo(0.0787, 4);

      chart.layout = { ...NO_PLOT };
      runViewportStep(chart);
      expect(chart.model.phase).toBe("idle");
      expect(chart.model.window.y[0]).toBe(0);
      expect(chart.model.window.y[1]).toBeCloseTo(1, 12);

      // The plot comes back: the matrix shows the window at rest.
      chart.layout = PLOT;
      runViewportStep(chart);
      expectMatrix(chart.outputs.matrix.value, identity4);
    });

    it("rests on the snap points when the gliding chart unmounts and the other has no layout", () => {
      const { a, b, send } = pair({
        settings: [SNAP_Y, undefined],
        layouts: [PLOT, NO_PLOT],
      });
      flick((event) => send(a, event));
      expect(a.group.value.model.window.y[0]).toBeCloseTo(0.0787, 4);

      send(a, { type: "UNMOUNT" });
      expect(b.group.value.model.phase).toBe("idle");
      expect(b.group.value.model.window.y[0]).toBe(0);
      expect(b.group.value.model.window.y[1]).toBeCloseTo(1, 12);
    });
  });

  describe("a chart whose effect runs again (Strict Mode)", () => {
    const past = setTranslate(setScale(identity4, 4, 1), -100, 0);

    it("keeps its place, so the limits and the matrix stay", () => {
      const { a, b, outputs } = pair({ constraints: [UNCONSTRAINED, TIGHT] });
      outputs.matrix.value = past;
      runViewportStep(a);
      runViewportStep(b);
      const matrix = outputs.matrix.value;
      const window = outputs.window.value;
      expect(window.x[0]).toBeLessThan(0.2);
      // Cleanup and setup run back to back, with no frame between them.
      runViewportStep(a, { type: "UNMOUNT" });
      runViewportStep(a, { type: "MOUNT" });
      runViewportHandOver(a);
      runViewportStep(b);
      expect(outputs.matrix.value).toBe(matrix);
      expect(outputs.window.value).toBe(window);
      expect(a.group.value.ids).toEqual([a.id, b.id]);
    });

    it("keeps the matrix when every chart's effect runs again", () => {
      const { a, b, outputs } = pair({ constraints: [UNCONSTRAINED, TIGHT] });
      outputs.matrix.value = past;
      runViewportStep(a);
      runViewportStep(b);
      const window = outputs.window.value;
      runViewportStep(a, { type: "UNMOUNT" });
      runViewportStep(b, { type: "UNMOUNT" });
      runViewportStep(a, { type: "MOUNT" });
      runViewportStep(b, { type: "MOUNT" });
      runViewportHandOver(a);
      expectMatrix(outputs.matrix.value, past);
      expect(outputs.window.value.x[0]).toBeCloseTo(window.x[0], 12);
      expect(a.group.value.ids).toEqual([a.id, b.id]);
    });

    it("ignores the gestures of a chart that left until it mounts again", () => {
      const { a, outputs } = pair();
      runViewportStep(a, { type: "UNMOUNT" });
      expect(runViewportStep(a, { type: "PAN_START" })).toBeNull();
      expect(outputs.phase.value).toBe("idle");
      runViewportStep(a, { type: "MOUNT" });
      runViewportStep(a, { type: "PAN_START" });
      expect(outputs.phase.value).toBe("gesturing");
    });
  });

  describe("a chart that unmounts while another stays", () => {
    it("leaves the settle running", () => {
      const { a, b, outputs, send, x } = pair();
      send(a, {
        type: "SET_WINDOW",
        window: { x: [0.25, 0.75], y: [0, 1] },
        duration: 100,
      });
      send(a, frame);
      send(a, { type: "UNMOUNT" });
      expect(outputs.phase.value).toBe("settling");
      for (let i = 0; i < 20; i++) send(b, frame);
      expect(outputs.phase.value).toBe("idle");
      expect(x()).toEqual([0.25, 0.75]);
    });

    it("ends its own gesture and leaves the other chart's", () => {
      const { a, b, outputs, send } = pair();
      send(a, { type: "PAN_START" });
      send(b, { type: "PINCH_START", focalX: 250, focalY: 170 });
      send(a, { type: "UNMOUNT" });
      expect(outputs.panActive.value).toBe(false);
      expect(outputs.zoomActive.value).toBe(true);
      expect(outputs.phase.value).toBe("gesturing");
      send(b, { type: "UNMOUNT" });
      expect(outputs.zoomActive.value).toBe(false);
      expect(outputs.phase.value).toBe("idle");
    });

    it("ends the settle when it was the last chart", () => {
      const { a, b, outputs, send } = pair();
      send(a, { type: "RESET", duration: 100 });
      send(a, { type: "UNMOUNT" });
      send(b, { type: "UNMOUNT" });
      expect(outputs.phase.value).toBe("idle");
    });
  });

  describe("plots of different sizes", () => {
    // The first chart is on PLOT (400 × 300 at 50, 20). Every expected
    // number below is worked out by hand from these two plots.
    const B: ViewportLayout = { left: 90, top: 30, width: 500, height: 260 };
    const NONE: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };
    const HALF: ViewportEvent = {
      type: "SET_WINDOW",
      window: { x: [0.25, 0.75], y: [0, 1] },
    };

    it("shows one window, each chart through a matrix for its own plot", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [PLOT, WIDE] });
      send(b, { type: "PAN_START" });
      send(b, pan(-40));
      // 40 px of the second chart's 500.
      expect(x()[0]).toBeCloseTo(40 / 500, 9);
      expect(a.model.window).toBe(outputs.window.value);
      // The state's matrix is the first chart's: tx = −0.08 · 400.
      expect(outputs.matrix.value[3]).toBeCloseTo(-32, 9);
      expect(a.matrix).toBe(outputs.matrix.value);
      // The second chart draws the same window on its plot: −0.08 · 500.
      expect(b.matrix[0]).toBeCloseTo(1, 12);
      expect(b.matrix[3]).toBeCloseTo(-40, 9);
    });

    it("keeps the view and the matrix when only the second chart resizes", () => {
      const { a, b, outputs, send } = pair({ layouts: [PLOT, WIDE] });
      send(a, pan(-40));
      const matrix = outputs.matrix.value;
      const window = outputs.window.value;
      b.layout = { ...WIDE, width: 300 };
      send(b);
      expect(outputs.matrix.value).toBe(matrix);
      expect(outputs.window.value).toBe(window);
      // The second chart draws x0 = 0.1 on its new width: −0.1 · 300.
      expect(b.matrix[3]).toBeCloseTo(-30, 9);
      // The first chart's resize keeps the window and rewrites the matrix.
      a.layout = { ...PLOT, width: 200 };
      send(a);
      expect(outputs.window.value).toBe(window);
      expect(a.plot.value).toEqual({ ...PLOT, width: 200 });
      expect(b.matrix[3]).toBeCloseTo(-30, 9);
      expectMatrix(outputs.matrix.value, matrixFromWindow(window, a.layout));
    });

    it("a pan on the second chart moves the window by the finger's delta on that chart's plot", () => {
      const { b, outputs, send, x } = pair({ layouts: [PLOT, B] });
      send(b, HALF);
      send(b, { type: "PAN_START" });
      send(b, { type: "PAN_CHANGE", dx: 50, dy: 26, dims: BOTH });
      // 50 px of 500, at a span of 0.5.
      expect(x()[0]).toBeCloseTo(0.25 - (50 * 0.5) / 500, 9);
      expect(x()[1]).toBeCloseTo(0.75 - (50 * 0.5) / 500, 9);
      // 26 px of 260, at a span of 1.
      expect(outputs.window.value.y[0]).toBeCloseTo(-0.1, 9);
      expect(outputs.window.value.y[1]).toBeCloseTo(0.9, 9);
    });

    it("a pinch on the second chart keeps the content under its fingers", () => {
      const { b, outputs, send, x } = pair({ layouts: [PLOT, B] });
      send(b, HALF);
      // A quarter of the way across the second chart's plot, and three
      // quarters of the way down it.
      const focalX = 90 + 0.25 * 500;
      const focalY = 30 + 0.75 * 260;
      const under = 0.25 + 0.25 * 0.5;
      send(b, { type: "PINCH_START", focalX, focalY });
      send(b, { type: "PINCH_CHANGE", scale: 2, focalX, focalY, dims: BOTH });
      expect(x()[1] - x()[0]).toBeCloseTo(0.25, 9);
      expect(x()[0] + 0.25 * (x()[1] - x()[0])).toBeCloseTo(under, 9);
      expect(x()[0]).toBeCloseTo(0.3125, 9);
      // y was [0, 1]: half the span, with 0.75 still under the fingers.
      expect(outputs.window.value.y[0]).toBeCloseTo(0.375, 9);
      expect(outputs.window.value.y[1]).toBeCloseTo(0.875, 9);
    });

    it("a pinch on the second chart goes in relative to its own last scale after the first chart's pinch", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [PLOT, B] });
      const pinch = (scale: number, focalX: number, focalY: number) =>
        ({ type: "PINCH_CHANGE", scale, focalX, focalY, dims: BOTH }) as const;
      // The second chart doubles the zoom about its plot's top left.
      send(b, { type: "PINCH_START", focalX: 90, focalY: 30 });
      send(b, pinch(2, 90, 30));
      expect(x()[0]).toBeCloseTo(0, 9);
      expect(x()[1]).toBeCloseTo(0.5, 9);
      // The first chart zooms 1.5 times about its plot's centre: the middle
      // of [0, 0.5] stays, at a span of 1/3.
      send(a, { type: "PINCH_START", focalX: 250, focalY: 170 });
      send(a, pinch(1.5, 250, 170));
      expect(x()[0]).toBeCloseTo(1 / 12, 9);
      expect(x()[1]).toBeCloseTo(5 / 12, 9);
      // The second chart's fingers go from 2 to 3: 1.5 times more, about
      // its plot's top left. The start stays, at a span of 2/9.
      send(b, pinch(3, 90, 30));
      expect(x()[0]).toBeCloseTo(1 / 12, 9);
      expect(x()[1]).toBeCloseTo(1 / 12 + 2 / 9, 9);
      expect(outputs.window.value.y[0]).toBeCloseTo(1 / 12, 9);
      expect(outputs.window.value.y[1]).toBeCloseTo(1 / 12 + 2 / 9, 9);
    });

    it("a release on the second chart glides at its own speed", () => {
      const { a, b, send } = pair({
        layouts: [PLOT, B],
        settings: [undefined, MOMENTUM],
      });
      send(b, { type: "PAN_START" });
      send(b, { type: "PAN_END", vx: 1500, vy: -520 });
      const { settle } = a.group.value.model;
      // 1.5 px/ms on a plot 500 wide is 1.2 px/ms on the model's 400;
      // −0.52 px/ms on 260 high is −0.6 on 300.
      expect(settle?.kind).toBe("momentum");
      if (settle?.kind !== "momentum") return;
      expect(settle.vx).toBeCloseTo(1.2, 9);
      expect(settle.vy).toBeCloseTo(-0.6, 9);
    });

    it("a pan, a pinch and a release on the second chart are in that chart's pixels, on any two plots", () => {
      const plotArb = fc.record({
        left: fc.integer({ min: 0, max: 200 }),
        top: fc.integer({ min: 0, max: 100 }),
        width: fc.integer({ min: 200, max: 800 }),
        height: fc.integer({ min: 200, max: 800 }),
      });
      const spanArb = fc
        .record({
          start: fc.double({ min: -0.5, max: 1.5, noNaN: true }),
          size: fc.double({ min: 0.1, max: 1.5, noNaN: true }),
        })
        .map(({ start, size }): [number, number] => [start, start + size]);
      const speedArb = fc
        .record({
          speed: fc.integer({ min: 300, max: 3000 }),
          back: fc.boolean(),
        })
        .map(({ speed, back }) => (back ? -speed : speed));
      fc.assert(
        fc.property(
          fc.record({
            r: plotArb,
            s: plotArb,
            window: fc.record({ x: spanArb, y: spanArb }),
            dx: fc.integer({ min: -300, max: 300 }),
            dy: fc.integer({ min: -300, max: 300 }),
            scale: fc.double({ min: 0.5, max: 3, noNaN: true }),
            p: fc.double({ min: 0, max: 1, noNaN: true }),
            q: fc.double({ min: 0, max: 1, noNaN: true }),
            vx: speedArb,
            vy: speedArb,
          }),
          ({ r, s, window, dx, dy, scale, p, q, vx, vy }) => {
            const { a, b, outputs, send } = pair({
              layouts: [r, s],
              settings: [undefined, MOMENTUM],
            });
            const shown = () => outputs.window.value;
            const near = (actual: number, expected: number) =>
              expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-9);
            send(b, { type: "SET_WINDOW", window });
            const spanX = window.x[1] - window.x[0];
            const spanY = window.y[1] - window.y[0];

            // A pan: the finger's delta as a fraction of the sender's plot.
            send(b, { type: "PAN_START" });
            send(b, { type: "PAN_CHANGE", dx, dy, dims: BOTH });
            const x0 = window.x[0] - (dx * spanX) / s.width;
            const y0 = window.y[0] - (dy * spanY) / s.height;
            near(shown().x[0], x0);
            near(shown().x[1], x0 + spanX);
            near(shown().y[0], y0);
            near(shown().y[1], y0 + spanY);

            // A release: the same speed as a fraction of each plot.
            send(b, { type: "PAN_END", vx, vy });
            const { settle } = a.group.value.model;
            if (settle?.kind !== "momentum") {
              throw new Error(`no glide: ${JSON.stringify(settle)}`);
            }
            near(settle.vx / r.width, vx / 1000 / s.width);
            near(settle.vy / r.height, vy / 1000 / s.height);

            // A pinch: the fraction of the sender's plot under the fingers
            // shows the same content before and after.
            const focalX = s.left + p * s.width;
            const focalY = s.top + q * s.height;
            send(b, { type: "PINCH_START", focalX, focalY });
            send(b, {
              type: "PINCH_CHANGE",
              scale,
              focalX,
              focalY,
              dims: BOTH,
            });
            const after = shown();
            near(after.x[1] - after.x[0], spanX / scale);
            near(after.y[1] - after.y[0], spanY / scale);
            near(after.x[0] + (p * spanX) / scale, x0 + p * spanX);
            near(after.y[0] + (q * spanY) / scale, y0 + q * spanY);
          },
        ),
        { seed: 20261121, numRuns: 100 },
      );
    });

    it("moves nothing for a pan or a pinch on a chart without a plot, and its release does not glide", () => {
      const { a, b, send, x } = pair({
        layouts: [PLOT, NONE],
        settings: [undefined, MOMENTUM],
      });
      send(b, { type: "PAN_START" });
      send(b, pan(50));
      expect(x()).toEqual([0, 1]);
      send(b, { type: "PAN_END", vx: 1500, vy: 0 });
      expect(a.group.value.model.settle).toBeNull();
      send(b, { type: "PINCH_START", focalX: 100, focalY: 100 });
      send(b, {
        type: "PINCH_CHANGE",
        scale: 2,
        focalX: 100,
        focalY: 100,
        dims: BOTH,
      });
      expect(x()).toEqual([0, 1]);
    });

    it("keeps the window when the first chart gets its plot after the second", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [NONE, B] });
      send(b, pan(-50));
      expect(x()[0]).toBeCloseTo(50 / 500, 9);
      expect(outputs.matrix.value[3]).toBeCloseTo(-50, 9);
      a.layout = PLOT;
      send(a);
      expect(x()[0]).toBeCloseTo(0.1, 12);
      expect(x()[1]).toBeCloseTo(1.1, 12);
      // Written again for the first chart's plot: −0.1 · 400.
      expect(outputs.matrix.value[3]).toBeCloseTo(-40, 9);
      expect(b.matrix[3]).toBeCloseTo(-50, 9);
    });

    it("keeps the window when the first chart leaves a chart with another plot", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [PLOT, B] });
      send(a, pan(-40));
      const window = outputs.window.value;
      expect(outputs.matrix.value[3]).toBeCloseTo(-40, 9);
      send(a, { type: "UNMOUNT" });
      expect(outputs.window.value).toBe(window);
      // Written again for the plot of the chart left: −0.1 · 500.
      expect(outputs.matrix.value[3]).toBeCloseTo(-50, 9);
      expect(b.matrix).toBe(outputs.matrix.value);
      // The chart left pans on from there, on its own plot.
      send(b, pan(-50));
      expect(x()[0]).toBeCloseTo(0.2, 9);
    });

    it("keeps the window when the chart left gets its plot after the first chart left", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [PLOT, NONE] });
      send(a, pan(-40));
      send(a, { type: "UNMOUNT" });
      b.layout = B;
      send(b);
      expect(x()[0]).toBeCloseTo(0.1, 12);
      expect(outputs.matrix.value[3]).toBeCloseTo(-50, 9);
    });

    it("keeps a glide's speed in fractions at a hand-over", () => {
      const { a, b, send } = pair({
        layouts: [PLOT, B],
        settings: [MOMENTUM, MOMENTUM],
      });
      send(a, { type: "PAN_START" });
      send(a, { type: "PAN_END", vx: 1500, vy: -600 });
      send(a, { type: "UNMOUNT" });
      const { settle, layout } = b.group.value.model;
      expect(layout).toEqual(B);
      expect(settle?.kind).toBe("momentum");
      if (settle?.kind !== "momentum") return;
      // 1.5 px/ms of 400 wide is 1.875 of 500; −0.6 of 300 high is −0.52
      // of 260.
      expect(settle.vx).toBeCloseTo(1.875, 9);
      expect(settle.vy).toBeCloseTo(-0.52, 9);
    });

    it("keeps a glide's velocity when the reference chart itself resizes", () => {
      const { a, send } = pair({
        layouts: [PLOT, B],
        settings: [MOMENTUM, MOMENTUM],
      });
      send(a, { type: "PAN_START" });
      send(a, { type: "PAN_END", vx: 1500, vy: 0 });
      a.layout = { ...PLOT, width: 200 };
      send(a);
      const { settle } = a.group.value.model;
      expect(settle?.kind === "momentum" && settle.vx).toBeCloseTo(1.5, 9);
    });

    it("keeps an animated move's target window when the first chart leaves", () => {
      const { a, b, outputs, send, x } = pair({ layouts: [PLOT, WIDE] });
      send(b, {
        type: "SET_WINDOW",
        window: { x: [0.5, 1] },
        duration: 300,
      });
      send(b, frame);
      send(a, { type: "UNMOUNT" });
      for (let i = 0; i < 40 && outputs.phase.value !== "idle"; i++) {
        send(b, frame);
      }
      expect(outputs.phase.value).toBe("idle");
      expect(x()[0]).toBeCloseTo(0.5, 9);
      expect(x()[1]).toBeCloseTo(1, 9);
      // On the wider plot: kx = 2, tx = 20 · (1 − 2) − 2 · 0.5 · 500.
      expect(outputs.matrix.value[0]).toBeCloseTo(2, 9);
      expect(outputs.matrix.value[3]).toBeCloseTo(-520, 9);
    });

    it("holds a bound at the same fraction when the first chart leaves", () => {
      const { a, b, outputs, send, x } = pair({
        layouts: [PLOT, WIDE],
        constraints: [BOUNDED_X, BOUNDED_X],
      });
      send(a, { type: "PINCH_START", focalX: 450, focalY: 150 });
      send(a, {
        type: "PINCH_CHANGE",
        scale: 2,
        focalX: 450,
        focalY: 150,
        dims: BOTH,
      });
      send(a, { type: "PINCH_END" });
      expect(x()[0]).toBeCloseTo(0.5, 9);
      expect(x()[1]).toBeCloseTo(1, 9);
      send(a, { type: "UNMOUNT" });
      // The window is fractions of each plot, so the chart left rests on
      // the same bound.
      expect(x()[0]).toBeCloseTo(0.5, 9);
      expect(x()[1]).toBeCloseTo(1, 9);
      // On the wider plot: kx = 2, tx = 20 · (1 − 2) − 2 · 0.5 · 500.
      expect(outputs.matrix.value[0]).toBeCloseTo(2, 9);
      expect(outputs.matrix.value[3]).toBeCloseTo(-520, 9);
      expect(b.matrix).toBe(outputs.matrix.value);
    });

    describe("when every chart left and a chart joins", () => {
      // kx = 10, tx = 50 · (1 − 10) − 10 · 0.4 · 400: x [0.4, 0.5] on PLOT.
      const zoomed = (layout: ViewportLayout) => {
        const outputs = createRecordedOutputs();
        const first = createSteppedChart(layout, { outputs });
        runViewportStep(first);
        runViewportStep(first, {
          type: "SET_WINDOW",
          window: { x: [0.4, 0.5], y: [0, 1] },
        });
        runViewportStep(first, { type: "SETTLE_END" });
        expect(outputs.matrix.value[3]).toBeCloseTo(
          layout.left * -9 - 4 * layout.width,
          9,
        );
        runViewportStep(first, { type: "UNMOUNT" });
        return outputs;
      };

      it("keeps the window for a chart with another plot", () => {
        const outputs = zoomed(PLOT);
        const next = createSteppedChart(B, { outputs });
        runViewportStep(next);
        expect(outputs.window.value.x[0]).toBeCloseTo(0.4, 12);
        expect(outputs.window.value.x[1]).toBeCloseTo(0.5, 12);
        // Written for the joiner's plot: 90 · (1 − 10) − 10 · 0.4 · 500.
        expect(outputs.matrix.value[0]).toBeCloseTo(10, 9);
        expect(outputs.matrix.value[3]).toBeCloseTo(-2810, 9);
        expect(next.matrix).toBe(outputs.matrix.value);
        expect(outputs.phase.value).toBe("idle");
      });

      it("reads the matrix as a first read for a chart with the same plot", () => {
        const outputs = zoomed(PLOT);
        const matrix = outputs.matrix.value;
        const next = createSteppedChart(PLOT, { outputs });
        expect(runViewportStep(next)).toBeNull();
        expect(outputs.matrix.value).toBe(matrix);
        expect(next.applied).toBe(matrix);
        expect(outputs.window.value.x[0]).toBeCloseTo(0.4, 12);
        expect(outputs.phase.value).toBe("idle");
      });

      it("keeps the window when a chart came and left without a plot in between", () => {
        const outputs = zoomed(PLOT);
        const passing = createSteppedChart(NONE, { outputs });
        runViewportStep(passing);
        runViewportStep(passing, { type: "UNMOUNT" });
        const next = createSteppedChart(B, { outputs });
        runViewportStep(next);
        expect(outputs.window.value.x[0]).toBeCloseTo(0.4, 12);
        expect(outputs.window.value.x[1]).toBeCloseTo(0.5, 12);
        expect(outputs.matrix.value[3]).toBeCloseTo(-2810, 9);
      });

      it("reads a matrix written while no chart was mounted on the joiner's plot", () => {
        const outputs = zoomed(PLOT);
        const written = setTranslate(setScale(identity4, 2, 1), -100, 0);
        outputs.matrix.value = written;
        const next = createSteppedChart(B, { outputs });
        expect(runViewportStep(next)).toBeNull();
        expect(outputs.matrix.value).toBe(written);
        // On the joiner's plot: ((90 + 100) / 2 − 90) / 500.
        expect(outputs.window.value.x[0]).toBeCloseTo(0.01, 12);
        expect(outputs.window.value.x[1]).toBeCloseTo(0.51, 12);
      });
    });

    it("writes the reference plot on every step", () => {
      const { a, b, send } = pair({ layouts: [PLOT, B] });
      expect(a.plot.value).toEqual(PLOT);
      expect(b.plot).toBe(a.plot);
      send(a, HALF);
      runViewportStep(a, { type: "UNMOUNT" });
      // The chart is still in its place until the next frame's hand-over.
      expect(b.plot.value).toEqual(PLOT);
      runViewportHandOver(a);
      expect(b.plot.value).toEqual(B);
      send(b, { type: "UNMOUNT" });
      expect(b.plot.value).toBeNull();
    });
  });
});
