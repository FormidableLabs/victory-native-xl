import { describe, expect, it } from "vitest";
import {
  applyViewportOutputs,
  applyViewportState,
  createViewportModel,
  reduceChartViewport,
  snappedWindow,
  type ViewportEvent,
  type ViewportModel,
} from "./reduceChartViewport";
import {
  constrain,
  IDENTITY_WINDOW,
  matrixFromWindow,
  type ViewportConstraints,
  type ViewportLayout,
  type ViewportWindow,
} from "./viewportMath";
import {
  createRecordedOutputs,
  createViewportOutputs,
} from "../../../test/viewport/viewportHarness";

const PLOT: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
const BOTH = { x: true, y: true };
const BOUNDED_X: ViewportConstraints = {
  x: { bounds: [0, 1], minSpan: 0, maxSpan: Infinity },
  y: { bounds: null, minSpan: 0, maxSpan: Infinity },
};

const reduce = (model: ViewportModel, ...events: ViewportEvent[]) =>
  events.reduce(reduceChartViewport, model);

const start = () => createViewportModel(PLOT);

describe("reduceChartViewport", () => {
  it("starts idle with the identity window", () => {
    const model = start();
    expect(model.phase).toBe("idle");
    expect(model.active).toEqual({ pan: false, pinch: false });
    expect(model.window).toEqual(IDENTITY_WINDOW);
    expect(model.pinchScale).toBe(1);
  });

  it("LAYOUT replaces the layout and keeps the window", () => {
    const model = reduce(
      start(),
      { type: "SET_WINDOW", window: { x: [0.25, 0.75], y: [0, 1] } },
      { type: "LAYOUT", left: 10, top: 0, width: 200, height: 100 },
    );
    expect(model.layout).toEqual({ left: 10, top: 0, width: 200, height: 100 });
    expect(model.window).toEqual({ x: [0.25, 0.75], y: [0, 1] });
  });

  it("CONSTRAINTS replaces the constraints and re-constrains the window", () => {
    const model = reduce(
      start(),
      { type: "SET_WINDOW", window: { x: [-0.5, 0.5], y: [0, 1] } },
      { type: "CONSTRAINTS", ...BOUNDED_X },
    );
    expect(model.constraints).toEqual(BOUNDED_X);
    expect(model.window).toEqual({ x: [0, 1], y: [0, 1] });
  });

  it("PAN_START and PAN_END drive the pan flag and the phase", () => {
    const panning = reduce(start(), { type: "PAN_START" });
    expect(panning.active.pan).toBe(true);
    expect(panning.phase).toBe("gesturing");
    const ended = reduce(panning, { type: "PAN_END", vx: 300, vy: 0 });
    expect(ended.active.pan).toBe(false);
    expect(ended.phase).toBe("idle");
  });

  it("PAN_CHANGE steps the window, even before PAN_START", () => {
    const model = reduce(start(), {
      type: "PAN_CHANGE",
      dx: 100,
      dy: -30,
      dims: BOTH,
    });
    expect(model.window).toEqual({ x: [-0.25, 0.75], y: [0.1, 1.1] });
    expect(model.phase).toBe("idle");
  });

  it("PINCH_START raises the pinch flag and restarts the cumulative scale", () => {
    const model = reduce(
      start(),
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 250, focalY: 170, dims: BOTH },
      { type: "PINCH_END" },
      { type: "PINCH_START", focalX: 250, focalY: 170 },
    );
    expect(model.active.pinch).toBe(true);
    expect(model.phase).toBe("gesturing");
    expect(model.pinchScale).toBe(1);
  });

  it("PINCH_CHANGE zooms by the change in cumulative scale about the focal", () => {
    const model = reduce(
      start(),
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 250, focalY: 170, dims: BOTH },
      { type: "PINCH_CHANGE", scale: 4, focalX: 250, focalY: 170, dims: BOTH },
    );
    expect(model.window).toEqual({ x: [0.375, 0.625], y: [0.375, 0.625] });
    expect(model.pinchScale).toBe(4);
  });

  it("PINCH_CHANGE with an unchanged scale does not pan", () => {
    const zoomed = reduce(
      start(),
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 250, focalY: 170, dims: BOTH },
    );
    const moved = reduce(zoomed, {
      type: "PINCH_CHANGE",
      scale: 2,
      focalX: 400,
      focalY: 50,
      dims: BOTH,
    });
    expect(moved.window).toBe(zoomed.window);
  });

  it.each([0, -1, Number.NaN, Infinity])(
    "PINCH_CHANGE ignores a scale of %s",
    (scale) => {
      const model = reduce(start(), {
        type: "PINCH_START",
        focalX: 250,
        focalY: 170,
      });
      expect(
        reduce(model, {
          type: "PINCH_CHANGE",
          scale,
          focalX: 250,
          focalY: 170,
          dims: BOTH,
        }),
      ).toBe(model);
    },
  );

  it("PINCH_END lowers the pinch flag; the phase waits for the pan", () => {
    const model = reduce(
      start(),
      { type: "PAN_START" },
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_END" },
    );
    expect(model.active).toEqual({ pan: true, pinch: false });
    expect(model.phase).toBe("gesturing");
  });

  it.each(["pan", "pinch"] as const)(
    "CANCEL %s lowers that flag and keeps the window",
    (gesture) => {
      const active = reduce(
        start(),
        { type: "PAN_START" },
        { type: "PINCH_START", focalX: 250, focalY: 170 },
        {
          type: "PINCH_CHANGE",
          scale: 2,
          focalX: 250,
          focalY: 170,
          dims: BOTH,
        },
      );
      const cancelled = reduce(active, { type: "CANCEL", gesture });
      expect(cancelled.window).toBe(active.window);
      expect(cancelled.active).toEqual({
        pan: gesture !== "pan",
        pinch: gesture !== "pinch",
      });
      expect(cancelled.phase).toBe("gesturing");
    },
  );

  it("CANCEL of a gesture that never started changes nothing visible", () => {
    const model = reduce(start(), { type: "CANCEL", gesture: "pan" });
    expect(model.phase).toBe("idle");
    expect(model.window).toEqual(IDENTITY_WINDOW);
  });

  it("SET_WINDOW sets a constrained window and keeps the phase", () => {
    const model = reduce(
      start(),
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "PAN_START" },
      { type: "SET_WINDOW", window: { x: [0.8, 1.3], y: [0.1, 0.4] } },
    );
    expect(model.window).toEqual({ x: [0.5, 1], y: [0.1, 0.4] });
    expect(model.phase).toBe("gesturing");
  });

  it.each([
    { x: [0.5, 0.5], y: [0, 1] },
    { x: [1, 0], y: [0, 1] },
    { x: [0, Number.NaN], y: [0, 1] },
    { x: [0, 1], y: [-Infinity, 1] },
  ] as const)("SET_WINDOW ignores an invalid window %j", (window) => {
    const model = start();
    expect(
      reduce(model, {
        type: "SET_WINDOW",
        window: { x: [...window.x], y: [...window.y] },
      }),
    ).toBe(model);
  });

  it("SET_MATRIX converts the matrix into a constrained window", () => {
    const model = reduce(
      start(),
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "SET_MATRIX", kx: 2, ky: 2, tx: 100, ty: -170 },
    );
    expect(model.window.x).toEqual([0, 0.5]);
    expect(model.window.y).toEqual([0.25, 0.75]);
    // Adopted at rest, it settles for a quiet frame.
    expect(model.phase).toBe("settling");
    expect(model.settle).toEqual({ kind: "adopt", moved: false });
  });

  it("SET_MATRIX reads a zero or non-finite scale as 1", () => {
    const model = reduce(start(), {
      type: "SET_MATRIX",
      kx: 0,
      ky: Number.NaN,
      tx: 0,
      ty: 0,
    });
    expect(model.window).toEqual(IDENTITY_WINDOW);
  });

  it("RESET returns to the identity window, constrained", () => {
    const model = reduce(
      start(),
      { type: "SET_WINDOW", window: { x: [0.25, 0.75], y: [0.25, 0.75] } },
      {
        type: "CONSTRAINTS",
        x: { bounds: null, minSpan: 0, maxSpan: 0.5 },
        y: { bounds: null, minSpan: 0, maxSpan: Infinity },
      },
      { type: "RESET" },
    );
    expect(model.window).toEqual({ x: [0.25, 0.75], y: [0, 1] });
  });

  it("ignores pixel steps and matrix reads until the layout is measured", () => {
    const model = createViewportModel();
    expect(
      reduce(
        model,
        { type: "PAN_CHANGE", dx: 100, dy: 0, dims: BOTH },
        { type: "SET_MATRIX", kx: 2, ky: 2, tx: 0, ty: 0 },
      ).window,
    ).toBe(model.window);
    const pinched = reduce(model, {
      type: "PINCH_CHANGE",
      scale: 2,
      focalX: 0,
      focalY: 0,
      dims: BOTH,
    });
    expect(pinched.window).toBe(model.window);
    expect(pinched.pinchScale).toBe(2);
  });

  it("returns a new model and leaves its input alone", () => {
    const model = Object.freeze(start());
    const next = reduce(model, { type: "PAN_START" });
    expect(next).not.toBe(model);
    expect(model.active.pan).toBe(false);
  });
});

