import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import {
  clampSpan,
  constrain,
  constrainAxis,
  IDENTITY_WINDOW,
  isViewportLayoutMeasured,
  isViewportSpanValid,
  matrixFromWindow,
  panStep,
  UNCONSTRAINED,
  type ViewportAxisConstraint,
  type ViewportConstraints,
  type ViewportDimensions,
  type ViewportLayout,
  type ViewportSpan,
  type ViewportWindow,
  windowFromTransform,
  zoomStep,
} from "./viewportMath";
import {
  FOLLOW_JOIN_DURATION,
  followAim,
  followArrival,
  followJoinWidth,
  followRight,
  followWindowX,
  isViewportFollowData,
  stepFollowMotion,
  type ViewportFollowData,
  type ViewportFollowJoin,
  type ViewportFollowMotion,
} from "./viewportFollow";

/**
 * The pan/zoom viewport as one reducer.
 *
 * The pan and pinch gestures, the chart's layout and constraints, and
 * external writes to the transform matrix dispatch events into
 * `reduceChartViewport` on the UI thread. It is pure, worklet-safe, and holds
 * only numbers and plain arrays. Charts that share a transformState share
 * one model (viewportGroup.ts), which is the only writer of the window,
 * matrix, phase, and gesture flags.
 *
 * Every transition ends with the window constrained, except where a rubber
 * band shows an overshoot, a finger holds a window outside the constraints
 * (`over`), or a spring-back eases back from either. Invariants, checked
 * after every event by the sequence runner
 * (test/fixtures/viewport-sequences.json) and the model test, which name
 * them J1′ to J12:
 * - J1′ phase is "gesturing" exactly when a pan or a pinch is active, and
 *   "settling" exactly when there is a settle;
 * - J2 both spans are finite and positive;
 * - J3′ constraining the window again changes nothing, except while a
 *   rubber band shows an overshoot, which stays under one span, and on x
 *   while follow mode moves the view;
 * - J4 the applied matrix is matrixFromWindow(window, layout);
 * - J5 an unconstrained pinch step keeps the content under the focal point;
 * - J6 an unconstrained pan step moves every content point by its delta;
 * - J7 a layout change never changes the window;
 * - J8 the reducer never mutates its input;
 * - J9 every settle but a follow reaches idle on its frames alone;
 * - J10 a settle ends constrained, and a release's snap on the lattice
 *   unless a bound holds it;
 * - J11 INTERRUPT leaves no settle but a follow, and UNMOUNT leaves no
 *   settle, the phase idle and both gestures off;
 * - J12 momentum never turns back or speeds up.
 *
 * Follow mode (viewportFollow.ts) adds, checked by its own model test:
 * - F1 a FOLLOW_DATA event never moves the window;
 * - F2 while it follows, the right edge never moves back and never passes
 *   the newest x, and the window is where the edge puts it; only a join
 *   moves it otherwise, which starts when the edge falls a quarter of the
 *   window behind or the newest x goes back past it;
 * - F3 a gesture, a move from code with x, or an external write pauses it;
 *   nothing else does.
 *
 * An adopted external write settles: the phase stays "settling" until
 * a frame passes without another write, then returns to idle, so whatever
 * waits for idle (the axes' flush, cartesian/utils/axis/axisTransform.ts)
 * runs once the write or the animation behind it is over.
 */

export type ViewportPhase = "idle" | "gesturing" | "settling";

/**
 * What a settling viewport is doing. `adopt`: it adopted an external write and
 * waits for a frame without another one (`moved` says one came since the last
 * frame). `momentum`: a released pan glides on at `vx`, `vy` px/ms, slowing
 * down. `ease`: it moves from `from` to `to` over `duration` ms, `t` of them
 * done. `goal` is what the ease aims for before the constraints (an animated
 * setViewport or resetViewport, or a snap onto the lattice), or null for a
 * spring-back, which aims for the window on screen pulled inside the bounds.
 */
export type ViewportSettle =
  | { kind: "adopt"; moved: boolean }
  | { kind: "momentum"; vx: number; vy: number }
  /**
   * Follow mode moves the window's x on every frame from `model.follow`;
   * `join` eases onto the live edge after a resume, and `y` is a move from
   * code on y alone, which runs while x follows.
   */
  | {
      kind: "follow";
      join: ViewportFollowJoin | null;
      y: {
        from: ViewportSpan;
        to: ViewportSpan;
        t: number;
        duration: number;
      } | null;
    }
  | {
      kind: "ease";
      from: ViewportWindow;
      to: ViewportWindow;
      t: number;
      duration: number;
      goal: ViewportWindow | null;
    };

/**
 * The chart's transformConfig options the reducer needs (amendment A),
 * published from JS as the constraints are.
 */
export type ViewportSettings = {
  /** `deceleration`: the velocity kept per ms of a glide. */
  momentum: { enabled: boolean; deceleration: number };
  /** Sorted base-plot fractions the view's left / top edge settles on. */
  snap: { x: number[] | null; y: number[] | null };
  overscroll: "clamp" | "rubberBand";
  /** The axes the pan moves, so the glide stays on them. Default both. */
  pan?: ViewportDimensions;
};

export const DEFAULT_VIEWPORT_SETTINGS: ViewportSettings = {
  momentum: { enabled: false, deceleration: 0.998 },
  snap: { x: null, y: null },
  overscroll: "clamp",
};

/**
 * One axis kept outside its constraints. `band`: a rubber band's unresisted
 * span, shown resisted. `held`: the span on screen, kept as it is (it has no
 * resisted form, or the chart clamps and a finger stopped it there); a pan
 * moves it only toward its constrained form.
 */
export type AxisOver =
  | null
  | { kind: "band"; raw: ViewportSpan }
  | { kind: "held"; span: ViewportSpan };

export type ViewportOver = { x: AxisOver; y: AxisOver };

