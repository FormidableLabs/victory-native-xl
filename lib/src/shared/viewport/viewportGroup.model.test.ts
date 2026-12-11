import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type { Matrix4 } from "react-native-skia";
import {
  createSteppedChart,
  createViewportOutputs,
  limitsOf,
  type ReactionInputs,
  reactionInputsChanged,
  reactionInputsOf,
  runViewportHandOver,
  runViewportStep,
  type SteppedChart,
} from "../../../test/viewport/viewportHarness";
import {
  hasOver,
  type AxisOver,
  type ViewportEvent,
  type ViewportModel,
  type ViewportOutputs,
} from "./reduceChartViewport";
import { getViewportSettings } from "./viewportSettings";
import {
  clampSpan,
  constrain,
  sameConstraints,
  sameLayout,
  sameViewportMatrix,
  isViewportLayoutMeasured,
  matrixFromWindow,
  windowFromMatrix,
  type ViewportAxisConstraint,
  type ViewportConstraints,
  type ViewportDimensions,
  type ViewportLayout,
  type ViewportSpan,
  type ViewportWindow,
} from "./viewportMath";

/**
 * A quick check by default: one seed, so a failure reproduces, and few runs,
 * so `yarn test` stays fast. `SEED` and `RUNS` search further; `SEEDS` (a
 * comma list) runs the check once per seed. `yarn test:viewport-sweep` runs
 * the long search before a release.
 */
const fromEnvironment = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};
const SEED = fromEnvironment("SEED", 20261117);
const RUNS = fromEnvironment("RUNS", 100);
const SEEDS: number[] = String(process.env.SEEDS ?? "")
  .split(",")
  .filter((text) => text.trim() !== "")
  .map(Number)
  .filter((seed) => Number.isInteger(seed));
if (SEEDS.length === 0) SEEDS.push(SEED);
/**
 * `SCOPE=lone` keeps one chart and no unmount, so a lone chart's failure
 * cannot hide behind a sharing chart's counterexample.
 */
const LONE = process.env.SCOPE === "lone";

// ---------------------------------------------------------------------------
// World: one chart, or two charts that share one transformState
// ---------------------------------------------------------------------------

type Gesture = "pan" | "pinch";
/** RNGH: onBegin (INTERRUPT), onStart, onChange, onEnd, onFinalize (CANCEL). */
type Slot = "idle" | "down" | "active" | "ended";

type Settings = {
  overscroll: "clamp" | "rubberBand";
  momentum: boolean;
  snapX: number[] | null;
  snapY: number[] | null;
  /** The pan dimensions (`transformConfig.pan.dimensions`). */
  pan: "xy" | "x" | "y";
  deceleration: number;
};

type Op =
  | { kind: "down"; c: number; g: Gesture }
  | { kind: "start"; c: number; g: Gesture; fx: number; fy: number }
  | {
      kind: "pan";
      c: number;
      dx: number;
      dy: number;
      dims: ViewportDimensions;
    }
  | {
      kind: "pinch";
      c: number;
      factor: number;
      fx: number;
      fy: number;
      dims: ViewportDimensions;
    }
  | { kind: "end"; c: number; g: Gesture; vx: number; vy: number }
  | { kind: "lift"; c: number; g: Gesture }
  | { kind: "tap"; c: number }
  /** `dt` 16 ms by default; "uneven" cycles 8–33 ms frame by frame. */
  | { kind: "frames"; n: number; dt?: number | "uneven" }
  | { kind: "setWindow"; c: number; window: ViewportWindow; animated: boolean }
  | { kind: "reset"; c: number; animated: boolean }
  | {
      kind: "constraints";
      c: number;
      constraints: ViewportConstraints;
      /** Only chart `c` gets them. */
      one?: boolean;
    }
  | { kind: "settings"; c: number; settings: Settings; one?: boolean }
  | {
      kind: "layout";
      c: number;
      to: "unmeasured" | "base" | "other";
      /** A resize reaches one chart at a time; the others react first. */
      staggered?: boolean;
    }
  | { kind: "external"; window: ViewportWindow }
  /** An animation on `state.matrix`: one write per frame. */
  | { kind: "externalStream"; windows: ViewportWindow[] }
  | { kind: "unmount"; c: number }
  /** The chart's effect runs again (`run` changes identity, Strict Mode). */
  | { kind: "swap"; c: number }
  /**
   * Every chart unmounts, then all mount again under the same state; chart
   * `first` is measured first.
   */
  | { kind: "remountAll"; first: number }
  /** An event that reaches the chart an unmount removed last. */
  | { kind: "late"; event: LateEvent }
  /** An event out of RNGH's order. */
  | { kind: "stray"; c: number; event: StrayEvent };

type LateEvent =
  | "PAN_CHANGE"
  | "PAN_END"
  | "PINCH_CHANGE"
  | "PINCH_END"
  | "INTERRUPT"
  | "CANCEL"
  | "SETTLE_FRAME";
type StrayEvent = "PAN_CHANGE" | "PAN_END" | "CANCEL" | "SETTLE_END";

const LATE_EVENTS: Record<LateEvent, ViewportEvent> = {
  PAN_CHANGE: {
    type: "PAN_CHANGE",
    dx: 30,
    dy: -20,
    dims: { x: true, y: true },
  },
  PAN_END: { type: "PAN_END", vx: 1500, vy: 0 },
  PINCH_CHANGE: {
    type: "PINCH_CHANGE",
    scale: 1.5,
    focalX: 200,
    focalY: 150,
    dims: { x: true, y: true },
  },
  PINCH_END: { type: "PINCH_END" },
  INTERRUPT: { type: "INTERRUPT" },
  CANCEL: { type: "CANCEL", gesture: "pan" },
  SETTLE_FRAME: { type: "SETTLE_FRAME", dt: 16 },
};

const UNEVEN_DT = [8, 33, 17, 25, 12, 30, 21];

/**
 * One chart, or two charts that share a `transformState` and one set of
 * constraints and `overscroll`. Constraint and settings changes reach every
 * chart.
 */
type Scenario = {
  charts: { constraints: ViewportConstraints; settings: Settings }[];
  /**
   * Each chart has its own plot (`PLOTS[i]`), as charts with y labels of
   * different widths do. Without it every chart is on the first plot.
   */
  ownPlots?: boolean;
  ops: Op[];
};

/**
 * The plots the charts mount on, and the plots a resize gives them. All
 * four differ in left, top, width and height.
 */
const PLOTS: ViewportLayout[] = [
  { left: 50, top: 20, width: 400, height: 300 },
  { left: 90, top: 30, width: 500, height: 260 },
];
const OTHER_PLOTS: ViewportLayout[] = [
  { left: 40, top: 10, width: 440, height: 330 },
  { left: 120, top: 50, width: 300, height: 220 },
];
const UNMEASURED: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };
const FRAME = { type: "SETTLE_FRAME", dt: 16 } as const;
const TOLERANCE = 1e-7;

type World = {
  charts: SteppedChart[];
  outputs: ViewportOutputs;
  /** Each chart's plot at mount, and the plot a resize gives it. */
  base: ViewportLayout[];
  other: ViewportLayout[];
  slots: Record<Gesture, Slot>[];
  pinchScale: number[];
  /** The reaction inputs each chart's last step read. */
  seen: Map<SteppedChart, ReactionInputs>;
  /** The settle began at a gesture's release with snap configured (J10). */
  snapping: boolean;
  /** The shared matrix when a finger landed with no gesture running. */
  hold: Matrix4 | null;
  /** The constraints changed while the settle ran. */
  retargeted: boolean;
  /** The chart that last wrote the matrix; -1 after an external write. */
  lastWriter: number;
  /** Settle bookkeeping while the drain runs (J9); null before it. */
  drain: Drain | null;
  /** Known limits the checks let pass. */
  exempt: ReadonlySet<KnownLimit>;
  /** Charts an unmount took out of the scenario, in order. */
  removed: SteppedChart[];
  /** J12: the glide's direction and last speed per axis. */
  glide: Glide | null;
};

type Glide = {
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  direction: { x: number; y: number };
  speed: { x: number; y: number };
};

/**
 * A known limit: a chart that unmounts during its own spring-back can leave
 * the other charts to jump inside the bounds.
 */
type KnownLimit = "unmount during spring-back";
const KNOWN_LIMITS: ReadonlySet<KnownLimit> = new Set([
  "unmount during spring-back",
]);

/**
 * J9 bounds each settle from the frame it starts, not a chain of settles.
 * A chart that starts more than `DRAIN_STARTS` settles in the drain
 * ping-pongs.
 */
type Drain = {
  frame: number;
  starts: number;
  /** The frame by which the current settle has ended. */
  deadline: number | null;
};

const DRAIN_FRAMES = 1000;
const DRAIN_STARTS = 3;
/** J9: a glide below 0.02 px/ms has stopped (`MOMENTUM_FLOOR`). */
const GLIDE_FLOOR = 0.02;

type Settle = NonNullable<ViewportModel["settle"]>;

/** J9: the frames `settle` may run from now, its final quiet frame included. */
const settleFrames = (settle: Settle, deceleration: number) => {
  switch (settle.kind) {
    // J9 leaves follow mode out: it runs until a pause. This test sends no
    // follow events.
    case "follow":
      return 0;
    case "adopt":
      return 2;
    case "ease":
      return Math.ceil((settle.duration - settle.t) / FRAME.dt) + 1;
    case "momentum": {
      const speed = Math.hypot(settle.vx, settle.vy);
      const ms =
        speed > GLIDE_FLOOR
          ? Math.log(GLIDE_FLOOR / speed) / Math.log(deceleration)
          : 0;
      return Math.ceil(ms / FRAME.dt) + 1;
    }
  }
};

const toSettings = (s: Settings) =>
  getViewportSettings({
    overscroll: s.overscroll,
    momentum: s.momentum ? { deceleration: s.deceleration } : false,
    snap: { x: s.snapX, y: s.snapY },
    pan: { dimensions: s.pan === "xy" ? ["x", "y"] : s.pan },
  }).settings;

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

/**
 * The properties a run checks. The J names extend the reducer's invariants
 * (listed in reduceChartViewport.ts) to charts that share one state:
 * - J1′ the phase is "gesturing" exactly while a gesture is active and
 *   "settling" exactly while a settle runs; the outputs mirror the model;
 * - J2 both spans are finite and positive; J2′ also for a held overshoot
 *   and an ease's ends;
 * - J3′ the window is constrained, except in the cases `checkJ3Prime`
 *   lists; "J3 and J10 at rest": at full rest every chart shows a
 *   constrained window, and a snapped axis rests on its lattice unless a
 *   bound holds it;
 * - J4 a written matrix shows the model's window, and the model runs on the
 *   reference plot with the first chart's constraints;
 * - J7 a layout change of the reference chart between measured plots keeps
 *   the window; J7′ also a plot change or a new reference chart;
 * - J8 a step never mutates the model it reads;
 * - J9 each settle ends within its own frame bound, and the drain reaches
 *   rest;
 * - J10′ a settle that ends without a frame leaves a snap chart on its
 *   lattice and the window constrained;
 * - J11 INTERRUPT ends any settle, and the last UNMOUNT leaves the model
 *   idle; "J11 detached": an event that reaches an unmounted chart changes
 *   and writes nothing;
 * - J12 a glide frame never turns back or speeds up;
 * - J14 every chart with a plot draws the window output on its own plot;
 * - J15 a chart alone on its state draws the state's matrix;
 * - J16 the charts mounted again with the same limits keep the window;
 * - J17 a glide across a new reference chart keeps its speed as a fraction
 *   of the plot;
 * - "no jump": the shown window holds on INTERRUPT, a CANCEL alone, a
 *   gesture's start, the same layout again, and a plot measured again;
 *   "no jump′": also on a settings change, a constraints change while a
 *   chart holds an overshoot, and another chart's swap;
 * - "settle frame": an ease frame moves each edge toward its target, no
 *   further;
 * - "finger hold": from a finger landing with no gesture running until its
 *   lift, the shared window holds.
 */
const PROPERTIES = [
  "J1′",
  "J2",
  "J3′",
  "J4",
  "J7",
  "J8",
  "J11",
  "J3 and J10 at rest",
  "J9",
  "no jump",
  "settle frame",
  "finger hold",
  "J2′",
  "J10′",
  "J11 detached",
  "J12",
  "no jump′",
  "J14",
  "J15",
  "J7′",
  "J16",
  "J17",
] as const;
type Property = (typeof PROPERTIES)[number];

class PropertyFailure extends Error {}

type Check = (property: Property, ok: boolean, message: () => string) => void;

const checker =
  (only: Property | null): Check =>
  (property, ok, message) => {
    if (ok || (only !== null && only !== property)) return;
    throw new PropertyFailure(`${property}: ${message()}`);
  };

const overSpan = (over: AxisOver): ViewportSpan | null =>
  over === null ? null : over.kind === "band" ? over.raw : over.span;
const close = (a: number, b: number, tolerance = TOLERANCE) =>
  Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));

const sameWindow = (a: ViewportWindow, b: ViewportWindow) =>
  close(a.x[0], b.x[0]) &&
  close(a.x[1], b.x[1]) &&
  close(a.y[0], b.y[0]) &&
  close(a.y[1], b.y[1]);

const isConstrained = (window: ViewportWindow, c: ViewportConstraints) =>
  sameWindow(constrain(window, c), window);

const measured = (chart: SteppedChart) =>
  isViewportLayoutMeasured(chart.layout);

/** The one model of the charts' transform state. */
const groupOf = (world: World) =>
  (world.charts[0] ?? world.removed[0]!).group.value;
const modelOf = (world: World) => groupOf(world).model;
/** Whether the model runs on a measured plot. */
const onMeasuredPlot = (world: World) => world.charts.some(measured);

/**
 * The window on `chart`'s screen: the matrix it draws, through its own plot.
 * A chart without a plot draws the state's matrix, made for the model's plot.
 */