describe("reduceChartViewport settling", () => {
  const write = { type: "SET_MATRIX", kx: 1, ky: 1, tx: 40, ty: 0 } as const;
  const settling = () => reduce(start(), write);

  it("settles an adopted write at rest until a frame passes without one", () => {
    expect(settling().settle).toEqual({ kind: "adopt", moved: false });
    const again = reduce(settling(), { ...write, tx: 80 });
    expect(again.settle).toEqual({ kind: "adopt", moved: true });
    const frame = reduce(again, { type: "SETTLE_FRAME", dt: 16 });
    expect(frame.phase).toBe("settling");
    const quiet = reduce(frame, { type: "SETTLE_FRAME", dt: 16 });
    expect(quiet.phase).toBe("idle");
    expect(quiet.settle).toBeNull();
    expect(quiet.window).toBe(again.window);
  });

  it("adopts without settling when another chart leads, or during a gesture", () => {
    expect(reduce(start(), { ...write, lead: false }).phase).toBe("idle");
    const panning = reduce(start(), { type: "PAN_START" }, write);
    expect(panning.phase).toBe("gesturing");
    expect(panning.settle).toBeNull();
  });

  it("stops where it is on INTERRUPT, SETTLE_END, or a gesture's start", () => {
    for (const event of [
      { type: "INTERRUPT" },
      { type: "SETTLE_END" },
      { type: "PAN_START" },
      { type: "PINCH_START", focalX: 100, focalY: 100 },
    ] satisfies ViewportEvent[]) {
      const model = reduce(settling(), event);
      expect(model.settle, event.type).toBeNull();
      expect(model.window, event.type).toEqual(settling().window);
      expect(model.phase, event.type).toBe(
        event.type.endsWith("START") ? "gesturing" : "idle",
      );
    }
  });

  it("keeps a settle through the stray ends onFinalize sends", () => {
    for (const event of [
      { type: "CANCEL", gesture: "pan" },
      { type: "CANCEL", gesture: "pinch" },
      { type: "PAN_END", vx: 0, vy: 0 },
      { type: "PINCH_END" },
    ] satisfies ViewportEvent[]) {
      const model = settling();
      expect(reduce(model, event), event.type).toBe(model);
    }
  });

  it("ignores settle events when not settling", () => {
    const idle = start();
    for (const event of [
      { type: "SETTLE_FRAME", dt: 16 },
      { type: "SETTLE_END" },
      { type: "INTERRUPT" },
      { type: "UNMOUNT" },
    ] satisfies ViewportEvent[]) {
      expect(reduce(idle, event), event.type).toBe(idle);
    }
  });

  it("ends the gestures and the settle on UNMOUNT", () => {
    const pinching = reduce(
      start(),
      { type: "PAN_START" },
      { type: "PINCH_START", focalX: 100, focalY: 100 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 100, focalY: 100, dims: BOTH },
    );
    for (const model of [pinching, settling()]) {
      const unmounted = reduce(model, { type: "UNMOUNT" });
      expect(unmounted.phase).toBe("idle");
      expect(unmounted.active).toEqual({ pan: false, pinch: false });
      expect(unmounted.settle).toBeNull();
      expect(unmounted.pinchScale).toBe(1);
      expect(unmounted.window).toBe(model.window);
    }
  });
});