export const NO_OVER: ViewportOver = { x: null, y: null };

export type ViewportModel = {
  phase: ViewportPhase;
  active: { pan: boolean; pinch: boolean };
  window: ViewportWindow;
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  /** The last cumulative pinch scale, to derive each frame's change. */
  pinchScale: number;
  /** Set exactly while the phase is "settling". */
  settle: ViewportSettle | null;
  /**
   * Each axis the window shows outside the constraints, and how; the
   * gesture's end, a tap's CANCEL, or the last finger's lift springs back.
   */
  over: ViewportOver;
  settings: ViewportSettings;
  /**
   * Follow mode, or null when the transformState has none. `on` is the
   * intent (the transformState's `follow.following`); the window moves only
   * while a follow settle runs. `data` is the reference chart's.
   */
  follow: ViewportFollow | null;
};

export type ViewportFollow = {
  on: boolean;
  data: ViewportFollowData | null;
  motion: ViewportFollowMotion;
};

export type ViewportEvent =
  | ({ type: "LAYOUT" } & ViewportLayout)
  | ({ type: "CONSTRAINTS" } & ViewportConstraints)
  | ({ type: "SETTINGS" } & ViewportSettings)
  | { type: "PAN_START" }
  | { type: "PAN_CHANGE"; dx: number; dy: number; dims: ViewportDimensions }
  | { type: "PAN_END"; vx: number; vy: number }
  | { type: "PINCH_START"; focalX: number; focalY: number }
  | {
      type: "PINCH_CHANGE";
      scale: number;
      focalX: number;
      focalY: number;
      dims: ViewportDimensions;
    }
  | { type: "PINCH_END" }
  /**
   * `held`: another finger still rests on the view, so a window held outside
   * the constraints stays there.
   */
  | { type: "CANCEL"; gesture: "pan" | "pinch"; held?: boolean }
  /**
   * Show `window` (an omitted axis keeps its span), easing over `duration`
   * ms; 0 or none is immediate.
   */
  | {
      type: "SET_WINDOW";
      window: { x?: ViewportSpan; y?: ViewportSpan };
      duration?: number;
    }
  | {
      type: "SET_MATRIX";
      kx: number;
      ky: number;
      tx: number;
      ty: number;
      /**
       * Whether adopting the write at rest starts a settle. False for the
       * first read of the matrix, which is not a move. Defaults to true.
       */
      lead?: boolean;
    }
  /** Show the identity window, easing over `duration` ms as SET_WINDOW. */
  | { type: "RESET"; duration?: number }
  /** A frame while settling; `dt` is the time since the last, in ms. */
  | { type: "SETTLE_FRAME"; dt: number }
  /** Finish the settle now. */
  | { type: "SETTLE_END" }
  /** A finger landed: stop the settle where it is. */
  | { type: "INTERRUPT" }
  /** The chart unmounts: end its gestures and its settle. */
  | { type: "UNMOUNT" }
  /**
   * A chart joins the transformState's viewport (stepViewportGroup); the
   * reducer leaves the model as it is.
   */
  | { type: "MOUNT" }
  /**
   * Follow or stop following (the transformState's `follow.following`). A
   * start eases onto the live edge over `duration` ms; a gesture refuses it.
   */
  | { type: "FOLLOW"; on: boolean; duration?: number }
  /** The data follow mode moves by, from the reference chart. */
  | ({ type: "FOLLOW_DATA" } & ViewportFollowData)
  /**
   * No chart can follow any more: forget the data and stop where the view
   * is. Follow mode stays on, for data that comes later.
   */
  | { type: "FOLLOW_SOURCE_LOST" };

/** The transform state's shared values that the viewport writes. */
export type ViewportOutputs = {
  window: SharedValue<ViewportWindow>;
  matrix: SharedValue<Matrix4>;
  phase: SharedValue<ViewportPhase>;
  panActive: SharedValue<boolean>;
  zoomActive: SharedValue<boolean>;
};

export const createViewportModel = (
  layout: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 },
): ViewportModel => {
  "worklet";
  return {
    phase: "idle",
    active: { pan: false, pinch: false },
    window: IDENTITY_WINDOW,
    layout,
    constraints: UNCONSTRAINED,
    pinchScale: 1,
    settle: null,
    over: NO_OVER,
    settings: DEFAULT_VIEWPORT_SETTINGS,
    follow: null,
  };
};

/** How far a rubber band shows an overshoot of `o`, for a window span `s`. */
const RUBBER_BAND = 0.55;

/**
 * Float noise a pan step adds to a span: a window as wide as its bounds can
 * come out an ulp wider, so span compares allow this much, relative to
 * the bounds.
 */
const SPAN_EPSILON = 1e-9;

const spanTolerance = (bounds: ViewportSpan) => {
  "worklet";
  return SPAN_EPSILON * Math.max(1, Math.abs(bounds[0]), Math.abs(bounds[1]));
};

/** Whether a span of `s` is wider than `bounds`, beyond float noise. */
const widerThan = (s: number, bounds: ViewportSpan) => {
  "worklet";
  return s > bounds[1] - bounds[0] + spanTolerance(bounds);
};

const resistAxis = (
  span: ViewportSpan,
  constraint: ViewportAxisConstraint,
): ViewportSpan | null => {
  "worklet";
  const { bounds } = constraint;
  const s = span[1] - span[0];
  if (bounds === null || widerThan(s, bounds)) return null;
  const shown = (o: number) => s * (1 - 1 / ((RUBBER_BAND * o) / s + 1));
  if (span[0] < bounds[0]) {
    const start = bounds[0] - shown(bounds[0] - span[0]);
    return [start, start + s];
  }
  if (span[1] > bounds[1]) {
    const end = bounds[1] + shown(span[1] - bounds[1]);
    return [end - s, end];
  }
  return null;
};