const shownWindow = (_world: World, chart: SteppedChart) =>
  windowFromMatrix(chart.matrix, chart.model.layout);

const json = (value: unknown) =>
  JSON.stringify(value, (_k, v) => (v === Infinity ? "Inf" : v));

const deepFreeze = <T>(value: T): T => {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    const children: unknown[] = Object.values(value);
    for (const child of children) deepFreeze(child);
  }
  return value;
};

/** J3′, with the cases where a window may lie outside the constraints. */
const checkJ3Prime = (
  model: ViewportModel,
  /** A settle the constraints changed under. */
  exempt: boolean,
  check: Check,
  where: string,
) => {
  // An ease from outside the constraints (a spring-back, or an ease from an
  // adopted or re-targeted window) shows its frames as they come.
  const settle = model.settle;
  const springBack =
    settle?.kind === "ease" && !isConstrained(settle.from, model.constraints);
  const resisted =
    (model.phase === "gesturing" &&
      (model.settings.overscroll === "rubberBand" || hasOver(model))) ||
    springBack ||
    (model.phase === "idle" && hasOver(model));
  // A chart shows the window another chart moves. A settle the constraints
  // changed under eases from the window on screen into them.
  if (exempt && model.phase !== "gesturing") return;
  // A clamp chart holds the window a finger stopped outside its constraints
  // for that gesture, span limits included, until its end or CANCEL eases it
  // in.
  if (model.settings.overscroll === "clamp" && hasOver(model)) return;
  if (!resisted) {
    check(
      "J3′",
      isConstrained(model.window, model.constraints),
      () =>
        `${where}: window ${json(model.window)} outside ${json(
          model.constraints,
        )}`,
    );
    return;
  }
  const spanWithin = (s: ViewportSpan, c: ViewportAxisConstraint) =>
    close(clampSpan(s[1] - s[0], c), s[1] - s[0]);
  const overshootBelowSpan = (s: ViewportSpan, c: ViewportAxisConstraint) =>
    c.bounds === null ||
    Math.max(c.bounds[0] - s[0], s[1] - c.bounds[1]) < s[1] - s[0];
  for (const key of ["x", "y"] as const) {
    const constraint: ViewportAxisConstraint = model.constraints[key];
    const shown = model.window[key];
    // An ease from a window a clamp chart held passes from a span or an
    // overshoot outside the rules to the constrained window: its frames keep
    // a limit only where its start kept it. A kept overshoot holds an axis
    // with no resisted form as it is (in both overscroll modes).
    const from = springBack ? settle.from[key] : overSpan(model.over[key]);
    if (from === null || spanWithin(from, constraint)) {
      check(
        "J3′",
        spanWithin(shown, constraint),
        () =>
          `${where}: ${key} span ${shown[1] - shown[0]} not within ${json(
            constraint,
          )}`,
      );
    }
    if (from === null || overshootBelowSpan(from, constraint)) {
      check(
        "J3′",
        overshootBelowSpan(shown, constraint),
        () =>
          `${where}: ${key} overshoot of a span or more ${json(model.window)}`,
      );
    }
  }
};

/**
 * One step on `chart` (what useChartViewport does with one dispatch or one
 * reaction), with the checks that hold for every step.
 */
const step = (
  world: World,
  chart: SteppedChart,
  event: ViewportEvent | null,
  check: Check,
  where: string,
) => {
  const index = world.charts.indexOf(chart);
  const previous = modelOf(world);
  const snapshot = structuredClone(previous);
  deepFreeze(previous);
  // useChartViewport's reaction runs whenever an input changes, the matrix
  // also by the chart's own write (a Reanimated mapper runs again after a run
  // that writes its inputs), so a step counts as read only for the inputs it
  // found.
  const read = reactionInputsOf(chart);
  const wasOnMeasuredPlot = onMeasuredPlot(world);
  const write = runViewportStep(chart, event);
  const model = modelOf(world);
  const onPlot = wasOnMeasuredPlot && onMeasuredPlot(world);
  const at = `${where} [chart ${index} ${event?.type ?? "reaction"}]`;

  check("J8", json(previous) === json(snapshot), () => `${at}: input changed`);

  // J15: a chart alone on its state draws the state's matrix itself.
  if (world.charts.length + world.removed.length === 1) {
    check(
      "J15",
      chart.matrix === world.outputs.matrix.value,
      () => `${at}: the lone chart draws another matrix than the state's`,
    );
  }

  // J1′ on the model: gesturing exactly while a gesture is active, settling
  // exactly while a settle runs.
  check(
    "J1′",
    (model.phase === "gesturing") === (model.active.pan || model.active.pinch),
    () => `${at}: phase ${model.phase} with ${json(model.active)}`,
  );
  check(
    "J1′",
    (model.phase === "settling") === (model.settle !== null),
    () => `${at}: phase ${model.phase} with settle ${json(model.settle)}`,
  );

  // J3′: a pan step starts a rubber band only under the overscroll the first
  // chart publishes now, whose settings synced charts run with.
  if (event?.type === "PAN_CHANGE") {
    const firstId = groupOf(world).ids[0];
    const first = world.charts.find((each) => each.id === firstId);
    for (const key of ["x", "y"] as const) {
      if (previous.over[key] !== null || model.over[key]?.kind !== "band") {
        continue;
      }
      check(
        "J3′",
        first?.settings?.overscroll === "rubberBand",
        () =>
          `${at}: ${key} starts a rubber band; the first chart asks for ${first?.settings?.overscroll}`,
      );
    }
  }

  // J2: finite, positive spans.
  for (const key of ["x", "y"] as const) {
    const [start, end] = model.window[key];
    check(
      "J2",
      Number.isFinite(start) && Number.isFinite(end) && end > start,
      () => `${at}: ${key} ${json(model.window[key])}`,
    );
  }

  // J2′: J2 also for a held overshoot and an ease's ends.
  const spans: [string, ViewportWindow][] = [];
  if (model.settle?.kind === "ease") {
    spans.push(["from", model.settle.from], ["to", model.settle.to]);
  }
  for (const key of ["x", "y"] as const) {
    const over = model.over[key];
    const span = overSpan(over);
    if (over !== null && span !== null) {
      spans.push([over.kind, { ...model.window, [key]: span }]);
    }
  }
  for (const [name, window] of spans) {
    for (const key of ["x", "y"] as const) {
      const [start, end] = window[key];
      check(
        "J2′",
        Number.isFinite(start) && Number.isFinite(end) && end > start,
        () => `${at}: ${name} ${key} ${json(window[key])}`,
      );
    }
  }

  if (write) world.lastWriter = index;
  // A settle the constraints changed under: the chart's own, or the first
  // chart's that it shares.
  if (
    previous.phase === "settling" &&
    !sameConstraints(previous.constraints, model.constraints)
  ) {
    world.retargeted = true;
  }
  if (model.phase !== "settling") world.retargeted = false;
  checkJ3Prime(model, world.retargeted, check, at);

  // J4: a written matrix is derived from the writer's window.
  if (write) {
    check(
      "J4",
      sameViewportMatrix(
        write,
        matrixFromWindow(model.window, model.layout),
        model.layout,
      ),
      () => `${at}: wrote ${json(write)} for ${json(model.window)}`,
    );
  }

  // J11: INTERRUPT ends any settle; the last chart's UNMOUNT also leaves the
  // model idle with no gesture flag. A chart that leaves others behind takes
  // only its own gestures with it.
  if (event?.type === "INTERRUPT") {
    check("J11", model.settle === null, () => `${at}: ${json(model.settle)}`);
  }
  if (event?.type === "UNMOUNT") {
    const { ids, charts } = groupOf(world);
    const others = ids.map((id) => charts[id]!).filter((each) => !each.gone);
    check(
      "J11",
      (charts[chart.id] === undefined || charts[chart.id]!.gone) &&
        (others.length > 0 ||
          (model.settle === null && model.phase === "idle")) &&
        model.active.pan === others.some((each) => each.pan) &&
        model.active.pinch === others.some((each) => each.pinch),
      () =>
        `${at}: phase ${model.phase}, settle ${json(model.settle)}, ${json(
          model.active,
        )}`,
    );
  }

  // A settle frame moves each edge toward the ease's target, no further.
  const before = previous.settle;
  if (
    event?.type === "SETTLE_FRAME" &&
    before?.kind === "ease" &&
    onPlot &&
    sameConstraints(previous.constraints, model.constraints)
  ) {
    for (const key of ["x", "y"] as const) {
      for (const edge of [0, 1] as const) {
        const from = previous.window[key][edge];
        const to = before.to[key][edge];
        const moved = model.window[key][edge] - from;
        const remaining = to - from;
        check(
          "settle frame",
          moved * remaining >= -TOLERANCE &&
            Math.abs(moved) <= Math.abs(remaining) + TOLERANCE,
          () =>
            `${at}: ${key}[${edge}] moved ${moved}, ${remaining} to the target`,
        );
      }
    }
  }

  // J12: a glide frame moves each axis in the release direction, never
  // faster than the frame before.
  if (
    event?.type === "SETTLE_FRAME" &&
    before?.kind === "momentum" &&
    onPlot &&
    sameLayout(previous.layout, model.layout) &&
    sameConstraints(previous.constraints, model.constraints)
  ) {
    let glide = world.glide;
    if (
      !glide ||
      !sameLayout(glide.layout, model.layout) ||
      !sameConstraints(glide.constraints, model.constraints)
    ) {
      glide = {
        layout: model.layout,
        constraints: model.constraints,
        direction: { x: -Math.sign(before.vx), y: -Math.sign(before.vy) },
        speed: { x: Infinity, y: Infinity },
      };
      world.glide = glide;
    }
    for (const key of ["x", "y"] as const) {
      const moved = model.window[key][0] - previous.window[key][0];
      check(
        "J12",
        moved * glide.direction[key] >= -TOLERANCE,
        () => `${at}: ${key} moved ${moved} against the glide`,
      );
      if (event.dt > 0) {
        const speed = Math.abs(moved) / event.dt;
        const last = glide.speed[key];
        check(
          "J12",
          speed <= last + TOLERANCE * Math.max(1, last === Infinity ? 0 : last),
          () => `${at}: ${key} speed ${speed} after ${last}`,
        );
        glide.speed[key] = speed;
      }
    }
  }
  if (model.settle?.kind !== "momentum") world.glide = null;

  // J10 bookkeeping: a settle that starts at a gesture's release with snap
  // configured must end on the lattice; anything else replaces it.
  const snap = model.settings.snap;
  if (
    event?.type === "SET_WINDOW" ||
    event?.type === "RESET" ||
    (event === null && model.settle?.kind === "adopt")
  ) {
    world.snapping = false;
  } else if (previous.phase === "gesturing" && model.phase === "settling") {
    world.snapping = snap.x !== null || snap.y !== null;
  } else if (event?.type === "SETTLE_FRAME" && model.phase === "idle") {
    if (world.snapping) checkLattice(model, check, at);
    world.snapping = false;
  } else if (
    (event === null || event.type === "SETTLE_END") &&
    previous.phase === "settling" &&
    model.phase === "idle"
  ) {
    // J10′: after a settle that ends without a frame (SETTLE_END, a stop on
    // an unmeasured plot) a snap chart's window is on its lattice, or the
    // end did not move it. A glide that stops on an unmeasured plot always
    // rests on the lattice; SETTLE_END on a glide, and an ease that stops on
    // an unmeasured plot, may keep the window.
    if (!hasOver(model)) {
      const glideStopped =
        event === null && previous.settle?.kind === "momentum";
      if (
        world.snapping &&
        (glideStopped || !sameWindow(previous.window, model.window))
      ) {
        checkLattice(model, check, at, "J10′");
      }
      check(
        "J10′",
        isConstrained(model.window, model.constraints),
        () =>
          `${at}: a settle ends at ${json(model.window)} outside ${json(
            model.constraints,
          )}`,
      );
    }
    world.snapping = false;
  } else if (model.phase !== "settling") {
    world.snapping = false;
  }

  if (world.drain) trackSettle(world.drain, model, previous, check, at);

  world.seen.set(chart, read);
  return write;
};

/**
 * J9 in the drain: a glide or an ease that starts (a glide that becomes an
 * ease included) gets its own bound from this frame, its quiet last frame
 * included; an adopted write ends two frames after the last one.
 */
const trackSettle = (
  drain: Drain,
  model: ViewportModel,
  previous: ViewportModel,
  check: Check,
  where: string,
) => {
  const before = previous.settle;
  const settle = model.settle;
  if (settle === null) {
    drain.deadline = null;
    return;
  }
  const starts =
    settle.kind !== "adopt" &&
    (before?.kind !== settle.kind ||
      (settle.kind === "ease" &&
        before.kind === "ease" &&
        (settle.t < before.t ||
          !sameWindow(settle.from, before.from) ||
          !sameWindow(settle.to, before.to))));
  const adopts =
    settle.kind === "adopt" &&
    (settle.moved || before === null || drain.deadline === null);
  if (!starts && !adopts) return;
  drain.deadline =
    drain.frame + settleFrames(settle, model.settings.momentum.deceleration);
  if (!starts) return;
  const count = drain.starts + 1;
  drain.starts = count;
  check(
    "J9",
    count <= DRAIN_STARTS,
    () =>
      `${where}: drain frame ${drain.frame}: settle start ${count} (${settle.kind})`,
  );
};

/** J10: each snapped axis's edge is on its lattice unless a bound holds it. */
const checkLattice = (
  model: ViewportModel,
  check: Check,
  where: string,
  property: Property = "J3 and J10 at rest",
) => {
  for (const key of ["x", "y"] as const) {
    const lattice = model.settings.snap[key];
    if (!lattice) continue;
    const [start, end] = model.window[key];
    const bounds = model.constraints[key].bounds;
    const held =
      bounds !== null &&
      (start <= bounds[0] + TOLERANCE || end >= bounds[1] - TOLERANCE);
    check(
      property,
      held || lattice.some((entry) => close(entry, start)),
      () => `${where}: J10 ${key} edge ${start} off ${json(lattice)}`,
    );
  }
};