describe("reduceChartViewport momentum", () => {
  const settings = (pan = BOTH) =>
    ({
      type: "SETTINGS",
      momentum: { enabled: true, deceleration: 0.998 },
      snap: { x: null, y: null },
      overscroll: "clamp",
      pan,
    }) as const;
  const flick = (vx: number, vy: number): ViewportEvent[] => [
    { type: "PAN_START" },
    { type: "PAN_CHANGE", dx: 10, dy: 10, dims: BOTH },
    { type: "PAN_END", vx, vy },
  ];

  it("glides only on the axes the pan moves", () => {
    const released = reduce(
      start(),
      settings({ x: true, y: false }),
      ...flick(0, 3000),
    );
    // Only y was fast, and the pan does not move y: no glide.
    expect(released.phase).toBe("idle");
    const gliding = reduce(
      start(),
      settings({ x: true, y: false }),
      ...flick(1000, 3000),
    );
    expect(gliding.settle).toEqual({ kind: "momentum", vx: 1, vy: 0 });
    const frame = reduce(gliding, { type: "SETTLE_FRAME", dt: 16 });
    expect(frame.window.y).toEqual(gliding.window.y);
    expect(frame.window.x[0]).toBeLessThan(gliding.window.x[0]);
  });

  it("starts no glide while a pinch is still down", () => {
    const pinching = reduce(
      start(),
      settings(),
      { type: "PINCH_START", focalX: 200, focalY: 150 },
      ...flick(1000, 0),
    );
    expect(pinching.phase).toBe("gesturing");
    expect(pinching.settle).toBeNull();
  });

  it("starts none with momentum off, the default", () => {
    const released = reduce(start(), ...flick(1000, 0));
    expect(released.phase).toBe("idle");
  });

  it("ends a glide where it is when the plot loses its size", () => {
    const gliding = reduce(start(), settings(), ...flick(1000, 0));
    const lost = reduce(
      gliding,
      { type: "LAYOUT", left: 0, top: 0, width: 0, height: 0 },
      { type: "SETTLE_FRAME", dt: 16 },
    );
    expect(lost.phase).toBe("idle");
    expect(lost.window).toEqual(gliding.window);
  });
});