const unresistAxis = (
  span: ViewportSpan,
  constraint: ViewportAxisConstraint,
): ViewportSpan => {
  "worklet";
  const { bounds } = constraint;
  const s = span[1] - span[0];
  if (bounds === null || widerThan(s, bounds)) return span;
  const hidden = (d: number) => (s / RUBBER_BAND) * (d / (s - d));
  // A rubber band shows less than a span of overshoot; a window past its
  // bound by more (an external write, or a bound that moved) has no
  // unresisted form and stays as it is.
  if (bounds[0] - span[0] >= s || span[1] - bounds[1] >= s) return span;
  if (span[0] < bounds[0]) {
    const start = bounds[0] - hidden(bounds[0] - span[0]);
    return [start, start + s];
  }
  if (span[1] > bounds[1]) {
    const end = bounds[1] + hidden(span[1] - bounds[1]);
    return [end - s, end];
  }
  return span;
};

export const hasOver = (model: ViewportModel) => {
  "worklet";
  return model.over.x !== null || model.over.y !== null;
};

/**
 * The unresisted span a rubber band shows as `span`, or null when it has no
 * resisted form: no bounds, wider than them, outside a span limit, or past a
 * bound by a span or more.
 */
const bandRaw = (span: ViewportSpan, constraint: ViewportAxisConstraint) => {
  "worklet";
  const { bounds } = constraint;
  const s = span[1] - span[0];
  if (bounds === null || widerThan(s, bounds)) return null;
  if (Math.abs(clampSpan(s, constraint) - s) > spanTolerance(bounds)) {
    return null;
  }
  if (bounds[0] - span[0] >= s || span[1] - bounds[1] >= s) return null;
  return unresistAxis(span, constraint);
};

/**
 * Tag one axis of the window on screen: none when it is inside the constraints;
 * a rubber band where it has a resisted form and `band` allows one; else held
 * as it is. The window on screen does not change.
 */
const holdAxis = (
  span: ViewportSpan,
  constraint: ViewportAxisConstraint,
  band: boolean,
): AxisOver => {
  "worklet";
  if (constrainAxis(span, constraint) === span) return null;
  const raw = band ? bandRaw(span, constraint) : null;
  return raw === null ? { kind: "held", span } : { kind: "band", raw };
};

/**
 * The tags for holding `window` under the model's constraints: a rubber band,
 * or a stopped ease, keeps a resisted form where one exists.
 */
const takeHold = (
  model: ViewportModel,
  window: ViewportWindow,
  fromEase: boolean,
): ViewportOver => {
  "worklet";
  const band = fromEase || model.settings.overscroll === "rubberBand";
  const x = holdAxis(window.x, model.constraints.x, band);
  const y = holdAxis(window.y, model.constraints.y, band);
  return x === null && y === null ? NO_OVER : { x, y };
};

/**
 * One axis of a pan: a rubber band's raw span moves by the delta and shows
 * resisted until it is inside; a held span moves only when the move does not
 * take its centre further from its constrained form; an untagged span moves,
 * and a rubber band in its gesture tags it once it is past a bound. The end of
 * the step constrains an untagged span.
 */
const panOver = (
  shown: ViewportSpan,
  moved: ViewportSpan,
  over: AxisOver,
  constraint: ViewportAxisConstraint,
  band: boolean,
): { span: ViewportSpan; over: AxisOver } => {
  "worklet";
  if (moved === shown) return { span: shown, over };
  if (over?.kind === "band") {
    const shift = moved[0] - shown[0];
    const raw: ViewportSpan = [over.raw[0] + shift, over.raw[1] + shift];
    const resisted = resistAxis(raw, constraint);
    return resisted === null
      ? { span: raw, over: null }
      : { span: resisted, over: { kind: "band", raw } };
  }
  if (over?.kind === "held") {
    const target = constrainAxis(shown, constraint);
    const centre = (target[0] + target[1]) / 2;
    const before = Math.abs((shown[0] + shown[1]) / 2 - centre);
    const after = Math.abs((moved[0] + moved[1]) / 2 - centre);
    if (after > before) return { span: shown, over };
    return constrainAxis(moved, constraint) === moved
      ? { span: moved, over: null }
      : { span: moved, over: { kind: "held", span: moved } };
  }
  const resisted = band ? resistAxis(moved, constraint) : null;
  return resisted === null
    ? { span: moved, over: null }
    : { span: resisted, over: { kind: "band", raw: moved } };
};

/**
 * One tagged axis after a pinch zoomed the window on screen: tagged again from
 * the result, so its position is not constrained while the pinch runs. A held
 * axis does not become a rubber band.
 */
const zoomOver = (
  span: ViewportSpan,
  over: AxisOver,
  constraint: ViewportAxisConstraint,
): AxisOver => {
  "worklet";
  return over === null
    ? null
    : holdAxis(span, constraint, over.kind === "band");
};

/**
 * Stop a settle where it is (INTERRUPT, or a gesture starting): the window on
 * screen is held as it is. An eased spring-back keeps its overshoot as a rubber
 * band, so a new pan resumes from it; so does a clamp chart's ease that is
 * outside the constraints (an ease that new constraints re-targeted), and its
 * end eases into them.
 */
const stopSettle = (model: ViewportModel): ViewportModel => {
  "worklet";
  if (model.settle === null) return model;
  const over = takeHold(model, model.window, model.settle.kind === "ease");
  return { ...model, phase: "idle", settle: null, over };
};

/**
 * The gestures as given; a start stops any settle (as INTERRUPT does). A
 * gesture that starts from a window outside the constraints holds it as it
 * is.
 */
const withActive = (
  model: ViewportModel,
  pan: boolean,
  pinch: boolean,
): ViewportModel => {
  "worklet";
  const stopped = stopSettle(model);
  const starts = (pan && !model.active.pan) || (pinch && !model.active.pinch);
  const over =
    starts && !hasOver(stopped)
      ? takeHold(stopped, stopped.window, false)
      : stopped.over;
  return {
    ...stopped,
    over,
    active: { pan, pinch },
    phase: pan || pinch ? "gesturing" : "idle",
  };
};