/** Every chart's reaction, until none has anything new to read. */
const react = (world: World, check: Check, where: string) => {
  for (let round = 0; round < 10; round++) {
    let stepped = false;
    for (const chart of world.charts) {
      if (reactionInputsChanged(world.seen.get(chart), chart)) {
        step(world, chart, null, check, where);
        stepped = true;
      }
    }
    if (!stepped) return;
  }
  check("J4", false, () => `${where}: the charts' reactions do not settle`);
};

const send = (
  world: World,
  chart: SteppedChart,
  event: ViewportEvent | null,
  check: Check,
  where: string,
) => {
  step(world, chart, event, check, where);
  react(world, check, where);
};

const createWorld = (
  scenario: Scenario,
  check: Check,
  exempt: ReadonlySet<KnownLimit>,
): World => {
  const outputs = createViewportOutputs();
  const base = scenario.charts.map((_, i) => PLOTS[scenario.ownPlots ? i : 0]!);
  const other = scenario.charts.map(
    (_, i) => OTHER_PLOTS[scenario.ownPlots ? i : 0]!,
  );
  const charts = scenario.charts.map((config, i) =>
    createSteppedChart(base[i]!, {
      outputs,
      constraints: config.constraints,
    }),
  );
  const world: World = {
    charts,
    outputs,
    base,
    other,
    slots: charts.map(() => ({ pan: "idle", pinch: "idle" })),
    pinchScale: charts.map(() => 1),
    seen: new Map(),
    snapping: false,
    hold: null,
    retargeted: false,
    lastWriter: -1,
    drain: null,
    exempt,
    removed: [],
    glide: null,
  };
  // Settings are the step's input, as useChartViewport publishes them. Each
  // chart's effect sends MOUNT, in the order they mount.
  scenario.charts.forEach((config, i) => {
    charts[i]!.settings = toSettings(config.settings);
  });
  for (const chart of charts)
    step(world, chart, { type: "MOUNT" }, check, "mount");
  react(world, check, "mount");
  return world;
};

const fingers = (world: World) =>
  world.charts.some((chart) => chart.touches > 0);

const gesturing = (world: World) =>
  world.charts.some(
    (chart) => chart.model.active.pan || chart.model.active.pinch,
  );

/** Apply one op; returns the events it sent (none when it does not apply). */
const apply = (world: World, op: Op, check: Check, where: string) => {
  const chart = "c" in op ? world.charts[op.c % world.charts.length]! : null;
  const index = chart ? world.charts.indexOf(chart) : -1;
  const slots = index >= 0 ? world.slots[index]! : null;
  const sent: ViewportEvent[] = [];
  const go = (event: ViewportEvent) => {
    sent.push(event);
    send(world, chart!, event, check, where);
  };
  switch (op.kind) {
    case "down":
      if (slots![op.g] !== "idle") break;
      slots![op.g] = "down";
      go({ type: "INTERRUPT" });
      break;
    case "start":
      if (slots![op.g] !== "down") break;
      slots![op.g] = "active";
      if (op.g === "pan") go({ type: "PAN_START" });
      else {
        world.pinchScale[index] = 1;
        go({ type: "PINCH_START", focalX: op.fx, focalY: op.fy });
      }
      break;
    case "pan":
      if (slots!.pan !== "active") break;
      go({ type: "PAN_CHANGE", dx: op.dx, dy: op.dy, dims: op.dims });
      break;
    case "pinch": {
      if (slots!.pinch !== "active") break;
      const scale = world.pinchScale[index]! * op.factor;
      world.pinchScale[index] = scale;
      go({
        type: "PINCH_CHANGE",
        scale,
        focalX: op.fx,
        focalY: op.fy,
        dims: op.dims,
      });
      break;
    }
    case "end":
      if (slots![op.g] !== "active") break;
      slots![op.g] = "ended";
      go(
        op.g === "pan"
          ? { type: "PAN_END", vx: op.vx, vy: op.vy }
          : { type: "PINCH_END" },
      );
      break;
    case "lift":
      if (slots![op.g] === "idle") break;
      if (slots![op.g] === "active") {
        go(
          op.g === "pan"
            ? { type: "PAN_END", vx: 0, vy: 0 }
            : { type: "PINCH_END" },
        );
      }
      slots![op.g] = "idle";
      go({ type: "CANCEL", gesture: op.g });
      break;
    case "tap":
      if (slots!.pan !== "idle") break;
      go({ type: "INTERRUPT" });
      go({ type: "CANCEL", gesture: "pan" });
      break;
    case "frames":
      for (let i = 0; i < op.n; i++) {
        const dt =
          op.dt === "uneven"
            ? UNEVEN_DT[i % UNEVEN_DT.length]!
            : op.dt ?? FRAME.dt;
        const frame = { type: "SETTLE_FRAME", dt } as const;
        // A frame's callbacks run before its reactions (Reanimated): the
        // state's one settle loop takes its frame, then the charts react.
        if (modelOf(world).phase === "settling") {
          sent.push(frame);
          step(world, world.charts[0]!, frame, check, where);
        }
        react(world, check, where);
      }
      break;
    case "setWindow":
      go({
        type: "SET_WINDOW",
        window: op.window,
        duration: op.animated ? 300 : 0,
      });
      break;
    case "reset":
      go({ type: "RESET", duration: op.animated ? 300 : 0 });
      break;
    case "constraints": {
      // One commit publishes every chart's constraints, or one chart's.
      const targets = op.one ? [chart!] : world.charts;
      for (const each of targets) each.constraints = op.constraints;
      react(world, check, where);
      break;
    }
    case "settings": {
      // One commit publishes every chart's settings, or one chart's. The
      // reaction of each chart they change steps it, so the step that
      // applies them does nothing else (no jump′).
      const targets = op.one ? [chart!] : world.charts;
      for (const each of targets) each.settings = toSettings(op.settings);
      react(world, check, where);
      break;
    }
    case "unmount": {
      // One chart of a pair unmounts; the other goes on alone.
      if (world.charts.length < 2) break;
      sent.push({ type: "UNMOUNT" });
      step(world, chart!, { type: "UNMOUNT" }, check, where);
      // The frame after: the charts left take over.
      if (runViewportHandOver(chart!)) world.lastWriter = -1;
      world.charts.splice(index, 1);
      world.removed.push(chart!);
      world.base.splice(index, 1);
      world.other.splice(index, 1);
      world.slots.splice(index, 1);
      world.pinchScale.splice(index, 1);
      world.seen.delete(chart!);
      world.hold = null;
      if (world.lastWriter === index) world.lastWriter = -1;
      else if (world.lastWriter > index) world.lastWriter -= 1;
      react(world, check, where);
      break;
    }
    case "layout": {
      // A resize reaches every chart. Staggered, each chart's reaction can
      // run with its old layout.
      const targets = op.to === "unmeasured" ? [chart!] : [...world.charts];
      for (const each of targets) {
        const i = world.charts.indexOf(each);
        const to =
          op.to === "unmeasured"
            ? UNMEASURED
            : op.to === "base"
              ? world.base[i]!
              : world.other[i]!;
        const previous = groupOf(world);
        const wasMeasured = measured(each);
        each.layout = { ...to };
        step(world, each, null, check, where);
        // J7: a layout change of the reference chart between measured plots
        // keeps the window.
        const now = groupOf(world);
        if (
          wasMeasured &&
          measured(each) &&
          previous.reference === each.id &&
          now.reference === each.id
        ) {
          check(
            "J7",
            sameWindow(previous.model.window, now.model.window),
            () =>
              `${where}: chart ${i} ${json(previous.model.window)} → ${json(
                now.model.window,
              )}`,
          );
        }
        if (op.staggered) react(world, check, where);
      }
      react(world, check, where);
      break;
    }
    case "external":
      world.lastWriter = -1;
      world.snapping = false;
      world.outputs.matrix.value = matrixFromWindow(op.window, world.base[0]!);
      react(world, check, where);
      break;
    case "externalStream":
      for (const window of op.windows) {
        world.lastWriter = -1;
        world.snapping = false;
        world.outputs.matrix.value = matrixFromWindow(window, world.base[0]!);
        react(world, check, where);
        if (modelOf(world).phase === "settling") {
          sent.push(FRAME);
          step(world, world.charts[0]!, FRAME, check, where);
        }
        react(world, check, where);
      }
      break;
    case "swap": {
      // The hook's effect cleans up and sets up again, back to back, so no
      // reaction runs between them; the chart goes on in its place.
      const shown = world.charts.map((each) =>
        measured(each) ? shownWindow(world, each) : null,
      );
      sent.push({ type: "UNMOUNT" });
      step(world, chart!, { type: "UNMOUNT" }, check, where);
      // No jump′ guards the survivors from before UNMOUNT, and the
      // swapped chart from its own UNMOUNT on.
      const swapped = world.charts.indexOf(chart!);
      shown[swapped] = measured(chart!) ? shownWindow(world, chart!) : null;
      go({ type: "MOUNT" });
      world.charts.forEach((each, i) => {
        const was = shown[i];
        if (!was || !measured(each)) return;
        const now = shownWindow(world, each);
        check(
          "no jump′",
          sameWindow(was, now),
          () =>
            `${where}: UNMOUNT, MOUNT: chart ${i} shown ${json(was)} → ${json(
              now,
            )}`,
        );
      });
      break;
    }
    case "remountAll": {
      const all = [...world.charts];
      const plots = all.map((each, i) =>
        measured(each) ? { ...each.layout } : world.base[i]!,
      );
      for (const each of all) {
        sent.push({ type: "UNMOUNT" });
        step(world, each, { type: "UNMOUNT" }, check, where);
      }
      // The frame after: no chart is left, and the state has no plot.
      runViewportHandOver(all[0]!);
      check(
        "J14",
        all[0]!.plot.value === null,
        () => `${where}: a state without charts keeps a plot`,
      );
      world.slots.forEach((each) => {
        each.pan = "idle";
        each.pinch = "idle";
      });
      world.pinchScale.fill(1);
      world.seen.clear();
      world.hold = null;
      world.lastWriter = -1;
      // New charts mount without a plot, in the same order.
      for (const each of all) {
        each.layout = { ...UNMEASURED };
        each.appliedLayout = null;
        sent.push({ type: "MOUNT" });
        step(world, each, { type: "MOUNT" }, check, where);
      }
      react(world, check, where);
      const order = all.map((_, i) => i);
      const firstIndex = op.first % all.length;
      order.splice(firstIndex, 1);
      order.unshift(firstIndex);
      for (const i of order) {
        all[i]!.layout = { ...plots[i]! };
        step(world, all[i]!, null, check, where);
        react(world, check, where);
      }
      break;
    }
    case "late": {
      const gone = world.removed[world.removed.length - 1];
      if (!gone) break;
      const event = LATE_EVENTS[op.event];
      sent.push(event);
      const model = gone.model;
      const matrix = world.outputs.matrix.value;
      const state = {
        phase: world.outputs.phase.value,
        pan: world.outputs.panActive.value,
        pinch: world.outputs.zoomActive.value,
        window: world.outputs.window.value,
      };
      const write = runViewportStep(gone, event);
      const outputs = world.outputs;
      // A settle's frames come from the state's loop, which outlives the
      // chart, so they step a running settle as any frame does.
      const frame =
        event.type === "SETTLE_FRAME" || event.type === "SETTLE_END";
      check(
        "J11 detached",
        (frame && model.settle !== null) ||
          (gone.model === model &&
            !write &&
            outputs.matrix.value === matrix &&
            outputs.phase.value === state.phase &&
            outputs.panActive.value === state.pan &&
            outputs.zoomActive.value === state.pinch &&
            outputs.window.value === state.window),
        () =>
          `${where}: ${event.type} after UNMOUNT: model ${json(
            gone.model === model ? "kept" : gone.model,
          )}, wrote ${json(write ?? null)}, phase ${outputs.phase.value}`,
      );
      react(world, check, where);
      break;
    }
    case "stray": {
      // The stray orders: PAN_CHANGE before PAN_START and PAN_END without a
      // start (both after onBegin), CANCEL without INTERRUPT, SETTLE_END.
      const stray =
        op.event === "PAN_CHANGE" || op.event === "PAN_END"
          ? slots!.pan === "down"
          : op.event === "CANCEL"
            ? slots!.pan === "idle"
            : true;
      if (!stray) break;
      const events: Record<StrayEvent, ViewportEvent> = {
        PAN_CHANGE: LATE_EVENTS.PAN_CHANGE,
        PAN_END: LATE_EVENTS.PAN_END,
        CANCEL: LATE_EVENTS.CANCEL,
        SETTLE_END: { type: "SETTLE_END" },
      };
      if (op.event === "PAN_END") slots!.pan = "ended";
      go(events[op.event]);
      break;
    }
  }
  return sent;
};

/**
 * Run a scenario, checking `only` (or every property) after each op.
 * `observe` sees the world after each op's checks.
 */