describe("reduceChartViewport snapping", () => {
  const snap = (x: number[] | null, y: number[] | null = null) =>
    ({
      type: "SETTINGS",
      momentum: { enabled: false, deceleration: 0.998 },
      snap: { x, y },
      overscroll: "clamp",
    }) as const;
  const settle = (model: ViewportModel) =>
    reduce(model, { type: "SETTLE_END" });

  it("snaps the window as a worklet, so a settle can rest on the lattice", () => {
    expect(String(snappedWindow)).toMatch(/^[^{]*\{\s*"worklet";/);
  });

  it("snaps after a pinch ends, keeping the span", () => {
    const pinched = reduce(
      start(),
      snap([0, 0.25, 0.5, 0.75]),
      { type: "PINCH_START", focalX: 150, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 150, focalY: 170, dims: BOTH },
      { type: "PINCH_END" },
    );
    // The focal point is at a quarter of the plot, so the left edge is at
    // 0.125, a tie between 0 and 0.25 that goes to the larger.
    expect(pinched.phase).toBe("settling");
    expect(pinched.settle).toMatchObject({ kind: "ease", duration: 250 });
    const done = settle(pinched);
    expect(done.window.x[0]).toBeCloseTo(0.25, 12);
    expect(done.window.x[1] - done.window.x[0]).toBeCloseTo(0.5, 12);
    expect(done.window.y).toEqual(pinched.window.y);
  });

  it("lets a bound win over the lattice", () => {
    const zoomed = reduce(
      start(),
      snap([0.6]),
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "SET_WINDOW", window: { x: [0.4, 0.9] } },
      { type: "SETTLE_END" },
    );
    const released = reduce(
      zoomed,
      { type: "PAN_START" },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    // The edge would go to 0.6, which puts the right edge past the bound.
    const [x0, x1] = settle(released).window.x;
    expect(x0).toBeCloseTo(0.5, 12);
    expect(x1).toBe(1);
  });

  it("goes straight to idle when the edge is already on the lattice", () => {
    const released = reduce(
      start(),
      snap([0, 0.1]),
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    expect(released.phase).toBe("idle");
    expect(released.window.x[0]).toBeCloseTo(0.1, 12);
  });

  it("snaps y on its own lattice, and leaves an axis without one", () => {
    const released = reduce(
      start(),
      snap(null, [0, 0.5]),
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: -40, dy: -90, dims: BOTH },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    const done = settle(released);
    expect(done.window.x).toEqual(released.window.x);
    expect(done.window.y[0]).toBeCloseTo(0.5, 12);
  });
});

describe("reduceChartViewport rubber band", () => {
  const rubberBand = (momentum = false) =>
    ({
      type: "SETTINGS",
      momentum: { enabled: momentum, deceleration: 0.998 },
      snap: { x: null, y: null },
      overscroll: "rubberBand",
    }) as const;
  const pastBound = (momentum = false) =>
    reduce(
      start(),
      rubberBand(momentum),
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 100, dy: 0, dims: BOTH },
    );

  it("shows the overshoot resisted and springs back over 300 ms", () => {
    const pulled = pastBound();
    expect(pulled.over.x).toEqual({ kind: "band", raw: [-0.25, 0.75] });
    expect(pulled.window.x[0]).toBeCloseTo(-0.12087912, 8);
    const released = reduce(pulled, { type: "PAN_END", vx: 0, vy: 0 });
    expect(released.over).toEqual({ x: null, y: null });
    expect(released.settle).toMatchObject({ kind: "ease", duration: 300 });
    const half = reduce(released, { type: "SETTLE_FRAME", dt: 150 });
    expect(half.window.x[0]).toBeLessThan(0);
    expect(half.window.x[0]).toBeGreaterThan(pulled.window.x[0]);
  });

  it("springs back rather than gliding when released past the bound", () => {
    const released = reduce(pastBound(true), {
      type: "PAN_END",
      vx: 3000,
      vy: 0,
    });
    expect(released.settle?.kind).toBe("ease");
  });

  it("keeps the overshoot when a finger stops the spring-back", () => {
    const released = reduce(
      pastBound(),
      { type: "PAN_END", vx: 0, vy: 0 },
      { type: "SETTLE_FRAME", dt: 100 },
    );
    const stopped = reduce(released, { type: "INTERRUPT" });
    expect(stopped.phase).toBe("idle");
    expect(stopped.over.x).not.toBeNull();
    expect(stopped.window.x[0]).toBeCloseTo(released.window.x[0], 12);

    // A pan resumes from the overshoot without a jump.
    const resumed = reduce(
      stopped,
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: -1, dy: 0, dims: BOTH },
    );
    expect(resumed.window.x[0]).toBeGreaterThan(stopped.window.x[0]);
    expect(resumed.window.x[0]).toBeLessThan(0);

    // A finger that lifts without panning cancels, which springs back.
    const cancelled = reduce(stopped, { type: "CANCEL", gesture: "pan" });
    expect(cancelled.settle).toMatchObject({ kind: "ease", duration: 300 });
    expect(reduce(cancelled, { type: "SETTLE_END" }).window.x).toEqual([0, 1]);
  });

  it("keeps the overshoot through a pinch and springs back at its end", () => {
    const pulled = pastBound();
    const pinched = reduce(
      pulled,
      { type: "PINCH_START", focalX: 50, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 50, focalY: 170, dims: BOTH },
    );
    expect(pinched.window.x[0]).toBeCloseTo(pulled.window.x[0], 12);
    expect(pinched.window.x[1] - pinched.window.x[0]).toBeCloseTo(0.5, 12);
    expect(pinched.over.x?.kind).toBe("band");
    const released = reduce(
      pinched,
      { type: "PINCH_END" },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    expect(released.settle).toMatchObject({ kind: "ease", duration: 300 });
    expect(reduce(released, { type: "SETTLE_END" }).window.x).toEqual([0, 0.5]);
  });

  it("stops momentum at the bound without a bounce", () => {
    const zoomed = reduce(
      start(),
      rubberBand(true),
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "SET_WINDOW", window: { x: [0.25, 0.75] } },
      { type: "SETTLE_END" },
    );
    const gliding = reduce(
      zoomed,
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 10, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: 3000, vy: 0 },
    );
    expect(gliding.settle?.kind).toBe("momentum");
    let model = gliding;
    for (let i = 0; i < 400 && model.phase === "settling"; i++) {
      model = reduce(model, { type: "SETTLE_FRAME", dt: 16 });
      expect(model.window.x[0]).toBeGreaterThanOrEqual(0);
    }
    expect(model.phase).toBe("idle");
    expect(model.window.x).toEqual([0, 0.5]);
  });

  it("keeps pulling while the finger moves out, for a window as wide as its bounds", () => {
    // 19.5 px steps on a 300 px plot make the raw span drift one ulp above
    // the bounds width.
    let model = reduce(
      createViewportModel({ left: 0, top: 0, width: 300, height: 200 }),
      rubberBand(),
      {
        type: "CONSTRAINTS",
        x: { bounds: [0, 1], minSpan: 0, maxSpan: 1 },
        y: { bounds: null, minSpan: 0, maxSpan: Infinity },
      },
      { type: "PAN_START" },
    );
    const starts: number[] = [];
    for (let i = 0; i < 12; i++) {
      model = reduce(model, {
        type: "PAN_CHANGE",
        dx: 19.5,
        dy: 0,
        dims: BOTH,
      });
      starts.push(model.window.x[0]);
    }
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]).toBeLessThan(starts[i - 1]!);
    }
    expect(model.over.x?.kind).toBe("band");
  });

  it("keeps a drifted overshoot as a rubber band when a finger stops its spring-back", () => {
    // Three 19.5 px steps on a 300 px plot leave the span one ulp wide.
    const pulled = reduce(
      createViewportModel({ left: 0, top: 0, width: 300, height: 200 }),
      rubberBand(),
      {
        type: "CONSTRAINTS",
        x: { bounds: [0, 1], minSpan: 0, maxSpan: 1 },
        y: { bounds: null, minSpan: 0, maxSpan: Infinity },
      },
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 19.5, dy: 0, dims: BOTH },
      { type: "PAN_CHANGE", dx: 19.5, dy: 0, dims: BOTH },
      { type: "PAN_CHANGE", dx: 19.5, dy: 0, dims: BOTH },
    );
    expect(pulled.window.x[1] - pulled.window.x[0]).toBeGreaterThan(1);
    const stopped = reduce(
      pulled,
      { type: "PAN_END", vx: 0, vy: 0 },
      { type: "INTERRUPT" },
    );
    expect(stopped.over.x?.kind).toBe("band");
    // The raw span is the finger's travel: 3 * 19.5 / 300.
    const raw = stopped.over.x?.kind === "band" ? stopped.over.x.raw : null;
    expect(raw?.[0]).toBeCloseTo(-0.195, 12);

    // A pan resumes from the overshoot without a jump.
    const resumed = reduce(
      stopped,
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 0.01, dy: 0, dims: BOTH },
    );
    expect(Math.abs(resumed.window.x[0] - stopped.window.x[0])).toBeLessThan(
      1e-4,
    );
  });

  it("ends an overshoot constrained on unmount", () => {
    const gone = reduce(pastBound(), { type: "UNMOUNT" });
    expect(gone.over).toEqual({ x: null, y: null });
    expect(gone.window.x).toEqual([0, 1]);
  });
});