const toIdle = (model: ViewportModel): ViewportModel => {
  "worklet";
  return { ...model, phase: "idle", settle: null };
};

const ALL_DIMENSIONS: ViewportDimensions = { x: true, y: true };

/** A glide slower than this, in px/ms (20 px/s), has stopped. */
const MOMENTUM_FLOOR = 0.02;
/** A release slower than this, in px/s, starts no glide. */
const MOMENTUM_START = 50;
/** How long the ease onto the snap lattice takes, in ms. */
const SNAP_DURATION = 250;
/** A snap that would move an edge less than this does not run. */
const SNAP_EPSILON = 1e-9;

/** The lattice entry nearest `value`; ties go to the larger one. */
const nearestEntry = (lattice: number[], value: number) => {
  "worklet";
  let best = lattice[0];
  if (best === undefined) return value;
  for (const entry of lattice) {
    const distance = Math.abs(entry - value);
    const bestDistance = Math.abs(best - value);
    if (distance <= bestDistance) best = entry;
    // The lattice is sorted, so past `value` the distance only grows.
    else if (entry > value) break;
  }
  return best;
};

const snapSpan = (
  span: ViewportSpan,
  lattice: number[] | null,
): ViewportSpan => {
  "worklet";
  if (lattice === null || lattice.length === 0) return span;
  const shift = nearestEntry(lattice, span[0]) - span[0];
  return [span[0] + shift, span[1] + shift];
};

/**
 * Where snapping takes the window (amendment C): each snapped axis's left /
 * top edge onto its nearest lattice entry, spans unchanged, then
 * constrained, so a bound wins. Null when snap is off or nothing would move.
 */
const snapTarget = (
  model: ViewportModel,
): { goal: ViewportWindow; to: ViewportWindow } | null => {
  "worklet";
  const { snap } = model.settings;
  if (snap.x === null && snap.y === null) return null;
  const { window } = model;
  const goal = { x: snapSpan(window.x, snap.x), y: snapSpan(window.y, snap.y) };
  const to = constrain(goal, model.constraints);
  const moved = Math.max(
    Math.abs(to.x[0] - window.x[0]),
    Math.abs(to.x[1] - window.x[1]),
    Math.abs(to.y[0] - window.y[0]),
    Math.abs(to.y[1] - window.y[1]),
  );
  return moved > SNAP_EPSILON ? { goal, to } : null;
};

/** The window on the snap lattice and inside the constraints (amendment C). */
export const snappedWindow = (model: ViewportModel): ViewportWindow => {
  "worklet";
  return snapTarget(model)?.to ?? model.window;
};

/**
 * Where a spring-back rests: the window pulled inside the constraints, on
 * the snap lattice where no bound holds it (J10).
 */
const springBackTarget = (model: ViewportModel): ViewportWindow => {
  "worklet";
  const inside = constrain(model.window, model.constraints);
  return snapTarget({ ...model, window: inside })?.to ?? inside;
};

/** An ease onto the snap lattice, or null when there is nothing to snap. */
const snapSettle = (model: ViewportModel): ViewportSettle | null => {
  "worklet";
  const target = snapTarget(model);
  return target === null
    ? null
    : {
        kind: "ease",
        from: model.window,
        to: target.to,
        t: 0,
        duration: SNAP_DURATION,
        goal: target.goal,
      };
};

/** How long a rubber band takes to spring back, in ms. */
const SPRING_BACK_DURATION = 300;

/** An ease from past a bound back to it (a rubber band's release). */
const springBack = (model: ViewportModel): ViewportModel => {
  "worklet";
  return {
    ...model,
    over: NO_OVER,
    phase: "settling",
    settle: {
      kind: "ease",
      from: model.window,
      to: springBackTarget(model),
      t: 0,
      duration: SPRING_BACK_DURATION,
      goal: null,
    },
  };
};

/**
 * What follows a release that leaves no gesture active (amendment C): a
 * spring-back when a rubber band is past a bound; else a glide when
 * momentum is on and the release was fast enough on an axis the pan moves;
 * else an ease onto the snap lattice; else idle. A pinch's release has no
 * velocity, so it can only spring back or snap.
 */
const release = (
  model: ViewportModel,
  vx: number,
  vy: number,
): ViewportModel => {
  "worklet";
  if (hasOver(model)) return springBack(model);
  const { momentum, pan = ALL_DIMENSIONS } = model.settings;
  const gx = pan.x && Number.isFinite(vx) ? vx : 0;
  const gy = pan.y && Number.isFinite(vy) ? vy : 0;
  if (momentum.enabled && Math.hypot(gx, gy) > MOMENTUM_START) {
    return {
      ...model,
      phase: "settling",
      settle: { kind: "momentum", vx: gx / 1000, vy: gy / 1000 },
    };
  }
  const settle = snapSettle(model);
  return settle === null ? model : { ...model, phase: "settling", settle };
};

/**
 * One frame of a glide: each axis moves as far as its velocity decays over
 * `dt` and stops at a bound (no bounce). A glide below the floor eases onto
 * the snap lattice from where it stopped, or ends with a quiet frame.
 */
const glide = (
  model: ViewportModel,
  settle: { vx: number; vy: number },
  dt: number,
): ViewportModel => {
  "worklet";
  const { deceleration } = model.settings.momentum;
  const d = deceleration ** dt;
  const travel = (v: number) => (v * (d - 1)) / Math.log(deceleration);
  const moved = panStep(
    model.window,
    travel(settle.vx),
    travel(settle.vy),
    model.layout,
    ALL_DIMENSIONS,
  );
  const window = constrain(moved, model.constraints);
  const vx = window.x === moved.x ? settle.vx * d : 0;
  const vy = window.y === moved.y ? settle.vy * d : 0;
  if (Math.hypot(vx, vy) < MOMENTUM_FLOOR) {
    const stopped = { ...model, window };
    return {
      ...stopped,
      settle: snapSettle(stopped) ?? { kind: "adopt", moved: false },
    };
  }
  return { ...model, window, settle: { kind: "momentum", vx, vy } };
};