const runScenario = (
  scenario: Scenario,
  only: Property | null,
  exempt: ReadonlySet<KnownLimit> = KNOWN_LIMITS,
  observe?: (world: World, op: number) => void,
) => {
  const check = checker(only);
  const world = createWorld(scenario, check, exempt);
  scenario.ops.forEach((op, i) => {
    const where = `op ${i} ${json(op)}`;
    // An unmounted chart is gone: nothing is checked on it after the op.
    const chart =
      "c" in op && op.kind !== "unmount"
        ? world.charts[op.c % world.charts.length]!
        : null;
    const before = world.charts.map((each) => ({
      chart: each,
      shown: measured(each) ? shownWindow(world, each) : null,
      model: each.model,
      layout: { ...each.layout },
      applied: each.applied,
      wasMeasured: measured(each),
      pending: groupOf(world).shown !== modelOf(world).window,
      reference: groupOf(world).reference,
    }));
    const matrixBefore = world.outputs.matrix.value;
    const fingersBefore = fingers(world);
    const stateBefore = {
      window: world.outputs.window.value,
      model: modelOf(world),
    };
    const sent = apply(world, op, check, where);
    if (
      sent.length === 0 &&
      op.kind !== "constraints" &&
      op.kind !== "settings" &&
      op.kind !== "layout" &&
      op.kind !== "external" &&
      op.kind !== "externalStream"
    ) {
      observe?.(world, i);
      return;
    }
    checkAfterOp(
      world,
      op,
      chart,
      before,
      matrixBefore,
      fingersBefore,
      sent,
      check,
      where,
      stateBefore,
    );
    observe?.(world, i);
  });
  // Lift every finger, measure every plot again, let every settle run out,
  // then check the rest state (J9, then J3 and J10 at rest).
  const drain: Drain = { frame: 0, starts: 0, deadline: null };
  const settleAtDrain = modelOf(world).settle;
  const decelerationAtDrain = modelOf(world).settings.momentum.deceleration;
  if (settleAtDrain !== null) {
    drain.deadline = settleFrames(settleAtDrain, decelerationAtDrain);
  }
  world.drain = drain;
  world.slots.forEach((slots, c) => {
    for (const g of ["pan", "pinch"] as const) {
      if (slots[g] !== "idle")
        apply(world, { kind: "lift", c, g }, check, "drain");
    }
  });
  // The finger hold holds through the lift and ends with it.
  if (world.hold) {
    const held = world.hold;
    const plot = world.charts[0]!.model.layout;
    check(
      "finger hold",
      sameViewportMatrix(held, world.outputs.matrix.value, plot),
      () =>
        `drain lift: held ${json(windowFromMatrix(held, plot))} → ${json(
          windowFromMatrix(world.outputs.matrix.value, plot),
        )}`,
    );
    world.hold = null;
  }
  if (!world.charts.every(measured)) {
    apply(world, { kind: "layout", c: 0, to: "base" }, check, "drain");
    // The plot that came back may be the reference again: a glide's
    // velocity is then in that plot's pixels, so its bound starts here,
    // with the deceleration the glide had when the drain began.
    const glide = modelOf(world).settle;
    if (glide?.kind === "momentum" && settleAtDrain?.kind === "momentum") {
      drain.deadline = settleFrames(glide, decelerationAtDrain);
    }
  }
  const settling = () =>
    modelOf(world).phase !== "idle" || modelOf(world).settle !== null;
  while (settling() && drain.frame < DRAIN_FRAMES) {
    drain.frame += 1;
    apply(world, { kind: "frames", n: 1 }, check, "drain");
    const { settle } = modelOf(world);
    const deadline = drain.deadline;
    if (settle !== null && deadline !== null) {
      check(
        "J9",
        drain.frame < deadline,
        () =>
          `drain frame ${drain.frame}: the ${
            settle.kind
          } settle passed its bound (frame ${deadline}): ${json(settle)}`,
      );
    }
  }
  world.charts.forEach((each, i) => {
    check(
      "J9",
      each.model.phase === "idle" &&
        each.model.settle === null &&
        !hasOver(each.model) &&
        each.touches === 0 &&
        world.slots[i]!.pan === "idle" &&
        world.slots[i]!.pinch === "idle",
      () =>
        `drain frame ${drain.frame}: chart ${i} not at rest: phase ${each.model.phase}, settle ${json(
          each.model.settle,
        )}, over ${json(each.model.over)}, touches ${each.touches}`,
    );
  });
  checkAfterOp(
    world,
    { kind: "frames", n: 0 },
    null,
    [],
    world.outputs.matrix.value,
    false,
    [],
    check,
    "drain",
    { window: world.outputs.window.value, model: modelOf(world) },
  );
  return world;
};

const checkAfterOp = (
  world: World,
  op: Op,
  chart: SteppedChart | null,
  before: {
    chart: SteppedChart;
    shown: ViewportWindow | null;
    model: ViewportModel;
    layout: ViewportLayout;
    applied: Matrix4 | null;
    wasMeasured: boolean;
    pending: boolean;
    reference: string | null;
  }[],
  matrixBefore: Matrix4,
  fingersBefore: boolean,
  sent: ViewportEvent[],
  check: Check,
  where: string,
  /** The window output and the state's model before the op. */
  stateBefore: { window: ViewportWindow; model: ViewportModel },
) => {
  const { charts, outputs } = world;

  // J1′ on the outputs: they mirror the one model.
  const one = modelOf(world);
  const anyPan = one.active.pan;
  const anyPinch = one.active.pinch;
  const phase = one.phase;
  check(
    "J1′",
    outputs.phase.value === phase &&
      outputs.panActive.value === anyPan &&
      outputs.zoomActive.value === anyPinch,
    () =>
      `${where}: outputs ${outputs.phase.value} pan ${outputs.panActive.value} pinch ${outputs.zoomActive.value}, models ${phase} ${anyPan} ${anyPinch}`,
  );

  // The reference chart, found from the charts alone: the first chart, in
  // mount order, with a measured plot.
  const reference = charts.find(measured);
  const first = charts[0]!;

  // J4 after the reactions: the model runs on the reference plot with the
  // first chart's constraints, the matrix shows the model's window on it,
  // and the window output is the model's. Without a measured plot the model
  // takes new constraints only when a plot is measured.
  if (reference) {
    check(
      "J4",
      sameConstraints(one.constraints, first.constraints),
      () =>
        `${where}: constraints ${json(one.constraints)}, first chart's ${json(
          first.constraints,
        )}`,
    );
    check(
      "J4",
      sameLayout(one.layout, reference.layout),
      () =>
        `${where}: model layout ${json(one.layout)}, chart ${charts.indexOf(
          reference,
        )}'s ${json(reference.layout)}`,
    );
    check(
      "J4",
      sameViewportMatrix(
        outputs.matrix.value,
        matrixFromWindow(one.window, reference.layout),
        reference.layout,
      ),
      () =>
        `${where}: window ${json(one.window)} vs shown ${json(
          shownWindow(world, reference),
        )}`,
    );
    check(
      "J4",
      sameWindow(outputs.window.value, one.window),
      () => `${where}: window output ${json(outputs.window.value)}`,
    );
  }

  // J14: every chart with a plot draws the window output on its own plot,
  // and the state's plot is the reference chart's. The expected matrices
  // come from the window and the charts' layouts alone.
  if (reference) {
    const plot = first.plot.value;
    check(
      "J14",
      plot !== null && sameLayout(plot, reference.layout),
      () =>
        `${where}: the state's plot ${json(plot)}, chart ${charts.indexOf(
          reference,
        )}'s ${json(reference.layout)}`,
    );
  }
  charts.forEach((each, i) => {
    if (!measured(each)) return;
    const expected = matrixFromWindow(outputs.window.value, each.layout);
    check(
      "J14",
      sameViewportMatrix(each.matrix, expected, each.layout),
      () =>
        `${where}: chart ${i} draws ${json(
          windowFromMatrix(each.matrix, each.layout),
        )}, the window is ${json(outputs.window.value)}`,
    );
  });

  // No jump: the shown window holds on INTERRUPT, a CANCEL alone, a
  // gesture's start, the same layout again, and a plot measured again.
  // A window a stop pulled inside the constraints while the plot was
  // unmeasured is written when it is measured again.
  if (chart) {
    const index = charts.indexOf(chart);
    const prior = before[index]!;
    const measuredAgain =
      op.kind === "layout" && !prior.wasMeasured && measured(chart);
    const pulledInside = prior.pending && !hasOver(prior.model);
    // An external write or a constraints change made while the plot was
    // unmeasured lands now, as it would have landed at once on a measured
    // plot.
    // A resize reaches both charts: the one stepped first keeps its window
    // for its new plot and writes (J7), and that write lands on a plot
    // measured again as an external one does.
    const anotherWrote =
      op.kind === "layout" &&
      op.to !== "unmeasured" &&
      world.lastWriter !== -1 &&
      world.lastWriter !== index &&
      !sameViewportMatrix(matrixBefore, outputs.matrix.value, chart.layout);
    const externalLands =
      anotherWrote ||
      prior.applied === null ||
      !sameViewportMatrix(matrixBefore, prior.applied, prior.model.layout);
    const constraintsLand = !sameConstraints(
      prior.model.constraints,
      limitsOf(chart).constraints,
    );
    const holds =
      op.kind === "down" ||
      op.kind === "start" ||
      op.kind === "tap" ||
      (op.kind === "lift" && sent.length === 1) ||
      (op.kind === "layout" &&
        op.to === "base" &&
        prior.wasMeasured &&
        before.every((each, i) => sameLayout(each.layout, world.base[i]!))) ||
      (measuredAgain && !pulledInside && !externalLands && !constraintsLand);
    // A chart measured again keeps the window, also when it takes the
    // reference plot back from another chart: the matrix is written again
    // for its plot.
    if (holds && measured(chart)) {
      const was = prior.wasMeasured
        ? prior.shown!
        : windowFromMatrix(matrixBefore, prior.model.layout);
      check(
        "no jump",
        sameWindow(was, shownWindow(world, chart)),
        () =>
          `${where}: shown ${json(was)} → ${json(shownWindow(world, chart))}`,
      );
    }
  }

  const holdsShown = (
    prior: (typeof before)[number],
    what: string,
    property: Property = "no jump",
  ) => {
    if (!prior.wasMeasured || !measured(prior.chart)) return;
    check(
      property,
      sameWindow(prior.shown!, shownWindow(world, prior.chart)),
      () =>
        `${where}: ${what}: chart ${charts.indexOf(prior.chart)} shown ${json(
          prior.shown,
        )} → ${json(shownWindow(world, prior.chart))}`,
    );
  };

  // A chart whose shared limits change (the first chart left) applies them
  // and may move: at rest, and under a gesture that holds no overshoot, as
  // a constraints change does. J3 at rest checks where it lands.
  const newLimitsApply = (prior: (typeof before)[number]) =>
    (prior.model.phase === "idle" ||
      prior.model.phase === "gesturing" ||
      prior.model.settle?.kind === "adopt") &&
    !hasOver(prior.model) &&
    (!sameConstraints(prior.model.constraints, prior.chart.model.constraints) ||
      prior.model.settings.overscroll !==
        prior.chart.model.settings.overscroll);

  // CONSTRAINTS while a chart eases or glides holds the shown window.
  if (op.kind === "constraints") {
    const moving = before.findIndex(
      (prior) =>
        prior.model.settle?.kind === "ease" ||
        prior.model.settle?.kind === "momentum",
    );
    if (moving !== -1) {
      for (const prior of before)
        holdsShown(prior, "constraints while settling");
    }
  }

  // The chart left by an unmount keeps the window it shows.
  if (op.kind === "unmount") {
    const gone = before.find((prior) => !charts.includes(prior.chart));
    const overshoot =
      gone !== undefined &&
      (hasOver(gone.model) ||
        !isConstrained(gone.model.window, gone.model.constraints));
    if (
      gone &&
      !(world.exempt.has("unmount during spring-back") && overshoot)
    ) {
      for (const prior of before) {
        if (prior !== gone && !newLimitsApply(prior)) {
          holdsShown(prior, "unmount of its partner");
        }
      }
    }
  }

  // J7′: a plot change, or a change of the reference chart, keeps the
  // window. New shared limits in the same step may move it.
  const keepsWindow = (what: string, property: Property = "J7′") =>
    check(
      property,
      sameWindow(stateBefore.window, outputs.window.value),
      () =>
        `${where}: ${what}: window ${json(stateBefore.window)} → ${json(
          outputs.window.value,
        )}`,
    );
  const referenceBefore = before.find((prior) => prior.wasMeasured);
  if (op.kind === "layout") {
    const betweenPlots = before.every(
      (prior) => prior.wasMeasured && measured(prior.chart),
    );
    const handsOver =
      op.to === "unmeasured" &&
      referenceBefore !== undefined &&
      reference !== undefined &&
      referenceBefore.chart !== reference;
    if (betweenPlots) keepsWindow("a resize");
    if (handsOver) keepsWindow("the reference chart lost its plot");
  }
  if (op.kind === "unmount") {
    const gone = before.find((prior) => !charts.includes(prior.chart));
    const overshoot =
      gone !== undefined &&
      (hasOver(gone.model) ||
        !isConstrained(gone.model.window, gone.model.constraints));
    // A snap glide that stops because no chart with a plot is left rests
    // on the lattice, so that unmount may move the window.
    const { settle: settleBefore, settings: settingsBefore } =
      stateBefore.model;
    const stopsSnapGlide =
      settleBefore?.kind === "momentum" &&
      (settingsBefore.snap.x !== null || settingsBefore.snap.y !== null) &&
      reference === undefined;
    if (
      gone &&
      !(world.exempt.has("unmount during spring-back") && overshoot) &&
      !before.some((prior) => prior !== gone && newLimitsApply(prior)) &&
      !stopsSnapGlide
    ) {
      keepsWindow("unmount");
    }
  }
  // A swap ends the swapped chart's own gesture, settle and held overshoot
  // (its UNMOUNT), so the window holds for a still state, and always for
  // another chart with a plot.
  const still =
    stateBefore.model.settle === null &&
    !hasOver(stateBefore.model) &&
    !before.some((prior) => prior.pending);
  if (
    op.kind === "swap" &&
    (still ||
      before.some(
        (prior) =>
          prior.chart !== chart && prior.wasMeasured && measured(prior.chart),
      ))
  ) {
    keepsWindow("swap");
  }

  // J16: every chart unmounted and the charts mounted again. With the same
  // limits the window is the one before, whichever chart is measured first.
  if (op.kind === "remountAll") {
    const sameLimits =
      sameConstraints(stateBefore.model.constraints, one.constraints) &&
      stateBefore.model.settings.overscroll === one.settings.overscroll;
    // A settle or a held overshoot ends with the charts; a window that
    // waits for a plot lands at the first one.
    // Without a plot an outside write is not read yet: it lands after.
    if (sameLimits && still && referenceBefore !== undefined) {
      keepsWindow(`remount, chart ${op.first} first`, "J16");
    }
  }

  // J17: a glide across a change of the reference chart keeps its speed as
  // a fraction of the plot, per axis.
  if (
    (op.kind === "unmount" || op.kind === "layout" || op.kind === "swap") &&
    referenceBefore !== undefined &&
    reference !== undefined &&
    referenceBefore.chart !== reference
  ) {
    const was = stateBefore.model;
    const glideBefore = was.settle;
    const glide = one.settle;
    if (
      glideBefore?.kind === "momentum" &&
      glide?.kind === "momentum" &&
      sameConstraints(was.constraints, one.constraints) &&
      was.settings.overscroll === one.settings.overscroll
    ) {
      check(
        "J17",
        close(glideBefore.vx / was.layout.width, glide.vx / one.layout.width) &&
          close(
            glideBefore.vy / was.layout.height,
            glide.vy / one.layout.height,
          ),
        () =>
          `${where}: glide ${glideBefore.vx}, ${glideBefore.vy} px/ms on ${json(
            was.layout,
          )} → ${glide.vx}, ${glide.vy} on ${json(one.layout)}`,
      );
    }
  }

  // No jump′.
  if (op.kind === "settings") {
    for (const prior of before) holdsShown(prior, "settings", "no jump′");
  }
  if (
    op.kind === "constraints" &&
    before.some((prior) => hasOver(prior.model))
  ) {
    for (const prior of before) {
      holdsShown(prior, "constraints while a chart holds", "no jump′");
    }
  }
  if (op.kind === "swap") {
    for (const prior of before) {
      if (prior.chart !== chart) {
        holdsShown(prior, "swap of another chart", "no jump′");
      }
    }
  }
  // The first PAN_CHANGE / PINCH_CHANGE after a hold (and every one while
  // it lasts) moves the window by no more than the gesture's own delta or
  // zoom.
  const change = sent.find(
    (
      event,
    ): event is Extract<
      ViewportEvent,
      { type: "PAN_CHANGE" | "PINCH_CHANGE" }
    > => event.type === "PAN_CHANGE" || event.type === "PINCH_CHANGE",
  );
  if (chart && change) {
    const prior = before[charts.indexOf(chart)]!;
    if (hasOver(prior.model) && prior.wasMeasured && measured(chart)) {
      const was = prior.shown!;
      const now = shownWindow(world, chart);
      const layout = prior.model.layout;
      for (const key of ["x", "y"] as const) {
        const span = was[key][1] - was[key][0];
        const size = key === "x" ? layout.width : layout.height;
        let bound: number;
        if (change.type === "PAN_CHANGE") {
          bound = change.dims[key]
            ? (Math.abs(key === "x" ? change.dx : change.dy) * span) / size
            : 0;
        } else {
          const factor =
            change.scale /
            (prior.model.pinchScale > 0 ? prior.model.pinchScale : 1);
          const focal =
            key === "x"
              ? (change.focalX - layout.left) / layout.width
              : (change.focalY - layout.top) / layout.height;
          const point = was[key][0] + focal * span;
          bound = change.dims[key]
            ? Math.max(
                Math.abs(was[key][0] - point),
                Math.abs(was[key][1] - point),
              ) * Math.abs(1 - 1 / factor)
            : 0;
        }
        const moved = Math.max(
          Math.abs(now[key][0] - was[key][0]),
          Math.abs(now[key][1] - was[key][1]),
        );
        check(
          "no jump′",
          moved <= bound + TOLERANCE * Math.max(1, span),
          () =>
            `${where}: ${change.type} after a hold moved ${key} by ${moved}, bound ${bound}: ${json(
              was,
            )} → ${json(now)}`,
        );
      }
    }
  }

  // The finger hold: from a finger landing with no gesture running until
  // its lift, the shared window holds (frames and the lift included), unless
  // a programmatic, external, constraint, layout or settings change moves
  // it.
  if (charts.length >= 2) {
    // A plot that is not measured has no area to touch: the chart ignores
    // its finger, so the finger hold does not apply to it.
    const landed =
      (op.kind === "down" || op.kind === "tap") &&
      !fingersBefore &&
      chart !== null &&
      measured(chart);
    if (landed && !gesturing(world)) world.hold = matrixBefore;
    if (world.hold) {
      if (
        op.kind === "frames" ||
        op.kind === "down" ||
        op.kind === "tap" ||
        (op.kind === "lift" && sent.length === 1)
      ) {
        const held = world.hold;
        const plot = charts[0]!.model.layout;
        check(
          "finger hold",
          sameViewportMatrix(held, outputs.matrix.value, plot),
          () => {
            const layout = charts[0]!.model.layout;
            return `${where}: held ${json(
              windowFromMatrix(held, layout),
            )} → ${json(windowFromMatrix(outputs.matrix.value, layout))}`;
          },
        );
      } else {
        world.hold = null;
      }
      if (!fingers(world) || gesturing(world)) world.hold = null;
    }
  }

  // J3 at full rest: no finger, no settle, every plot measured.
  const atRest =
    !fingers(world) &&
    charts.every(
      (each) =>
        measured(each) &&
        each.model.phase === "idle" &&
        world.slots[charts.indexOf(each)]!.pan === "idle" &&
        world.slots[charts.indexOf(each)]!.pinch === "idle",
    );
  if (atRest) {
    for (const each of charts) {
      check(
        "J3 and J10 at rest",
        isConstrained(shownWindow(world, each), first.constraints),
        () =>
          `${where}: chart ${charts.indexOf(each)} shows ${json(
            shownWindow(world, each),
          )} outside ${json(first.constraints)}`,
      );
    }
    for (const each of charts) {
      check(
        "J3 and J10 at rest",
        isConstrained(each.model.window, each.model.constraints),
        () =>
          `${where}: chart ${charts.indexOf(each)} rests at ${json(
            each.model.window,
          )} outside ${json(each.model.constraints)}${
            hasOver(each.model) ? ` (over ${json(each.model.over)})` : ""
          }`,
      );
    }
  }
};

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const LATTICE_A = [0, 0.25, 0.5, 0.75, 1];
const LATTICE_B = [-0.5, 0, 0.5, 1, 1.5, 2];