describe("reduceChartViewport constraints change during a settle", () => {
  const FRAME = 16;
  const FREE_Y = { bounds: null, minSpan: 0, maxSpan: Infinity };
  const xOnly = (x: ViewportConstraints["x"]): ViewportConstraints => ({
    x,
    y: FREE_Y,
  });
  const moved = (a: ViewportWindow, b: ViewportWindow) =>
    Math.max(
      Math.abs(a.x[0] - b.x[0]),
      Math.abs(a.x[1] - b.x[1]),
      Math.abs(a.y[0] - b.y[0]),
      Math.abs(a.y[1] - b.y[1]),
    );

  /**
   * Runs `settling` for `before` frames, changes the constraints, and runs
   * on to idle, keeping the window after every frame.
   */
  const run = (
    settling: ViewportModel,
    before: number,
    constraints: ViewportConstraints,
  ) => {
    let model = settling;
    const windows = [model.window];
    for (let i = 0; i < before; i++) {
      model = reduce(model, { type: "SETTLE_FRAME", dt: FRAME });
      windows.push(model.window);
    }
    const onScreen = model.window;
    model = reduce(model, { type: "CONSTRAINTS", ...constraints });
    const atChange = model.window;
    for (let i = 0; i < 100 && model.phase === "settling"; i++) {
      model = reduce(model, { type: "SETTLE_FRAME", dt: FRAME });
      windows.push(model.window);
    }
    return { model, windows, onScreen, atChange };
  };

  /**
   * The window stays on screen when the constraints change, and no frame
   * moves it further than an ease could: easeOutCubic's slope is at most 3,
   * so an ease over `distance` moves at most 3 * distance * dt / duration.
   */
  const expectNoJump = (
    { windows, onScreen, atChange, model }: ReturnType<typeof run>,
    settling: ViewportModel,
    constraints: ViewportConstraints,
  ) => {
    expect(atChange).toEqual(onScreen);
    const settle = settling.settle;
    if (settle?.kind !== "ease") throw new Error("not an ease");
    const distance = Math.max(
      moved(settle.from, settle.to),
      moved(onScreen, model.window),
    );
    const limit = (3 * distance * FRAME) / settle.duration + 1e-12;
    for (let i = 1; i < windows.length; i++) {
      expect(moved(windows[i - 1]!, windows[i]!)).toBeLessThanOrEqual(limit);
    }
    // At rest, constraining the window again against the new constraints
    // changes nothing.
    expect(model.phase).toBe("idle");
    expect(constrain(model.window, constraints)).toBe(model.window);
  };

  const springingBack = () =>
    reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: false, deceleration: 0.998 },
        snap: { x: null, y: null },
        overscroll: "rubberBand",
      },
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 100, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: 0, vy: 0 },
    );

  it("re-targets a spring-back to a bound that moved, without a jump", () => {
    const settling = springingBack();
    const tighter = xOnly({ bounds: [0.1, 1.1], minSpan: 0, maxSpan: 1 });
    const result = run(settling, 3, tighter);
    expectNoJump(result, settling, tighter);
    expect(result.model.window.x[0]).toBeCloseTo(0.1, 12);
  });

  it("stops resisting an axis whose overshoot is no longer past the bound", () => {
    const settling = springingBack();
    const wider = xOnly({ bounds: [-1, 1], minSpan: 0, maxSpan: Infinity });
    const result = run(settling, 3, wider);
    expectNoJump(result, settling, wider);
    expect(result.model.window).toEqual(result.onScreen);
  });

  it("re-targets a snap ease when a bound moves past the window", () => {
    const settling = reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: false, deceleration: 0.998 },
        snap: { x: [0, 0.5], y: null },
        overscroll: "clamp",
      },
      { type: "SET_WINDOW", window: { x: [0.2, 0.7] } },
      { type: "SETTLE_END" },
      { type: "PAN_START" },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    expect(settling.settle).toMatchObject({ kind: "ease" });
    const tighter = xOnly({ bounds: [0.3, 1.3], minSpan: 0, maxSpan: 1 });
    const result = run(settling, 3, tighter);
    expectNoJump(result, settling, tighter);
    expect(result.model.window.x[0]).toBeCloseTo(0.3, 12);
    expect(result.model.window.x[1]).toBeCloseTo(0.8, 12);
  });

  it("re-targets an animated setViewport when the zoom limit changes", () => {
    const settling = reduce(
      start(),
      { type: "SET_WINDOW", window: { x: [0.4, 0.6] } },
      { type: "SETTLE_END" },
      { type: "SET_WINDOW", window: { x: [0, 1] }, duration: 300 },
    );
    const limited = xOnly({ bounds: null, minSpan: 0, maxSpan: 0.4 });
    const result = run(settling, 5, limited);
    expectNoJump(result, settling, limited);
    const [x0, x1] = result.model.window.x;
    expect(x1 - x0).toBeCloseTo(0.4, 12);
  });

  it("eases a glide whose window leaves the new bounds into them, without a jump", () => {
    const gliding = reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: true, deceleration: 0.998 },
        snap: { x: null, y: null },
        overscroll: "clamp",
      },
      { type: "SET_WINDOW", window: { x: [0.4, 0.6] } },
      { type: "SETTLE_END" },
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: -40, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: -3000, vy: 0 },
    );
    expect(gliding.settle?.kind).toBe("momentum");
    const tighter = xOnly({ bounds: [0, 0.6], minSpan: 0, maxSpan: Infinity });
    const { model, windows, onScreen, atChange } = run(gliding, 3, tighter);
    expect(constrain(onScreen, tighter)).not.toBe(onScreen);
    expect(atChange).toEqual(onScreen);
    const distance = moved(onScreen, constrain(onScreen, tighter));
    const limit = (3 * distance * FRAME) / 300 + 1e-12;
    for (let i = 4; i < windows.length; i++) {
      expect(moved(windows[i - 1]!, windows[i]!)).toBeLessThanOrEqual(limit);
    }
    expect(model.phase).toBe("idle");
    expect(model.window.x[1]).toBeCloseTo(0.6, 12);
  });

  it("keeps a snap ease's lattice target across a second constraints change", () => {
    let model = reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: false, deceleration: 0.998 },
        snap: { x: [0, 0.5], y: null },
        overscroll: "clamp",
      },
      { type: "SET_WINDOW", window: { x: [0.2, 0.7] } },
      { type: "SETTLE_END" },
      { type: "PAN_START" },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    expect(model.settle).toMatchObject({ kind: "ease" });
    const frames = (n: number) => {
      for (let i = 0; i < n && model.phase === "settling"; i++) {
        model = reduce(model, { type: "SETTLE_FRAME", dt: FRAME });
      }
    };
    frames(3);
    model = reduce(model, {
      type: "CONSTRAINTS",
      ...xOnly({ bounds: [0.3, 1.3], minSpan: 0, maxSpan: 1 }),
    });
    frames(3);
    model = reduce(model, {
      type: "CONSTRAINTS",
      ...xOnly({ bounds: [0, 1], minSpan: 0, maxSpan: 1 }),
    });
    frames(100);
    expect(model.phase).toBe("idle");
    expect(model.window.x[0]).toBeCloseTo(0, 12);
    expect(model.window.x[1]).toBeCloseTo(0.5, 12);
  });

  it("keeps an animated setViewport's target that starts from a stopped overshoot", () => {
    let model = reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: false, deceleration: 0.998 },
        snap: { x: null, y: null },
        overscroll: "rubberBand",
      },
      { type: "CONSTRAINTS", ...BOUNDED_X },
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 250, focalY: 170, dims: BOTH },
      { type: "PINCH_END" },
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 400, dy: 0, dims: BOTH },
      { type: "PAN_END", vx: 0, vy: 0 },
      { type: "SETTLE_FRAME", dt: FRAME },
      { type: "SETTLE_FRAME", dt: FRAME },
      { type: "INTERRUPT" },
    );
    expect(model.window.x[0]).toBeLessThan(0);
    model = reduce(
      model,
      { type: "SET_WINDOW", window: { x: [0.4, 0.9] }, duration: 300 },
      { type: "SETTLE_FRAME", dt: FRAME },
      { type: "SETTLE_FRAME", dt: FRAME },
      {
        type: "CONSTRAINTS",
        ...xOnly({ bounds: [0, 2], minSpan: 0, maxSpan: Infinity }),
      },
    );
    for (let i = 0; i < 40 && model.phase === "settling"; i++) {
      model = reduce(model, { type: "SETTLE_FRAME", dt: FRAME });
    }
    expect(model.phase).toBe("idle");
    expect(model.window.x[0]).toBeCloseTo(0.4, 12);
    expect(model.window.x[1]).toBeCloseTo(0.9, 12);
  });

  it("rests a glide eased into new constraints on the snap lattice, without a jump", () => {
    const lattice = [0, 0.25, 0.5, 0.75, 1];
    const gliding = reduce(
      start(),
      {
        type: "SETTINGS",
        momentum: { enabled: true, deceleration: 0.998 },
        snap: { x: lattice, y: null },
        overscroll: "clamp",
      },
      {
        type: "CONSTRAINTS",
        ...xOnly({ bounds: [-5, 5], minSpan: 0, maxSpan: Infinity }),
      },
      { type: "SET_WINDOW", window: { x: [0, 0.5] } },
      { type: "SETTLE_END" },
      { type: "PAN_START" },
      { type: "PAN_END", vx: -1500, vy: 0 },
    );
    expect(gliding.settle?.kind).toBe("momentum");
    const limited = xOnly({ bounds: [-5, 5], minSpan: 0, maxSpan: 0.3 });
    const { model, windows, onScreen, atChange } = run(gliding, 1, limited);
    expect(atChange).toEqual(onScreen);
    expect(model.phase).toBe("idle");
    expect(constrain(model.window, limited)).toBe(model.window);
    const [x0, x1] = model.window.x;
    expect(x1 - x0).toBeCloseTo(0.3, 12);
    expect(lattice.some((entry) => Math.abs(entry - x0) < 1e-12)).toBe(true);
    // One ease from the window on screen to the lattice, no step at its end.
    const settle = constrain(onScreen, limited);
    const distance = Math.max(
      moved(onScreen, settle),
      moved(onScreen, model.window),
    );
    const limit = (3 * distance * FRAME) / 300 + 1e-12;
    for (let i = 2; i < windows.length; i++) {
      expect(moved(windows[i - 1]!, windows[i]!)).toBeLessThanOrEqual(limit);
    }
  });
});