const easeOutCubic = (t: number) => {
  "worklet";
  return 1 - (1 - t) ** 3;
};

const lerpSpan = (
  a: ViewportSpan,
  b: ViewportSpan,
  f: number,
): ViewportSpan => {
  "worklet";
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
};

/**
 * Move to `target` (SET_WINDOW, RESET). During a gesture it applies at once
 * and the gesture goes on; at rest it eases over `duration` ms, or applies
 * at once and settles for a quiet frame.
 */
const moveTo = (
  model: ViewportModel,
  target: ViewportWindow,
  duration: number | undefined,
): ViewportModel => {
  "worklet";
  const to = constrain(target, model.constraints);
  if (model.phase === "gesturing") {
    return { ...model, window: to, over: NO_OVER };
  }
  if (duration !== undefined && duration > 0 && Number.isFinite(duration)) {
    return {
      ...model,
      over: NO_OVER,
      phase: "settling",
      settle: {
        kind: "ease",
        from: model.window,
        to,
        t: 0,
        duration,
        goal: target,
      },
    };
  }
  return {
    ...model,
    window: to,
    over: NO_OVER,
    phase: "settling",
    settle: { kind: "adopt", moved: false },
  };
};

const NO_FOLLOW: ViewportFollow = {
  on: false,
  data: null,
  // `since` below 0: no arrival measured since the follow started.
  motion: { right: 0, newest: 0, step: 0, gap: 0, since: -1, fresh: false },
};

/** Stop following by intent; a gesture or a move from code did it. */
const pauseFollow = (model: ViewportModel): ViewportModel => {
  "worklet";
  if (model.follow === null || !model.follow.on) return model;
  return { ...model, follow: { ...model.follow, on: false } };
};

/**
 * Start a follow settle, when follow mode is on, has data and no gesture
 * holds the view. With `move` null it starts from the window on screen and
 * moves nothing now; otherwise it goes onto the live edge (and to `width`,
 * or the width on screen) over `duration` ms, or at once for 0.
 */
const startFollow = (
  model: ViewportModel,
  move: { duration: number; width: number | null } | null,
): ViewportModel => {
  "worklet";
  const { follow } = model;
  if (
    follow === null ||
    !follow.on ||
    follow.data === null ||
    model.phase === "gesturing" ||
    !isViewportLayoutMeasured(model.layout)
  ) {
    return model;
  }
  const { data } = follow;
  const right = followRight(data, model.window.x);
  const width = model.window.x[1] - model.window.x[0];
  const motion = { ...follow.motion, right, since: -1 };
  const started: ViewportModel = {
    ...model,
    over: NO_OVER,
    phase: "settling",
    follow: { ...follow, motion },
  };
  if (move === null) {
    return { ...started, settle: { kind: "follow", join: null, y: null } };
  }
  const toWidth = move.width ?? width;
  if (move.duration > 0 && Number.isFinite(move.duration)) {
    return {
      ...started,
      settle: {
        kind: "follow",
        join: {
          from: right,
          fromWidth: width,
          toWidth,
          t: 0,
          duration: move.duration,
        },
        y: null,
      },
    };
  }
  // At once: a join that is already over.
  const stepped = stepFollowMotion(
    motion,
    { from: right, fromWidth: width, toWidth, t: 0, duration: 0 },
    data,
    0,
    width,
  );
  return {
    ...started,
    window: {
      x: followWindowX(data, stepped.motion.right, toWidth),
      y: model.window.y,
    },
    follow: { ...follow, motion: stepped.motion },
    settle: { kind: "follow", join: null, y: null },
  };
};

/** One frame of a follow settle: x from the motion, y from its own move. */
const followFrame = (
  model: ViewportModel,
  settle: Extract<ViewportSettle, { kind: "follow" }>,
  dt: number,
): ViewportModel => {
  "worklet";
  const { follow } = model;
  if (
    follow === null ||
    follow.data === null ||
    !isViewportLayoutMeasured(model.layout)
  ) {
    return toIdle(model);
  }
  const stepped = stepFollowMotion(
    follow.motion,
    settle.join,
    follow.data,
    dt,
    model.window.x[1] - model.window.x[0],
  );
  const width =
    settle.join === null
      ? model.window.x[1] - model.window.x[0]
      : stepped.join === null
        ? settle.join.toWidth
        : followJoinWidth(stepped.join);
  let { y } = model.window;
  let ySettle = settle.y;
  if (ySettle !== null) {
    const t = ySettle.t + Math.max(0, dt);
    if (t < ySettle.duration) {
      y = lerpSpan(
        ySettle.from,
        ySettle.to,
        easeOutCubic(t / ySettle.duration),
      );
      ySettle = { ...ySettle, t };
    } else {
      y = ySettle.to;
      ySettle = null;
    }
  }
  return {
    ...model,
    window: { x: followWindowX(follow.data, stepped.motion.right, width), y },
    follow: { ...follow, motion: stepped.motion },
    settle: { kind: "follow", join: stepped.join, y: ySettle },
  };
};

export const sameWindow = (a: ViewportWindow, b: ViewportWindow) => {
  "worklet";
  return (
    a.x[0] === b.x[0] &&
    a.x[1] === b.x[1] &&
    a.y[0] === b.y[0] &&
    a.y[1] === b.y[1]
  );
};

/** How far apart two window edges may be and still be float noise. */
const WINDOW_EPSILON = 1e-9;