const boundsArb = fc.constantFrom<[number, number] | null>(
  null,
  [0, 1],
  [0, 2],
  [0, 0.6],
  [0.2, 1],
  [-0.5, 1.5],
);

const axisArb: fc.Arbitrary<ViewportAxisConstraint> = fc
  .record({
    bounds: boundsArb,
    minSpan: fc.constantFrom(0, 0.1, 0.3),
    maxSpan: fc.constantFrom(Infinity, 1, 2),
  })
  .map(({ bounds, minSpan, maxSpan }) => ({ bounds, minSpan, maxSpan }));

const constraintsArb: fc.Arbitrary<ViewportConstraints> = fc.record({
  x: axisArb,
  y: axisArb,
});

const settingsArb: fc.Arbitrary<Settings> = fc.record({
  overscroll: fc.constantFrom("clamp" as const, "rubberBand" as const),
  momentum: fc.boolean(),
  snapX: fc.constantFrom(null, LATTICE_A, LATTICE_B),
  snapY: fc.constantFrom(null, LATTICE_A),
  pan: fc.constantFrom(
    "xy" as const,
    "xy" as const,
    "x" as const,
    "y" as const,
  ),
  deceleration: fc.constantFrom(0.998, 0.998, 0.99, 0.95),
});

const spanArb: fc.Arbitrary<ViewportSpan> = fc
  .record({
    start: fc.double({ min: -0.5, max: 1.5, noNaN: true }),
    size: fc.double({ min: 0.1, max: 1.5, noNaN: true }),
  })
  .map(({ start, size }) => [start, start + size]);

const windowArb: fc.Arbitrary<ViewportWindow> = fc.record({
  x: spanArb,
  y: spanArb,
});

const dimsArb = fc.constantFrom<ViewportDimensions>(
  { x: true, y: true },
  { x: true, y: false },
  { x: false, y: true },
);
const chartArb = fc.integer({ min: 0, max: 1 });
const gestureArb = fc.constantFrom<Gesture>("pan", "pan", "pinch");
const focalArb = fc.integer({ min: 0, max: 600 });
const velocityArb = fc.constantFrom(0, 0, 300, -300, 1500, -1500, 3000);

const opArb: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("down" as const),
      c: chartArb,
      g: gestureArb,
    }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("start" as const),
      c: chartArb,
      g: gestureArb,
      fx: focalArb,
      fy: focalArb,
    }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("pan" as const),
      c: chartArb,
      dx: fc.integer({ min: -400, max: 400 }),
      dy: fc.integer({ min: -300, max: 300 }),
      dims: dimsArb,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("pinch" as const),
      c: chartArb,
      factor: fc.constantFrom(0.5, 0.8, 1.25, 2, 3),
      fx: focalArb,
      fy: focalArb,
      dims: dimsArb,
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("end" as const),
      c: chartArb,
      g: gestureArb,
      vx: velocityArb,
      vy: velocityArb,
    }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("lift" as const),
      c: chartArb,
      g: gestureArb,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({ kind: fc.constant("tap" as const), c: chartArb }),
  },
  {
    weight: 6,
    arbitrary: fc.record({
      kind: fc.constant("frames" as const),
      n: fc.integer({ min: 1, max: 12 }),
      dt: fc.oneof(
        { weight: 6, arbitrary: fc.constant(16) },
        { weight: 1, arbitrary: fc.constantFrom(0, 1000) },
        { weight: 2, arbitrary: fc.integer({ min: 8, max: 33 }) },
        { weight: 2, arbitrary: fc.constant("uneven" as const) },
      ),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("setWindow" as const),
      c: chartArb,
      window: windowArb,
      animated: fc.boolean(),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("reset" as const),
      c: chartArb,
      animated: fc.boolean(),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("constraints" as const),
      c: chartArb,
      constraints: constraintsArb,
      one: fc.constantFrom(false, false, true),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("settings" as const),
      c: chartArb,
      settings: settingsArb,
      one: fc.constantFrom(false, false, true),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("layout" as const),
      c: chartArb,
      to: fc.constantFrom(
        "unmeasured" as const,
        "base" as const,
        "other" as const,
      ),
      staggered: fc.boolean(),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("external" as const),
      window: windowArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("externalStream" as const),
      windows: fc.array(windowArb, { minLength: 2, maxLength: 5 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("unmount" as const),
      c: chartArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("swap" as const),
      c: chartArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("remountAll" as const),
      first: chartArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("late" as const),
      event: fc.constantFrom<LateEvent>(
        "PAN_CHANGE",
        "PAN_END",
        "PINCH_CHANGE",
        "PINCH_END",
        "INTERRUPT",
        "CANCEL",
        "SETTLE_FRAME",
      ),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("stray" as const),
      c: chartArb,
      event: fc.constantFrom<StrayEvent>(
        "PAN_CHANGE",
        "PAN_END",
        "CANCEL",
        "SETTLE_END",
      ),
    }),
  },
);

const chartConfigArb = fc.record({
  constraints: constraintsArb,
  settings: settingsArb,
});

const scenarioArb: fc.Arbitrary<Scenario> = fc
  .record({
    count: fc.constantFrom(1, 1, 2, 2, 2),
    first: chartConfigArb,
    second: chartConfigArb,
    sameConstraints: fc.boolean(),
    sameOverscroll: fc.boolean(),
    samePlots: fc.boolean(),
    // About one scenario in four starts with a flick and, while it glides,
    // takes the plot or the chart away from the reference chart: random ops
    // alone seldom reach a change of the reference chart during a glide.
    glide: fc.oneof(
      { weight: 3, arbitrary: fc.constant(null) },
      {
        weight: 1,
        arbitrary: fc.record({
          c: chartArb,
          vx: fc.constantFrom(-3000, -1500, 1500, 3000),
          vy: fc.constantFrom(-1500, 0, 1500),
          frames: fc.integer({ min: 0, max: 3 }),
          leaves: fc.boolean(),
        }),
      },
    ),
    ops: fc.array(opArb, { minLength: 1, maxLength: 40 }),
  })
  .map(({ count: drawn, first, second, ops: random, glide, ...same }) => {
    const count = LONE ? 1 : drawn;
    const start: Op[] =
      glide === null || count < 2
        ? []
        : [
            {
              kind: "settings",
              c: 0,
              settings: { ...first.settings, momentum: true },
            },
            { kind: "down", c: glide.c, g: "pan" },
            { kind: "start", c: glide.c, g: "pan", fx: 0, fy: 0 },
            { kind: "end", c: glide.c, g: "pan", vx: glide.vx, vy: glide.vy },
            { kind: "lift", c: glide.c, g: "pan" },
            { kind: "frames", n: glide.frames },
            glide.leaves
              ? { kind: "unmount", c: 0 }
              : { kind: "layout", c: 0, to: "unmeasured" },
          ];
    const drawnOps = [...start, ...random];
    const ops = LONE
      ? drawnOps.filter(
          (op) =>
            op.kind !== "unmount" &&
            op.kind !== "swap" &&
            op.kind !== "late" &&
            op.kind !== "remountAll",
        )
      : drawnOps;
    // Each chart has its own props; the charts share the first chart's
    // limits. Equal props are drawn often too.
    const other = {
      constraints: same.sameConstraints
        ? first.constraints
        : second.constraints,
      settings: same.sameOverscroll
        ? { ...second.settings, overscroll: first.settings.overscroll }
        : second.settings,
    };
    return {
      charts: count > 1 ? [first, other] : [first],
      ownPlots: !same.samePlots,
      ops,
    };
  });

// ---------------------------------------------------------------------------
// Seeded examples
// ---------------------------------------------------------------------------

const FREE: ViewportAxisConstraint = {
  bounds: null,
  minSpan: 0,
  maxSpan: Infinity,
};
const xBounds = (lo: number, hi: number): ViewportConstraints => ({
  x: { bounds: [lo, hi], minSpan: 0, maxSpan: Infinity },
  y: FREE,
});
const CLAMP: Settings = {
  overscroll: "clamp",
  momentum: false,
  snapX: null,
  snapY: null,
  pan: "xy",
  deceleration: 0.998,
};
const RUBBER: Settings = { ...CLAMP, overscroll: "rubberBand" };
const ALL = { x: true, y: true };

const OVERSHOOT_THROUGH_LAYOUT_BLINK: Scenario = {
  charts: [
    { constraints: xBounds(0, 1), settings: { ...RUBBER, snapX: LATTICE_A } },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.5], y: [0, 1] },
      animated: false,
    },
    { kind: "frames", n: 5 },
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: 200, dy: 0, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: 0, vy: 0 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 2 },
    { kind: "layout", c: 0, to: "unmeasured" },
    { kind: "layout", c: 0, to: "base" },
  ],
};