describe("applyViewportOutputs", () => {
  it("writes the window, the derived matrix, the phase, and the flags", () => {
    const outputs = createViewportOutputs();
    const model = reduce(
      start(),
      { type: "PAN_START" },
      { type: "PINCH_START", focalX: 250, focalY: 170 },
      { type: "PINCH_CHANGE", scale: 2, focalX: 250, focalY: 170, dims: BOTH },
    );
    const written = applyViewportOutputs(model, start(), outputs);

    expect(outputs.window.value).toBe(model.window);
    expect(outputs.matrix.value).toBe(written);
    expect(written).toEqual(matrixFromWindow(model.window, PLOT));
    expect(written[0]).toBe(2);
    expect(written[3]).toBe(-250);
    expect(outputs.phase.value).toBe("gesturing");
    expect(outputs.panActive.value).toBe(true);
    expect(outputs.zoomActive.value).toBe(true);
  });

  it("leaves unchanged flags and phase unwritten", () => {
    const outputs = createViewportOutputs();
    const panActive = outputs.panActive;
    let writes = 0;
    Object.defineProperty(panActive, "value", {
      get: () => false,
      set: () => {
        writes += 1;
      },
    });
    applyViewportOutputs(start(), start(), outputs);
    expect(writes).toBe(0);
  });
});