const nearEdge = (a: number, b: number) => {
  "worklet";
  return (
    Math.abs(a - b) <= WINDOW_EPSILON * Math.max(1, Math.abs(a), Math.abs(b))
  );
};

/** Whether two windows are the same but for float noise. */
const nearWindow = (a: ViewportWindow, b: ViewportWindow) => {
  "worklet";
  return (
    nearEdge(a.x[0], b.x[0]) &&
    nearEdge(a.x[1], b.x[1]) &&
    nearEdge(a.y[0], b.y[0]) &&
    nearEdge(a.y[1], b.y[1])
  );
};

/**
 * An ease that runs when the constraints change goes on from the window on
 * screen to its goal under the new constraints, so it never jumps, and keeps
 * that goal through later changes. A spring-back (no goal) goes to the window
 * on screen pulled inside the new bounds, so an overshoot that is no longer
 * past a bound stops there. An unchanged target keeps the ease.
 */
const retarget = (
  model: ViewportModel,
  settle: Extract<ViewportSettle, { kind: "ease" }>,
): ViewportModel => {
  "worklet";
  const to =
    settle.goal === null
      ? springBackTarget(model)
      : constrain(settle.goal, model.constraints);
  if (sameWindow(to, settle.to)) {
    // The old constraints may have pulled the frames off the ease's path;
    // the ease then goes on from the window on screen.
    const f = easeOutCubic(settle.t / settle.duration);
    const along = {
      x: lerpSpan(settle.from.x, settle.to.x, f),
      y: lerpSpan(settle.from.y, settle.to.y, f),
    };
    if (sameWindow(along, model.window)) return model;
  }
  if (sameWindow(to, model.window)) {
    return { ...model, settle: { kind: "adopt", moved: false } };
  }
  return {
    ...model,
    settle: {
      kind: "ease",
      from: model.window,
      to,
      t: 0,
      duration: settle.duration,
      goal: settle.goal,
    },
  };
};

/**
 * A glide that runs when the constraints change goes on while the window on
 * screen is inside them; otherwise it ends, and an ease takes the window on
 * screen into them over the spring-back's duration, so it never jumps. With
 * snap on, the ease aims for the lattice, as the glide's own end would have.
 */
const intoConstraints = (model: ViewportModel): ViewportModel => {
  "worklet";
  const inside = constrain(model.window, model.constraints);
  if (inside === model.window) return model;
  const { snap } = model.settings;
  const goal =
    snap.x === null && snap.y === null
      ? null
      : { x: snapSpan(inside.x, snap.x), y: snapSpan(inside.y, snap.y) };
  return {
    ...model,
    settle: {
      kind: "ease",
      from: model.window,
      to: goal === null ? inside : constrain(goal, model.constraints),
      t: 0,
      duration: SPRING_BACK_DURATION,
      goal,
    },
  };
};

/**
 * The end of every transition that changed the model: the window is pulled
 * inside the constraints, except where it is shown outside them on purpose.
 * That is an axis tagged in `over` (a rubber band's overshoot, or a window a
 * finger holds), and a spring-back's ease on its way back.
 */
const finish = (next: ViewportModel): ViewportModel => {
  "worklet";
  // A spring-back's frames show the overshoot on the way back. An ease that
  // starts inside the constraints but for float noise is not one.
  if (
    next.settle?.kind === "ease" &&
    !nearWindow(constrain(next.settle.from, next.constraints), next.settle.from)
  ) {
    return next;
  }
  // An axis held outside the constraints stays as it is shown. Follow mode
  // owns x: pan bounds that end at the data would hold its edge back until
  // the next commit moves them.
  const inside = constrain(next.window, next.constraints);
  if (inside === next.window) return next;
  const x =
    next.over.x === null && next.settle?.kind !== "follow"
      ? inside.x
      : next.window.x;
  const y = next.over.y === null ? inside.y : next.window.y;
  return x === next.window.x && y === next.window.y
    ? next
    : { ...next, window: { x, y } };
};