const TAP_KEEPS_PARTNER_OVERSHOOT: Scenario = {
  charts: [
    { constraints: xBounds(0, 1), settings: RUBBER },
    { constraints: xBounds(0, 1), settings: RUBBER },
  ],
  ops: [
    { kind: "down", c: 0, g: "pinch" },
    { kind: "start", c: 0, g: "pinch", fx: 250, fy: 170 },
    { kind: "pinch", c: 0, factor: 2, fx: 250, fy: 170, dims: ALL },
    { kind: "end", c: 0, g: "pinch", vx: 0, vy: 0 },
    { kind: "lift", c: 0, g: "pinch" },
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: 400, dy: 0, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: 0, vy: 0 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 4 },
    { kind: "layout", c: 0, to: "unmeasured" },
    { kind: "tap", c: 1 },
  ],
};

/**
 * Found on a device: a rubber-band pan on the first chart, then clamp at
 * rest for both, then a pan on the second chart, which runs with the first
 * chart's overscroll.
 */
const OVERSCROLL_AT_REST: Scenario = {
  charts: [
    { constraints: xBounds(0, 1), settings: RUBBER },
    { constraints: xBounds(0, 1), settings: RUBBER },
  ],
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: 40, dy: 0, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: 0, vy: 0 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 30 },
    { kind: "settings", c: 0, settings: CLAMP },
    { kind: "down", c: 1, g: "pan" },
    { kind: "start", c: 1, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 1, dx: 40, dy: 0, dims: ALL },
  ],
};

const FINGER_ON_EASE_INTO_CONSTRAINTS: Scenario = {
  charts: [{ constraints: xBounds(0, 2), settings: CLAMP }],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.5], y: [0, 1] },
      animated: false,
    },
    {
      kind: "setWindow",
      c: 0,
      window: { x: [1, 1.5], y: [0, 1] },
      animated: true,
    },
    { kind: "frames", n: 5 },
    { kind: "constraints", c: 0, constraints: xBounds(0, 0.6) },
    { kind: "frames", n: 1 },
    { kind: "down", c: 0, g: "pan" },
  ],
};

/** A rubber band's spring-back on y rests x on its snap lattice (J10). */
const SPRING_BACK_SNAP: Scenario = {
  charts: [
    {
      constraints: {
        x: FREE,
        y: { bounds: [0, 2], minSpan: 0, maxSpan: Infinity },
      },
      settings: { ...RUBBER, snapX: [-0.5, 0, 0.5, 1, 1.5, 2] },
    },
  ],
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: -1, dy: 1, dims: ALL },
    { kind: "lift", c: 0, g: "pan" },
  ],
};

/** Two sharing charts adopt one window; one loses its plot (J1′). */
const DOUBLE_ADOPT: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 1,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: false,
    },
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: false,
    },
    { kind: "layout", c: 0, to: "unmeasured" },
    { kind: "frames", n: 1 },
  ],
};

// Seed 777001: chart 1 unmounts while both charts settle.
const UNMOUNT_WHILE_SETTLING: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: true,
    },
    { kind: "frames", n: 2 },
    {
      kind: "constraints",
      c: 0,
      constraints: {
        x: FREE,
        y: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
      },
    },
    { kind: "reset", c: 1, animated: true },
    { kind: "unmount", c: 1 },
  ],
};

// The default seed: a finger stops a clamp chart's ease on a window x
// cannot show resisted (no overshoot there).
const HOLD_PER_AXIS: Scenario = {
  charts: [
    {
      constraints: {
        x: FREE,
        y: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
      },
      settings: CLAMP,
    },
  ],
  ops: [
    { kind: "reset", c: 0, animated: true },
    {
      kind: "constraints",
      c: 0,
      constraints: {
        x: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
        y: { bounds: [0, 1], minSpan: 0, maxSpan: Infinity },
      },
    },
    { kind: "down", c: 0, g: "pan" },
  ],
};

// The default seed: the chart a window came from unmounts; the chart left
// rests outside its own bounds.
const REST_AFTER_UNMOUNT: Scenario = {
  charts: [
    { constraints: xBounds(0.2, 1), settings: RUBBER },
    { constraints: { x: FREE, y: FREE }, settings: RUBBER },
  ],
  ops: [
    { kind: "reset", c: 1, animated: false },
    { kind: "unmount", c: 1 },
    { kind: "pinch", c: 0, factor: 0.5, fx: 0, fy: 0, dims: ALL },
  ],
};

// Settings change while the plot is unmeasured mid spring-back; they apply when it is measured again (useChartViewport).
const SETTINGS_UNMEASURED: Scenario = {
  charts: [{ constraints: xBounds(0, 1), settings: RUBBER }],
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: 200, dy: 0, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: 0, vy: 0 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 1 },
    { kind: "layout", c: 0, to: "unmeasured" },
    { kind: "settings", c: 0, settings: CLAMP },
    { kind: "layout", c: 0, to: "base" },
  ],
};

// Seed 777001: a finger holds a window adopted from an outside write beyond
// its bounds, and the rubber band is turned off before the lift.
const SETTINGS_UNDER_FINGER: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: RUBBER },
    { constraints: { x: FREE, y: FREE }, settings: RUBBER },
  ],
  ops: [
    {
      kind: "constraints",
      c: 0,
      constraints: {
        x: FREE,
        y: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
      },
    },
    { kind: "external", window: { x: [0, 0.1], y: [0, 0.1] } },
    { kind: "down", c: 0, g: "pan" },
    { kind: "settings", c: 0, settings: CLAMP },
    { kind: "frames", n: 1 },
  ],
};

// The default seed, "settle frame": the old bounds pulled an animated move's
// frame off its path; the bounds then go away.
const EASE_OFF_PATH: Scenario = {
  charts: [{ constraints: xBounds(0, 0.6), settings: CLAMP }],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: true,
    },
    { kind: "frames", n: 1 },
    { kind: "constraints", c: 0, constraints: { x: FREE, y: FREE } },
  ],
};

// Known bugs, as fixed sequences. Each runs with no known limit exempt.
const NO_LIMITS: ReadonlySet<KnownLimit> = new Set();

const easeIntoNarrowBounds = (frames: number, to: ViewportWindow): Op[] => [
  {
    kind: "setWindow",
    c: 0,
    window: { x: [0, 0.5], y: [0, 1] },
    animated: false,
  },
  { kind: "setWindow", c: 0, window: to, animated: true },
  { kind: "frames", n: frames },
  { kind: "constraints", c: 0, constraints: xBounds(0, 0.6) },
];

// A clamp chart eases towards x [1.5, 2] and the bounds narrow
// to [0, 0.6]: a finger then holds a window a span or more past the bound.
const HELD_PAST_SPAN: Scenario = {
  charts: [{ constraints: xBounds(0, 2), settings: CLAMP }],
  ops: [
    ...easeIntoNarrowBounds(12, { x: [1.5, 2], y: [0, 1] }),
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
  ],
};

// Two clamp charts; the bounds narrow during an animated move.
const PAIR_EASE_INTO_NARROW_BOUNDS: Scenario = {
  charts: [
    { constraints: xBounds(0, 2), settings: CLAMP },
    { constraints: xBounds(0, 2), settings: CLAMP },
  ],
  ops: easeIntoNarrowBounds(5, { x: [1.5, 2], y: [0.5, 1] }),
};

// Seed 4242: two rubber-band charts; the bounds change during an
// animated move.
const RUBBER_PAIR_BOUNDS_DURING_EASE: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: RUBBER },
    { constraints: { x: FREE, y: FREE }, settings: RUBBER },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: true,
    },
    { kind: "constraints", c: 0, constraints: xBounds(0.2, 1) },
  ],
};

// Two rubber-band charts with different bounds props. They used
// to pull the window back and forth between their bounds.
const UNEQUAL_RUBBER_BOUNDS: Scenario = {
  charts: [
    { constraints: xBounds(0, 0.6), settings: RUBBER },
    { constraints: xBounds(0.4, 1), settings: RUBBER },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0.1, 0.6], y: [0, 1] },
      animated: false,
    },
  ],
};

// The first chart to mount unmounts at rest; the next chart's own limits
// apply.
const FIRST_LEAVES_AT_REST: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: xBounds(0, 0.6), settings: CLAMP },
  ],
  ownPlots: true,
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0.5, 0.9], y: [0, 1] },
      animated: false,
    },
    { kind: "unmount", c: 0 },
  ],
};

// Under a finger: the first chart unmounts while a pan runs on the
// next chart. The next chart's limits apply at once, as a constraints
// change does during a gesture that holds no overshoot.
const FIRST_LEAVES_DURING_A_PAN: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    {
      constraints: {
        x: FREE,
        y: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
      },
      settings: CLAMP,
    },
  ],
  ownPlots: true,
  ops: [
    { kind: "down", c: 1, g: "pan" },
    { kind: "start", c: 1, g: "pan", fx: 0, fy: 0 },
    { kind: "unmount", c: 0 },
  ],
};

// The first chart loses its plot, then a resize gives each chart another
// plot. The reference plot goes to the second chart and back; the window
// stays, and the matrix is written again for the first chart's new plot.
const FIRST_MEASURED_AGAIN_ON_ANOTHER_PLOT: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ownPlots: true,
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: false,
    },
    { kind: "layout", c: 0, to: "unmeasured", staggered: false },
    { kind: "layout", c: 0, to: "other", staggered: false },
  ],
};

// A chart unmounts during its pan.
const UNMOUNT_MID_PAN: Scenario = {
  charts: [
    {
      constraints: { x: FREE, y: FREE },
      settings: { ...RUBBER, momentum: true },
    },
    {
      constraints: { x: FREE, y: FREE },
      settings: { ...RUBBER, momentum: true },
    },
  ],
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: -50, dy: 0, dims: ALL },
    { kind: "unmount", c: 0 },
  ],
};

// Seed 1: two clamp charts rest at a bound and a resize
// reaches one of them first, each on a plot of its own. The charts share
// one window, so the reactions settle.
const STAGGERED_RESIZE_AT_BOUND: Scenario = {
  charts: [
    { constraints: xBounds(0.2, 1), settings: CLAMP },
    { constraints: xBounds(0.2, 1), settings: CLAMP },
  ],
  ownPlots: true,
  ops: [{ kind: "layout", c: 0, to: "other", staggered: true }],
};

// Seed 20261117 at 1000 runs: the second chart's own y zoom limit is tighter
// than the first chart's. It unmounts after an external write past that
// limit; its last step must use the shared limits, not its own.
const UNMOUNT_WITH_OWN_TIGHTER_LIMITS: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    {
      constraints: { x: FREE, y: { bounds: null, minSpan: 0, maxSpan: 1 } },
      settings: CLAMP,
    },
  ],
  ops: [
    {
      kind: "externalStream",
      windows: [
        { x: [0, 0.1], y: [0, 0.1] },
        { x: [0, 0.1], y: [0, 1.0000002000000001] },
      ],
    },
    { kind: "unmount", c: 1 },
    { kind: "pan", c: 0, dx: 0, dy: 0, dims: { x: true, y: true } },
  ],
};

// A swap (the chart's effect runs again) keeps the chart's place, so the
// first chart's limits stay the shared ones. A finger rests on the second
// chart; an external write outside the second chart's own bounds stays.
const SWAP_HANDS_ON_THE_LIMITS: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    {
      constraints: {
        x: FREE,
        y: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
      },
      settings: CLAMP,
    },
  ],
  ops: [
    { kind: "down", c: 1, g: "pan" },
    { kind: "external", window: { x: [0, 0.1], y: [0, 0.1] } },
    { kind: "swap", c: 0 },
  ],
};

// A swap right after a resize: the first chart keeps its place and its
// bounds stay the shared ones.
const SWAP_KEEPS_THE_FIRST_CHARTS_LIMITS: Scenario = {
  charts: [
    {
      constraints: { x: FREE, y: { ...FREE, bounds: [0, 0.6] } },
      settings: CLAMP,
    },
    {
      constraints: { x: FREE, y: { ...FREE, bounds: [0, 1] } },
      settings: CLAMP,
    },
  ],
  ops: [
    { kind: "layout", c: 0, to: "other", staggered: false },
    { kind: "swap", c: 0 },
  ],
};