describe("applyViewportState with a shared transform state", () => {
  const recorded = () => {
    const outputs = createRecordedOutputs();
    // Another chart's pan is under way.
    outputs.phase.value = "gesturing";
    outputs.panActive.value = true;
    for (const value of Object.values(outputs)) value.writes.length = 0;
    return outputs;
  };

  it("writes the phase and the flags only when the chart's own model changes them", () => {
    const outputs = recorded();
    // A chart that follows the other chart's pan: its model moves, its
    // gesture state does not (it does not lead a settle either).
    const previous = start();
    const model = reduce(previous, {
      type: "SET_MATRIX",
      kx: 2,
      ky: 1,
      tx: -100,
      ty: 0,
      lead: false,
    });
    applyViewportState(model, previous, outputs, false);
    expect(outputs.phase.writes).toEqual([]);
    expect(outputs.panActive.writes).toEqual([]);
    expect(outputs.zoomActive.writes).toEqual([]);
    expect(outputs.window.writes).toEqual([]);
    expect(outputs.phase.value).toBe("gesturing");
    expect(outputs.panActive.value).toBe(true);
  });

  it("writes each transition of the chart's own gesture, whatever the shared value says", () => {
    const outputs = recorded();
    const idle = start();
    const panning = reduce(idle, { type: "PAN_START" });
    // The shared value already says gesturing; the chart's own start is
    // still written, and so is its end.
    applyViewportState(panning, idle, outputs, true);
    applyViewportState(
      reduce(panning, { type: "PAN_END", vx: 0, vy: 0 }),
      panning,
      outputs,
      true,
    );
    expect(outputs.phase.writes).toEqual(["gesturing", "idle"]);
    expect(outputs.panActive.writes).toEqual([true, false]);
    expect(outputs.zoomActive.writes).toEqual([]);
    expect(outputs.window.writes).toHaveLength(2);
  });

  it("hands the phase and the flags back when the chart unmounts mid-gesture", () => {
    const outputs = createRecordedOutputs();
    const idle = start();
    const pinching = reduce(idle, {
      type: "PINCH_START",
      focalX: 100,
      focalY: 100,
    });
    applyViewportState(pinching, idle, outputs, true);
    applyViewportState(
      reduce(pinching, { type: "UNMOUNT" }),
      pinching,
      outputs,
      false,
    );
    expect(outputs.phase.writes).toEqual(["gesturing", "idle"]);
    expect(outputs.zoomActive.writes).toEqual([true, false]);
    expect(outputs.panActive.writes).toEqual([]);
  });
});