export const reduceChartViewport = (
  model: ViewportModel,
  event: ViewportEvent,
): ViewportModel => {
  "worklet";
  let next: ViewportModel;
  // Pixel steps and matrix reads need a plot to measure against; until the
  // chart has one they change nothing.
  const measured = isViewportLayoutMeasured(model.layout);

  switch (event.type) {
    case "LAYOUT":
      next = {
        ...model,
        layout: {
          left: event.left,
          top: event.top,
          width: event.width,
          height: event.height,
        },
      };
      if (next.settle === null && next.phase === "idle") {
        next = startFollow(next, null);
      }
      break;
    case "CONSTRAINTS":
      next = { ...model, constraints: { x: event.x, y: event.y } };
      if (hasOver(model)) {
        // Each axis is tagged again from the window on screen under the new
        // constraints, which does not move.
        const rubberBand = model.settings.overscroll === "rubberBand";
        const x = holdAxis(
          model.window.x,
          event.x,
          rubberBand || model.over.x?.kind === "band",
        );
        const y = holdAxis(
          model.window.y,
          event.y,
          rubberBand || model.over.y?.kind === "band",
        );
        next = { ...next, over: x === null && y === null ? NO_OVER : { x, y } };
      } else if (model.settle?.kind === "ease") {
        next = retarget(next, model.settle);
      } else if (model.settle?.kind === "momentum") {
        next = intoConstraints(next);
      }
      break;
    case "SETTINGS":
      next = {
        ...model,
        settings: {
          momentum: event.momentum,
          snap: event.snap,
          overscroll: event.overscroll,
          pan: event.pan,
        },
      };
      break;
    case "PAN_START":
      next = pauseFollow(withActive(model, true, model.active.pinch));
      break;
    case "PAN_CHANGE": {
      // Applied whether or not the pan is active: a change can arrive before
      // its start on some platforms. One that arrives during a settle stops
      // the settle first, as a finger landing does; the settle's next frame
      // would otherwise pull the view back onto its own path.
      if (!measured) return model;
      const from = pauseFollow(stopSettle(model));
      const moved = panStep(
        from.window,
        event.dx,
        event.dy,
        from.layout,
        event.dims,
      );
      const band =
        from.settings.overscroll === "rubberBand" && from.phase === "gesturing";
      const x = panOver(
        from.window.x,
        moved.x,
        from.over.x,
        from.constraints.x,
        band,
      );
      const y = panOver(
        from.window.y,
        moved.y,
        from.over.y,
        from.constraints.y,
        band,
      );
      next = {
        ...from,
        window: { x: x.span, y: y.span },
        over:
          x.over === null && y.over === null
            ? NO_OVER
            : { x: x.over, y: y.over },
      };
      break;
    }
    case "PAN_END":
      // Settling means no gesture is active, so this end is a stray one; it
      // never stops a settle.
      if (model.phase === "settling") return model;
      next = withActive(model, false, model.active.pinch);
      if (next.phase === "idle" && measured) {
        next = release(next, event.vx, event.vy);
      }
      break;
    case "PINCH_START":
      next = pauseFollow({
        ...withActive(model, model.active.pan, true),
        pinchScale: 1,
      });
      break;
    case "PINCH_CHANGE": {
      if (!(event.scale > 0) || !Number.isFinite(event.scale)) return model;
      if (!measured) return { ...model, pinchScale: event.scale };
      // A change during a settle stops the settle first, as a pan's does.
      const from = pauseFollow(stopSettle(model));
      // A focal move with no scale change does nothing: translation is the
      // pan gesture's job.
      const window = zoomStep(
        from.window,
        event.scale / from.pinchScale,
        event.focalX,
        event.focalY,
        from.layout,
        event.dims,
        from.constraints,
      );
      // A tagged axis zooms the window on screen and is tagged again.
      const x = zoomOver(window.x, from.over.x, from.constraints.x);
      const y = zoomOver(window.y, from.over.y, from.constraints.y);
      next = {
        ...from,
        pinchScale: event.scale,
        window,
        over: x === null && y === null ? NO_OVER : { x, y },
      };
      break;
    }
    case "PINCH_END":
      if (model.phase === "settling") return model;
      next = { ...withActive(model, model.active.pan, false), pinchScale: 1 };
      if (next.phase === "idle" && measured) next = release(next, 0, 0);
      break;
    case "CANCEL":
      // onFinalize cancels after every end, so a settle that the end started
      // is under way when it arrives.
      if (model.phase === "settling") return model;
      // The window keeps the last committed step.
      next =
        event.gesture === "pan"
          ? withActive(model, false, model.active.pinch)
          : {
              ...withActive(model, model.active.pan, false),
              pinchScale: 1,
            };
      // A window held outside the constraints springs back.
      if (!event.held && next.phase === "idle" && hasOver(next) && measured) {
        next = springBack(next);
      }
      break;
    case "SET_WINDOW": {
      const { x = model.window.x, y = model.window.y } = event.window;
      if (!isViewportSpanValid(x) || !isViewportSpanValid(y)) return model;
      const { settle } = model;
      if (event.window.x === undefined && settle?.kind === "follow") {
        // A move on y alone runs while x follows.
        const to = constrain(
          { x: model.window.x, y: [y[0], y[1]] },
          model.constraints,
        ).y;
        const { duration } = event;
        next =
          duration !== undefined && duration > 0 && Number.isFinite(duration)
            ? {
                ...model,
                settle: {
                  ...settle,
                  y: { from: model.window.y, to, t: 0, duration },
                },
              }
            : {
                ...model,
                window: { x: model.window.x, y: to },
                settle: { ...settle, y: null },
              };
        break;
      }
      next = moveTo(
        event.window.x === undefined ? model : pauseFollow(model),
        { x: [x[0], x[1]], y: [y[0], y[1]] },
        event.duration,
      );
      break;
    }
    case "SET_MATRIX": {
      if (!measured) return model;
      const window = windowFromTransform(
        event.kx,
        event.ky,
        event.tx,
        event.ty,
        model.layout,
      );
      // A write that moves the view stops follow mode, as a pan does; the
      // first read of the matrix is not one.
      const from = event.lead === false ? model : pauseFollow(model);
      // During a gesture the write is adopted and the gesture leads. At rest
      // the chart settles until a frame passes without another write; one
      // during a settle takes over from it.
      if (from.phase === "settling") {
        next = {
          ...from,
          window,
          over: NO_OVER,
          settle: { kind: "adopt", moved: true },
        };
      } else if (from.phase === "idle" && event.lead !== false) {
        next = {
          ...from,
          window,
          over: NO_OVER,
          phase: "settling",
          settle: { kind: "adopt", moved: false },
        };
      } else {
        next = { ...from, window, over: NO_OVER };
      }
      break;
    }
    case "RESET": {
      // With follow mode, a reset goes back to the live edge at the base
      // width, and follows again.
      const { follow } = model;
      if (
        follow !== null &&
        follow.data !== null &&
        measured &&
        model.phase !== "gesturing"
      ) {
        const { duration = 0 } = event;
        const following = startFollow(
          { ...model, follow: { ...follow, on: true } },
          { duration, width: 1 },
        );
        next =
          following.settle?.kind === "follow" &&
          (model.window.y[0] !== IDENTITY_WINDOW.y[0] ||
            model.window.y[1] !== IDENTITY_WINDOW.y[1])
            ? duration > 0 && Number.isFinite(duration)
              ? {
                  ...following,
                  settle: {
                    ...following.settle,
                    y: {
                      from: model.window.y,
                      to: IDENTITY_WINDOW.y,
                      t: 0,
                      duration,
                    },
                  },
                }
              : {
                  ...following,
                  window: { x: following.window.x, y: IDENTITY_WINDOW.y },
                }
            : following;
        break;
      }
      // Under a finger it goes to the live edge at once; follow mode starts
      // when the view is free again.
      if (follow !== null && follow.data !== null && measured) {
        const right = followAim(follow.motion, follow.data);
        next = {
          ...moveTo(
            model,
            { x: followWindowX(follow.data, right, 1), y: IDENTITY_WINDOW.y },
            0,
          ),
          follow: { ...follow, on: true },
        };
        break;
      }
      next = moveTo(model, IDENTITY_WINDOW, event.duration);
      break;
    }
    case "SETTLE_FRAME": {
      const { settle } = model;
      if (settle === null) return model;
      if (settle.kind === "follow") {
        next = followFrame(model, settle, event.dt);
        break;
      }
      if (settle.kind === "adopt") {
        next = settle.moved
          ? { ...model, settle: { kind: "adopt", moved: false } }
          : toIdle(model);
        break;
      }
      if (settle.kind === "momentum") {
        // Without a plot to measure against, the glide ends where it is.
        next = measured
          ? glide(model, settle, Math.max(0, event.dt))
          : toIdle(model);
        break;
      }
      const t = settle.t + Math.max(0, event.dt);
      // The last move ends with a quiet frame, as a glide does, so the phase
      // is still "settling" on the frame that shows it.
      if (!(t < settle.duration)) {
        next = {
          ...model,
          window: settle.to,
          settle: { kind: "adopt", moved: false },
        };
        break;
      }
      const f = easeOutCubic(t / settle.duration);
      next = {
        ...model,
        window: {
          x: lerpSpan(settle.from.x, settle.to.x, f),
          y: lerpSpan(settle.from.y, settle.to.y, f),
        },
        settle: { ...settle, t },
      };
      break;
    }
    case "SETTLE_END":
      if (model.settle === null) return model;
      next =
        model.settle.kind === "ease"
          ? { ...toIdle(model), window: model.settle.to }
          : toIdle(model);
      break;
    case "INTERRUPT":
      // A finger that lands does not stop follow mode: a pan or a pinch
      // that starts does.
      if (model.settle === null || model.settle.kind === "follow") {
        return model;
      }
      next = stopSettle(model);
      break;
    case "UNMOUNT":
      if (
        model.phase === "idle" &&
        !model.active.pan &&
        !model.active.pinch &&
        !hasOver(model)
      ) {
        return model;
      }
      next = {
        ...withActive(model, false, false),
        pinchScale: 1,
        over: NO_OVER,
      };
      break;
    case "FOLLOW": {
      const follow = model.follow ?? NO_FOLLOW;
      if (!event.on) {
        if (model.follow !== null && !follow.on) return model;
        next = { ...model, follow: { ...follow, on: false } };
        // The last frame of the follow shows with the phase still settling.
        if (model.settle?.kind === "follow") {
          next = { ...next, settle: { kind: "adopt", moved: false } };
        }
        break;
      }
      // A finger holds the view: no follow until a resume after it.
      if (model.phase === "gesturing") {
        if (model.follow !== null) return model;
        next = { ...model, follow };
        break;
      }
      if (follow.on && model.settle?.kind === "follow") return model;
      next = startFollow(
        { ...model, follow: { ...follow, on: true } },
        { duration: event.duration ?? FOLLOW_JOIN_DURATION, width: null },
      );
      break;
    }
    case "FOLLOW_SOURCE_LOST": {
      const { follow } = model;
      if (follow === null || follow.data === null) return model;
      next = { ...model, follow: { ...follow, data: null } };
      // The last frame of the follow shows with the phase still settling.
      if (model.settle?.kind === "follow") {
        next = { ...next, settle: { kind: "adopt", moved: false } };
      }
      break;
    }
    case "FOLLOW_DATA": {
      const data: ViewportFollowData = {
        newest: event.newest,
        target: event.target,
        anchor: event.anchor,
        perX: event.perX,
        anchorAt: event.anchorAt,
      };
      if (!isViewportFollowData(data)) return model;
      const follow = model.follow ?? NO_FOLLOW;
      // Only frames measure the time between arrivals, so a follow that
      // does not run measures nothing.
      const motion =
        model.settle?.kind === "follow" && follow.data !== null
          ? followArrival(follow.motion, data)
          : { ...follow.motion, newest: data.newest, since: -1 };
      next = { ...model, follow: { ...follow, data, motion } };
      // Data from a new source can arrive in the last frame of the follow
      // that lost its old one.
      const resumes =
        follow.data === null &&
        model.settle?.kind === "adopt" &&
        !model.settle.moved;
      if ((next.settle === null && next.phase === "idle") || resumes) {
        next = startFollow(next, null);
      }
      break;
    }
    default:
      return model;
  }

  return finish(next);
};

/**
 * Write the window (when `writeWindow`), the phase and the gesture flags
 * that a step changed from `previous`; the matrix is left to the caller.
 * For a model that is not in a viewport group.
 */
export const applyViewportState = (
  model: ViewportModel,
  previous: ViewportModel,
  state: ViewportOutputs,
  writeWindow: boolean,
) => {
  "worklet";
  if (writeWindow) state.window.value = model.window;
  if (model.phase !== previous.phase) state.phase.value = model.phase;
  if (model.active.pan !== previous.active.pan) {
    state.panActive.value = model.active.pan;
  }
  if (model.active.pinch !== previous.active.pinch) {
    state.zoomActive.value = model.active.pinch;
  }
};

/**
 * Write the transform state from the model and return the matrix written.
 * For a model that is not in a viewport group.
 */
export const applyViewportOutputs = (
  model: ViewportModel,
  previous: ViewportModel,
  state: ViewportOutputs,
): Matrix4 => {
  "worklet";
  const matrix = matrixFromWindow(model.window, model.layout);
  applyViewportState(model, previous, state, true);
  state.matrix.value = matrix;
  return matrix;
};