// Seed 20261117 at 1000 runs: a lone chart eases toward a window and new
// bounds re-target the ease; a swap then ends the ease at UNMOUNT and the
// view jumps into the bounds there. No jump′ guards only the survivors at
// UNMOUNT, so the property holds the swapped chart from its own UNMOUNT on;
// the jump itself goes against easing into new constraints and is pinned
// below.
const SWAP_DURING_A_RETARGETED_EASE: Scenario = {
  charts: [{ constraints: { x: FREE, y: FREE }, settings: CLAMP }],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: true,
    },
    {
      kind: "constraints",
      c: 0,
      constraints: { x: FREE, y: { ...FREE, bounds: [0.2, 1] } },
      one: false,
    },
    { kind: "swap", c: 0 },
  ],
};

// The first chart's bounds are narrower than the window an animated move
// aims for, and a resize reaches the charts one at a time, each on a plot
// of its own. The charts share one window and one settle, so the reactions
// settle and the animated move goes on.
const RESIZE_DURING_A_PAIRS_EASE: Scenario = {
  charts: [
    { constraints: xBounds(0, 0.6), settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ownPlots: true,
  ops: [
    { kind: "layout", c: 1, to: "other", staggered: false },
    {
      kind: "setWindow",
      c: 0,
      window: { x: [-0.5, 1], y: [0, 1] },
      animated: true,
    },
    { kind: "layout", c: 1, to: "base", staggered: true },
  ],
};

const GLIDE: Settings = { ...CLAMP, momentum: true };

// One chart glides after a flick; an animated move on the other chart must
// still run to its target.
const MOVE_DURING_A_PARTNERS_GLIDE: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: GLIDE },
    { constraints: { x: FREE, y: FREE }, settings: GLIDE },
  ],
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: -50, dy: 0, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: -3000, vy: 0 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 2 },
    {
      kind: "setWindow",
      c: 1,
      window: { x: [0.5, 1], y: [0, 1] },
      animated: true,
    },
  ],
};

// One chart eases to a window; an animated reset on the other chart must
// still run to the identity window.
const RESET_DURING_A_PARTNERS_EASE: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [2, 3], y: [0, 1] },
      animated: true,
    },
    { kind: "frames", n: 2 },
    { kind: "reset", c: 1, animated: true },
  ],
};

// A resize reaches two charts one at a time: the view they share stays.
const STAGGERED_RESIZE_KEEPS_THE_VIEW: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ownPlots: true,
  ops: [
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: false,
    },
    { kind: "frames", n: 3 },
    { kind: "layout", c: 0, to: "other", staggered: true },
  ],
};

// Seed 20261117 at 1000 runs with the real frame order: one chart still
// waits out an immediate reset when the other starts an animated move, so
// both settle at once and the first one outlasts its bound.
const EASE_WHILE_A_PARTNER_WAITS: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ops: [
    { kind: "reset", c: 1, animated: false },
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.1], y: [0, 0.1] },
      animated: true,
    },
  ],
};

// The first chart's limits (a rubber band, x bounds, a y zoom limit) are
// shared. A finger rests on it while a write stream moves the view, then the
// other chart resets with an animation. The reset is an ease from inside the
// constraints: its frames stay inside the x bounds.
const RESET_BESIDE_A_HELD_PARTNER: Scenario = {
  charts: [
    {
      constraints: {
        x: { bounds: [0.2, 1], minSpan: 0, maxSpan: Infinity },
        y: { bounds: null, minSpan: 0.3, maxSpan: Infinity },
      },
      settings: RUBBER,
    },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ops: [
    { kind: "layout", c: 1, to: "other", staggered: false },
    { kind: "down", c: 0, g: "pan" },
    {
      kind: "externalStream",
      windows: [
        { x: [0, 0.1], y: [0, 0.1] },
        { x: [0, 0.1], y: [0, 0.1925] },
      ],
    },
    { kind: "reset", c: 1, animated: true },
    { kind: "frames", n: 1 },
  ],
};

// A swap leaves a pinch active on the fingers but not in the model; an
// animated move starts, and the pinch's next change arrives during it.
const CHANGE_DURING_A_SETTLE: Scenario = {
  charts: [{ constraints: { x: FREE, y: FREE }, settings: CLAMP }],
  ops: [
    { kind: "down", c: 0, g: "pinch" },
    { kind: "start", c: 0, g: "pinch", fx: 200, fy: 150 },
    { kind: "swap", c: 0 },
    {
      kind: "setWindow",
      c: 0,
      window: { x: [0, 0.5], y: [0, 0.5] },
      animated: true,
    },
    { kind: "pinch", c: 0, factor: 2, fx: 200, fy: 150, dims: ALL },
  ],
};

// The held window of HELD_PAST_SPAN (after 5 frames), then a pinch.
const PINCH_FROM_HELD: Scenario = {
  ...HELD_PAST_SPAN,
  ops: [
    ...easeIntoNarrowBounds(5, { x: [1.5, 2], y: [0, 1] }),
    { kind: "frames", n: 1 },
    { kind: "down", c: 0, g: "pinch" },
    { kind: "start", c: 0, g: "pinch", fx: 200, fy: 150 },
    { kind: "pinch", c: 0, factor: 1.01, fx: 200, fy: 150, dims: ALL },
  ],
};

/** The shown window of chart 0 after each op of a scenario. */
const shownAfterEachOp = (
  scenario: Scenario,
  only: Property | null,
): ViewportWindow[] => {
  const shown: ViewportWindow[] = [];
  runScenario(scenario, only, NO_LIMITS, (world, op) => {
    shown[op] = shownWindow(world, world.charts[0]!);
  });
  return shown;
};

/** Largest move of an edge of `axis` from `a` to `b`. */
const edgeMove = (a: ViewportWindow, b: ViewportWindow, axis: "x" | "y") =>
  Math.max(
    Math.abs(a[axis][0] - b[axis][0]),
    Math.abs(a[axis][1] - b[axis][1]),
  );

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

// Two free charts, each on a plot of its own: 400 × 300 at (50, 20) and
// 500 × 260 at (90, 30).
const OWN_PLOTS = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
  ],
  ownPlots: true,
} satisfies Omit<Scenario, "ops">;
const MOVED: Op = {
  kind: "setWindow",
  c: 0,
  window: { x: [0.2, 0.6], y: [0.1, 0.5] },
  animated: false,
};
/**
 * The matrix that shows x [0.2, 0.6] and y [0.1, 0.5] on a plot, worked out
 * by hand: a scale of 1 / 0.4 = 2.5, and the window's start drawn at the
 * plot's start, t = start − 2.5 · (start + fraction · size).
 */
const MOVED_ON_FIRST = { k: 2.5, tx: 50 - 2.5 * 130, ty: 20 - 2.5 * 50 };
const MOVED_ON_SECOND = { k: 2.5, tx: 90 - 2.5 * 190, ty: 30 - 2.5 * 56 };
const expectMatrix = (
  matrix: Matrix4,
  { k, tx, ty }: { k: number; tx: number; ty: number },
) => {
  expect(matrix[0]).toBeCloseTo(k, 9);
  expect(matrix[5]).toBeCloseTo(k, 9);
  expect(matrix[3]).toBeCloseTo(tx, 9);
  expect(matrix[7]).toBeCloseTo(ty, 9);
};
const expectMoved = (window: ViewportWindow) => {
  expect(window.x[0]).toBeCloseTo(0.2, 9);
  expect(window.x[1]).toBeCloseTo(0.6, 9);
  expect(window.y[0]).toBeCloseTo(0.1, 9);
  expect(window.y[1]).toBeCloseTo(0.5, 9);
};

// A pinch to twice the zoom on the second chart, about the middle of its
// plot: (90 + 250, 30 + 130).
const ALIGNED_AFTER_PINCH_ON_SECOND: Scenario = {
  ...OWN_PLOTS,
  ops: [
    { kind: "down", c: 1, g: "pinch" },
    { kind: "start", c: 1, g: "pinch", fx: 340, fy: 160 },
    { kind: "pinch", c: 1, factor: 2, fx: 340, fy: 160, dims: ALL },
    { kind: "end", c: 1, g: "pinch", vx: 0, vy: 0 },
    { kind: "lift", c: 1, g: "pinch" },
  ],
};

// The reference plot goes from the first chart to the second and back.
const HAND_OVER_KEEPS_EVERY_WINDOW: Scenario = {
  ...OWN_PLOTS,
  ops: [
    MOVED,
    { kind: "layout", c: 0, to: "unmeasured" },
    { kind: "layout", c: 0, to: "base" },
    { kind: "unmount", c: 0 },
  ],
};

// The first chart glides after a flick and unmounts; the second chart's
// plot is 500 / 400 as wide and 260 / 300 as high.
const HAND_OVER_DURING_A_GLIDE: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: GLIDE },
    { constraints: { x: FREE, y: FREE }, settings: GLIDE },
  ],
  ownPlots: true,
  ops: [
    { kind: "down", c: 0, g: "pan" },
    { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
    { kind: "pan", c: 0, dx: -50, dy: 20, dims: ALL },
    { kind: "end", c: 0, g: "pan", vx: -3000, vy: 1500 },
    { kind: "lift", c: 0, g: "pan" },
    { kind: "frames", n: 2 },
    { kind: "unmount", c: 0 },
    { kind: "frames", n: 1 },
  ],
};

// The first chart leaves at rest and the next chart's bounds apply in the
// same step: the window moves once, to its constrained form.
const HAND_OVER_WITH_NEW_LIMITS_MOVES_ONCE: Scenario = {
  charts: [
    { constraints: { x: FREE, y: FREE }, settings: CLAMP },
    { constraints: xBounds(0, 0.4), settings: CLAMP },
  ],
  ownPlots: true,
  ops: [MOVED, { kind: "unmount", c: 0 }, { kind: "frames", n: 3 }],
};

const remountAllKeepsTheWindow = (first: number): Scenario => ({
  ...OWN_PLOTS,
  ops: [MOVED, { kind: "remountAll", first }],
});

describe("stepViewportGroup model test", () => {
  // One case checks every property on each scenario; a failure names the
  // property in its message.
  for (const seed of SEEDS) {
    it(`holds every property (seed ${seed}, ${RUNS} runs)`, () => {
      fc.assert(
        fc.property(scenarioArb, (scenario) => {
          runScenario(scenario, null);
        }),
        { seed, numRuns: RUNS },
      );
    });
  }

  describe("seeded examples", () => {
    it("a rubber-band snap chart keeps its overshoot through a layout blink", () => {
      runScenario(OVERSHOOT_THROUGH_LAYOUT_BLINK, null);
    });
    it("a tap on the second chart keeps the overshoot of a first chart that lost its layout", () => {
      runScenario(TAP_KEEPS_PARTNER_OVERSHOOT, null);
    });
    it("a finger on a clamp chart easing into new constraints does not jump", () => {
      runScenario(FINGER_ON_EASE_INTO_CONSTRAINTS, null);
    });
    it("pans with the first chart's overscroll as it is now, after a change at rest", () => {
      runScenario(OVERSCROLL_AT_REST, null);
    });
    it("a rubber band's spring-back rests a snap axis on its lattice", () => {
      runScenario(SPRING_BACK_SNAP, null);
    });
    it("a chart that stops while its partner settles leaves the outputs settling", () => {
      runScenario(DOUBLE_ADOPT, null);
    });
  });

  describe("seeded examples from a longer search", () => {
    it("a chart that unmounts while its partner settles leaves it settling", () => {
      runScenario(UNMOUNT_WHILE_SETTLING, null);
    });
    it("a finger on a clamp chart holds each axis it cannot show resisted", () => {
      runScenario(HOLD_PER_AXIS, null);
    });
    it("a chart left at rest outside its own bounds eases into them", () => {
      runScenario(REST_AFTER_UNMOUNT, null);
    });
    it("a settings change on an unmeasured plot keeps the spring-back", () => {
      runScenario(SETTINGS_UNMEASURED, null);
    });
    it("a held window adopted from an outside write eases in at the lift after the rubber band is turned off", () => {
      runScenario(SETTINGS_UNDER_FINGER, null);
    });
    it("an ease that the old bounds pulled off its path goes on from the window on screen", () => {
      runScenario(EASE_OFF_PATH, null);
    });
  });

  describe("known bugs", () => {
    it("a pan's start on a window held a span or more past its bound does not jump", () => {
      runScenario(HELD_PAST_SPAN, "no jump", NO_LIMITS);
    });
    it("the first pan step after a per-axis hold moves the window at most by the delta", () => {
      const scenario: Scenario = {
        ...HOLD_PER_AXIS,
        ops: [
          ...HOLD_PER_AXIS.ops,
          { kind: "start", c: 0, g: "pan", fx: 0, fy: 0 },
          { kind: "pan", c: 0, dx: 1, dy: 0, dims: ALL },
        ],
      };
      const shown = shownAfterEachOp(scenario, "no jump");
      const n = HOLD_PER_AXIS.ops.length;
      const held = shown[n]!;
      const moved = shown[n + 1]!;
      const delta = (held.x[1] - held.x[0]) / PLOTS[0]!.width;
      expect(edgeMove(held, moved, "x")).toBeLessThanOrEqual(delta + 1e-12);
      expect(edgeMove(held, moved, "y")).toBeLessThanOrEqual(1e-12);
    });
    it("new bounds during a pair's animated move do not jump the window", () => {
      runScenario(PAIR_EASE_INTO_NARROW_BOUNDS, "no jump", NO_LIMITS);
    });
    it("a pair's animated move into new bounds ends at its constrained target", () => {
      const world = runScenario(PAIR_EASE_INTO_NARROW_BOUNDS, "J4", NO_LIMITS);
      const rest = shownWindow(world, world.charts[0]!);
      expect(rest.x[0]).toBeCloseTo(0.1, 9);
      expect(rest.x[1]).toBeCloseTo(0.6, 9);
      expect(rest.y[0]).toBeCloseTo(0.5, 9);
      expect(rest.y[1]).toBeCloseTo(1, 9);
    });
    it("new bounds during a rubber-band pair's animated move do not jump the window", () => {
      runScenario(RUBBER_PAIR_BOUNDS_DURING_EASE, "no jump", NO_LIMITS);
    });
    it("two rubber-band charts with different bounds props come to rest inside the first chart's bounds", () => {
      const world = runScenario(UNEQUAL_RUBBER_BOUNDS, null, NO_LIMITS);
      for (const chart of world.charts) {
        const rest = shownWindow(world, chart);
        expect(rest.x[0]).toBeGreaterThanOrEqual(-1e-9);
        expect(rest.x[1]).toBeLessThanOrEqual(0.6 + 1e-9);
      }
    });
    it("the first chart's unmount at rest applies the next chart's limits", () => {
      const shown: ViewportWindow[] = [];
      const world = runScenario(
        FIRST_LEAVES_AT_REST,
        null,
        NO_LIMITS,
        (each, op) => {
          shown[op] = shownWindow(each, each.charts[each.charts.length - 1]!);
        },
      );
      // Before: the second chart shows the first chart's free window,
      // outside its own bounds.
      expect(shown[0]!.x[0]).toBeCloseTo(0.5, 9);
      expect(shown[0]!.x[1]).toBeCloseTo(0.9, 9);
      // After: its own bounds hold.
      const survivor = world.charts[0]!;
      expect(survivor.model.constraints).toEqual(xBounds(0, 0.6));
      expect(shown[1]!.x[0]).toBeCloseTo(0.2, 9);
      expect(shown[1]!.x[1]).toBeCloseTo(0.6, 9);
    });
    it("the first chart's unmount during a pan applies the next chart's limits", () => {
      const phases: string[] = [];
      const shown: ViewportWindow[] = [];
      const world = runScenario(
        FIRST_LEAVES_DURING_A_PAN,
        null,
        NO_LIMITS,
        (each, op) => {
          phases[op] = modelOf(each).phase;
          shown[op] = shownWindow(each, each.charts[each.charts.length - 1]!);
        },
      );
      expect(world.charts[0]!.model.constraints.y.bounds).toEqual([0.2, 1]);
      expect(phases[2]).toBe("gesturing");
      expect(shown[1]!.y[0]).toBeCloseTo(0, 9);
      expect(shown[2]!.y[0]).toBeCloseTo(0.1, 9);
      expect(shown[2]!.y[1]).toBeCloseTo(1.1, 9);
    });
    it("the first chart measured again on another plot keeps the window", () => {
      const world = runScenario(
        FIRST_MEASURED_AGAIN_ON_ANOTHER_PLOT,
        null,
        NO_LIMITS,
      );
      const { window, matrix } = world.outputs;
      expect(groupOf(world).reference).toBe(world.charts[0]!.id);
      expect(window.value.x[0]).toBeCloseTo(0, 9);
      expect(window.value.x[1]).toBeCloseTo(0.1, 9);
      expect(window.value.y[0]).toBeCloseTo(0, 9);
      expect(window.value.y[1]).toBeCloseTo(0.1, 9);
      // x and y [0, 0.1] on the first chart's new plot: a scale of 10 about
      // its top left, t = origin · (1 − 10).
      expect(world.charts[0]!.layout).toEqual(OTHER_PLOTS[0]);
      expect(matrix.value[0]).toBeCloseTo(10, 9);
      expect(matrix.value[5]).toBeCloseTo(10, 9);
      expect(matrix.value[3]).toBeCloseTo(-9 * 40, 9);
      expect(matrix.value[7]).toBeCloseTo(-9 * 10, 9);
      // The second chart draws the same window about its own top left.
      const second = world.charts[1]!;
      expect(second.layout).toEqual(OTHER_PLOTS[1]);
      expect(second.matrix[0]).toBeCloseTo(10, 9);
      expect(second.matrix[5]).toBeCloseTo(10, 9);
      expect(second.matrix[3]).toBeCloseTo(-9 * 120, 9);
      expect(second.matrix[7]).toBeCloseTo(-9 * 50, 9);
    });
    it("a pan's end after its chart unmounts changes and writes nothing", () => {
      const world = runScenario(UNMOUNT_MID_PAN, "J11", NO_LIMITS);
      const gone = world.removed[0]!;
      const survivor = world.charts[0]!;
      const model = gone.model;
      const phase = world.outputs.phase.value;
      const write = runViewportStep(gone, {
        type: "PAN_END",
        vx: 1500,
        vy: 0,
      });
      expect(write ?? null).toBeNull();
      expect(gone.model).toBe(model);
      expect(world.outputs.phase.value).toBe(phase);
      expect(survivor.group.value.model.settle).toBeNull();
    });
    it("a staggered resize of two clamp charts at a bound settles", () => {
      runScenario(STAGGERED_RESIZE_AT_BOUND, null, NO_LIMITS);
    });
    it("a chart with tighter limits of its own unmounts without moving the view", () => {
      runScenario(UNMOUNT_WITH_OWN_TIGHTER_LIMITS, null, NO_LIMITS);
    });
    it("a swap keeps the first chart's limits and the view", () => {
      const world = runScenario(SWAP_HANDS_ON_THE_LIMITS, null, NO_LIMITS);
      expect(modelOf(world).constraints.y.bounds).toBeNull();
      for (const chart of world.charts) {
        expect(shownWindow(world, chart).y[0]).toBeCloseTo(0, 9);
      }
    });
    it("a swap after a resize keeps the first chart's bounds", () => {
      const world = runScenario(
        SWAP_KEEPS_THE_FIRST_CHARTS_LIMITS,
        null,
        NO_LIMITS,
      );
      expect(modelOf(world).constraints.y.bounds).toEqual([0, 0.6]);
      expect(groupOf(world).ids).toEqual(world.charts.map((each) => each.id));
    });
    it.fails(
      "a lone chart swapped during a re-targeted ease does not jump",
      () => {
        const shown = shownAfterEachOp(
          SWAP_DURING_A_RETARGETED_EASE,
          "no jump′",
        );
        const n = SWAP_DURING_A_RETARGETED_EASE.ops.length;
        expect(sameWindow(shown[n - 1]!, shown[n - 2]!)).toBe(true);
      },
    );
    it("a resize during a pair's animated move settles and keeps the move", () => {
      runScenario(RESIZE_DURING_A_PAIRS_EASE, null, NO_LIMITS);
    });
    it("an animated move on one chart runs while the other chart glides", () => {
      const world = runScenario(MOVE_DURING_A_PARTNERS_GLIDE, "J4");
      const rest = shownWindow(world, world.charts[0]!);
      expect(rest.x[0]).toBeCloseTo(0.5, 9);
      expect(rest.x[1]).toBeCloseTo(1, 9);
    });
    it("an animated reset on one chart runs while the other chart eases", () => {
      const world = runScenario(RESET_DURING_A_PARTNERS_EASE, "J4");
      const rest = shownWindow(world, world.charts[0]!);
      expect(rest.x[0]).toBeCloseTo(0, 9);
      expect(rest.x[1]).toBeCloseTo(1, 9);
    });
    it("an animated move settles in time while the other chart waits out a reset", () => {
      runScenario(EASE_WHILE_A_PARTNER_WAITS, null, NO_LIMITS);
    });
    it("a staggered resize keeps the view two charts share", () => {
      const world = runScenario(STAGGERED_RESIZE_KEEPS_THE_VIEW, "J4");
      for (const chart of world.charts) {
        const rest = shownWindow(world, chart);
        expect(rest.x[0]).toBeCloseTo(0, 9);
        expect(rest.x[1]).toBeCloseTo(0.1, 9);
      }
    });
    it("an animated reset during a pan on a rubber-band partner is not read as a spring-back", () => {
      runScenario(RESET_BESIDE_A_HELD_PARTNER, null, NO_LIMITS);
    });
    it("a pinch change that arrives while the chart settles stops the settle", () => {
      runScenario(CHANGE_DURING_A_SETTLE, null, NO_LIMITS);
    });
    it("a pinch from a held window stays within the zoom of the held window", () => {
      const shown = shownAfterEachOp(PINCH_FROM_HELD, "J4");
      const n = PINCH_FROM_HELD.ops.length;
      const held = shown[n - 2]!;
      const pinched = shown[n - 1]!;
      const zoom = 1 - 1 / 1.01;
      for (const axis of ["x", "y"] as const) {
        const span = held[axis][1] - held[axis][0];
        expect(edgeMove(held, pinched, axis)).toBeLessThanOrEqual(
          span * zoom + 1e-12,
        );
      }
    });
  });

  describe("synced charts on plots of their own", () => {
    it("a pinch on the second chart leaves both charts on one window", () => {
      const world = runScenario(ALIGNED_AFTER_PINCH_ON_SECOND, null, NO_LIMITS);
      // Twice the zoom about the middle: both axes show [0.25, 0.75].
      const { window } = world.outputs;
      expect(window.value.x[0]).toBeCloseTo(0.25, 9);
      expect(window.value.x[1]).toBeCloseTo(0.75, 9);
      expect(window.value.y[0]).toBeCloseTo(0.25, 9);
      expect(window.value.y[1]).toBeCloseTo(0.75, 9);
      // t = start − 2 · (start + 0.25 · size), per chart.
      const [first, second] = world.charts;
      expectMatrix(first!.matrix, {
        k: 2,
        tx: 50 - 2 * 150,
        ty: 20 - 2 * 95,
      });
      expectMatrix(second!.matrix, {
        k: 2,
        tx: 90 - 2 * 215,
        ty: 30 - 2 * 95,
      });
      expect(world.outputs.matrix.value).toBe(first!.matrix);
    });
    it("a hand-over of the reference plot keeps every chart's window", () => {
      const state: Matrix4[] = [];
      const second: Matrix4[] = [];
      const windows: ViewportWindow[] = [];
      const world = runScenario(
        HAND_OVER_KEEPS_EVERY_WINDOW,
        null,
        NO_LIMITS,
        (each, op) => {
          state[op] = each.outputs.matrix.value;
          second[op] = each.charts[each.charts.length - 1]!.matrix;
          windows[op] = each.outputs.window.value;
        },
      );
      windows.forEach(expectMoved);
      // The second chart draws the same matrix through all of it.
      for (const matrix of second) expectMatrix(matrix, MOVED_ON_SECOND);
      // The state's matrix is made for the first chart's plot, then for the
      // second chart's, then for the first chart's again, then for the
      // second chart's when the first has left.
      expectMatrix(state[0]!, MOVED_ON_FIRST);
      expectMatrix(state[1]!, MOVED_ON_SECOND);
      expectMatrix(state[2]!, MOVED_ON_FIRST);
      expectMatrix(state[3]!, MOVED_ON_SECOND);
      expect(world.charts).toHaveLength(1);
      expect(world.charts[0]!.plot.value).toEqual(PLOTS[1]);
    });
    it("a glide across a hand-over keeps its speed as a fraction of the plot", () => {
      const settles: (Settle | null)[] = [];
      const windows: ViewportWindow[] = [];
      runScenario(HAND_OVER_DURING_A_GLIDE, null, NO_LIMITS, (each, op) => {
        settles[op] = modelOf(each).settle;
        windows[op] = each.outputs.window.value;
      });
      const before = settles[5];
      const after = settles[6];
      if (before?.kind !== "momentum" || after?.kind !== "momentum") {
        throw new Error("the glide does not run across the unmount");
      }
      expect(before.vx).toBeLessThan(-1);
      expect(before.vy).toBeGreaterThan(0.5);
      expect(after.vx).toBeCloseTo((before.vx * 500) / 400, 9);
      expect(after.vy).toBeCloseTo((before.vy * 260) / 300, 9);
      // The unmount does not move the window; the next frame moves it on
      // the same way.
      expect(sameWindow(windows[5]!, windows[6]!)).toBe(true);
      expect(windows[7]!.x[0]).toBeGreaterThan(windows[6]!.x[0]);
      expect(windows[7]!.y[0]).toBeLessThan(windows[6]!.y[0]);
    });
    it("a hand-over with new limits moves the window once", () => {
      const state: Matrix4[] = [];
      const windows: ViewportWindow[] = [];
      const phases: string[] = [];
      runScenario(
        HAND_OVER_WITH_NEW_LIMITS_MOVES_ONCE,
        null,
        NO_LIMITS,
        (each, op) => {
          state[op] = each.outputs.matrix.value;
          windows[op] = each.outputs.window.value;
          phases[op] = modelOf(each).phase;
        },
      );
      expectMoved(windows[0]!);
      // x bounds [0, 0.4]: the window keeps its span and moves to the bound.
      // It is there in the unmount's step and stays there.
      expect(phases[2]).toBe("idle");
      for (const op of [1, 2]) {
        expect(windows[op]!.x[0]).toBeCloseTo(0, 9);
        expect(windows[op]!.x[1]).toBeCloseTo(0.4, 9);
        expect(windows[op]!.y[0]).toBeCloseTo(0.1, 9);
        expect(windows[op]!.y[1]).toBeCloseTo(0.5, 9);
        // On the second chart's plot: t = start − 2.5 · (start + 0 · size).
        expectMatrix(state[op]!, {
          k: 2.5,
          tx: 90 - 2.5 * 90,
          ty: MOVED_ON_SECOND.ty,
        });
      }
    });
    for (const first of [0, 1]) {
      it(`every chart mounted again keeps the window, chart ${first} measured first`, () => {
        const world = runScenario(
          remountAllKeepsTheWindow(first),
          null,
          NO_LIMITS,
        );
        expectMoved(world.outputs.window.value);
        expectMatrix(world.charts[0]!.matrix, MOVED_ON_FIRST);
        expectMatrix(world.charts[1]!.matrix, MOVED_ON_SECOND);
        expectMatrix(world.outputs.matrix.value, MOVED_ON_FIRST);
        expect(world.charts[0]!.plot.value).toEqual(PLOTS[0]);
      });
    }
  });
});
