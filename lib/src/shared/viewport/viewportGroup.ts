/* eslint-disable @typescript-eslint/no-non-null-assertion -- Per-frame worklet
 * math keeps unchecked reads. `ids` and `charts` hold the same keys, and
 * `stepViewportGroup` returns early for an empty group or an unknown or gone
 * chart, so each `charts[id]` read after that finds its chart. Index reads
 * are bounded by their loops. */
import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import {
  createViewportModel,
  hasOver,
  NO_OVER,
  reduceChartViewport,
  sameWindow,
  snappedWindow,
  type ViewportEvent,
  type ViewportModel,
  type ViewportOutputs,
  type ViewportSettings,
} from "./reduceChartViewport";
import { sameViewportSettings } from "./viewportSettings";
import {
  constrain,
  isViewportLayoutMeasured,
  matrixFromWindow,
  sameConstraints,
  sameLayout,
  sameViewportMatrix,
  type ViewportConstraints,
  type ViewportLayout,
  type ViewportWindow,
} from "./viewportMath";

/**
 * One chart on a transformState: what it publishes, and its gestures. The
 * chart sends events and reads the matrix; it holds no viewport of its own.
 */
export type ViewportChart = {
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  /** None keeps the settings the model has. */
  settings: ViewportSettings | undefined;
  pan: boolean;
  pinch: boolean;
  /** The chart's last cumulative pinch scale. */
  pinchScale: number;
  /** The chart's gestures with a finger down (begun, not yet finalized). */
  touches: number;
  /**
   * The chart unmounted while others stay. It keeps its place, and the
   * limits stay as they are, until the next step that is not a mount or an
   * unmount: a chart whose effect runs again (Strict Mode, a new `run`) is
   * back by then, so the reference chart does not change under it.
   */
  gone: boolean;
  /**
   * The chart's last follow data, while it can follow, so that another
   * chart can take over as the source without waiting for new data.
   */
  follow: FollowDataEvent | null;
};

type FollowDataEvent = Extract<ViewportEvent, { type: "FOLLOW_DATA" }>;

/**
 * The one viewport of a transformState, whatever the number of charts that
 * share it: one model, one writer of the matrix.
 *
 * What the charts share is the window, in fractions: each chart shows those
 * fractions of its own plot. The first chart with a layout, in mount order,
 * is the reference: the model runs on its plot layout. The constraints and
 * `overscroll` are the first-mounted chart's, so the limits are the same for
 * every chart, and the matrix that is written is the window on the reference
 * plot. A chart with another plot draws that
 * matrix through `matrixOnPlot`. Momentum, snap and the pan dimensions are
 * those of the chart that sent the last event, so a release settles as that
 * chart is configured.
 *
 * A gesture's pixels are the sender's: before the model sees them they are
 * scaled to the reference plot, so a pan moves the content with the finger
 * and a pinch keeps the content under the fingers on the chart that is
 * touched, and every other chart moves by the same fraction of its own plot.
 */
export type ViewportGroup = {
  model: ViewportModel;
  /** The matrix the group last wrote or adopted; another is an external write. */
  applied: Matrix4 | null;
  /** The window `applied` shows. */
  shown: ViewportWindow;
  /** The charts in the order they mounted. */
  ids: readonly string[];
  /** The chart whose plot layout the model runs on. */
  reference: string | null;
  charts: Readonly<Record<string, ViewportChart>>;
  /** The chart that sent the last event. */
  mover: string | null;
  /**
   * The matrix applied when the last chart left, until a chart's first
   * measured step: a chart with another plot that joins while the state
   * still holds this matrix keeps the window, not the pixels.
   */
  kept: Matrix4 | null;
  /**
   * The chart whose follow data the model moves by: the reference chart,
   * or the first chart that sends some while the reference sends none. A
   * chart that steps when it cannot follow stops being the source.
   */
  followFrom: string | null;
};

/** What every chart on a transformState shares: the first chart's. */
export type ViewportLimits = {
  constraints: ViewportConstraints;
  overscroll: ViewportSettings["overscroll"];
};

/**
 * How far apart two charts' pan bounds may be, as a fraction of the plot,
 * and still count as the same config: bounds are fractions of each chart's
 * own plot, so the same bounds in data units differ a little between charts
 * whose plots differ in size.
 */
const BOUNDS_TOLERANCE = 0.05;

const sameAxisLimits = (
  a: ViewportConstraints["x"],
  b: ViewportConstraints["x"],
) =>
  a.minSpan === b.minSpan &&
  a.maxSpan === b.maxSpan &&
  (a.bounds === null
    ? b.bounds === null
    : b.bounds !== null &&
      Math.abs(a.bounds[0] - b.bounds[0]) <= BOUNDS_TOLERANCE &&
      Math.abs(a.bounds[1] - b.bounds[1]) <= BOUNDS_TOLERANCE);

/**
 * Whether two charts ask for the same limits, so that it does not matter
 * which of them mounted first.
 */
export const sameViewportLimits = (a: ViewportLimits, b: ViewportLimits) =>
  a.overscroll === b.overscroll &&
  sameAxisLimits(a.constraints.x, b.constraints.x) &&
  sameAxisLimits(a.constraints.y, b.constraints.y);

export const createViewportGroup = (): ViewportGroup => {
  "worklet";
  const model = createViewportModel();
  return {
    model,
    applied: null,
    shown: model.window,
    ids: [],
    reference: null,
    charts: {},
    mover: null,
    kept: null,
    followFrom: null,
  };
};

export type ViewportGroupInput = {
  group: ViewportGroup;
  /** The chart that steps; null for a settle frame, which no chart sends. */
  id: string | null;
  /** What that chart publishes now. */
  layout?: ViewportLayout;
  constraints?: ViewportConstraints;
  settings?: ViewportSettings;
  /** The transform state's matrix as it is now. */
  matrix: Matrix4;
  /**
   * The transformState's `follow.following` as it is now, or undefined
   * without follow mode or when this chart cannot follow. A value the model
   * does not hold is a request to follow or to stop.
   */
  following?: boolean;
};

export type ViewportGroupResult = {
  /** The same group when nothing changed. */
  group: ViewportGroup;
  /** The matrix to write to the transform state, or null for none. */
  write: Matrix4 | null;
  /**
   * What to write to `follow.following`: the model's follow intent when the
   * step changed it or answered a request; undefined for nothing.
   */
  following?: boolean;
};

const UNMEASURED: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };

/** Whether a chart other than `id` is mounted. */
const othersStay = (
  ids: readonly string[],
  charts: Readonly<Record<string, ViewportChart>>,
  id: string,
) => {
  "worklet";
  for (const each of ids) {
    if (each !== id && !charts[each]!.gone) return true;
  }
  return false;
};

/** Whether a chart other than `id` has a finger down. */
const otherTouches = (
  ids: readonly string[],
  charts: Readonly<Record<string, ViewportChart>>,
  id: string,
) => {
  "worklet";
  for (const each of ids) {
    if (each !== id && charts[each]!.touches > 0) return true;
  }
  return false;
};

/** Whether a chart other than `id` has that gesture active. */
const otherHas = (
  charts: Readonly<Record<string, ViewportChart>>,
  id: string,
  gesture: "pan" | "pinch",
) => {
  "worklet";
  for (const key of Object.keys(charts)) {
    if (key !== id && charts[key]![gesture]) return true;
  }
  return false;
};

/**
 * The chart whose layout the model runs on: the first chart, or the first
 * measured one while the first chart has no layout.
 */
const referenceChart = (
  ids: readonly string[],
  charts: Readonly<Record<string, ViewportChart>>,
) => {
  "worklet";
  for (const each of ids) {
    if (isViewportLayoutMeasured(charts[each]!.layout)) return each;
  }
  return ids[0]!;
};

/**
 * A gesture event from a chart on the plot `from`, in the pixels of the plot
 * `to` the model runs on: a pan delta and a release velocity scale with the
 * plot's size, and a pinch's focal point keeps its place as a fraction of
 * the plot. Both plots are measured.
 */
const eventOnPlot = (
  event: ViewportEvent,
  from: ViewportLayout,
  to: ViewportLayout,
): ViewportEvent => {
  "worklet";
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  switch (event.type) {
    case "PAN_CHANGE":
      return { ...event, dx: event.dx * sx, dy: event.dy * sy };
    case "PAN_END":
      return { ...event, vx: event.vx * sx, vy: event.vy * sy };
    case "PINCH_START":
    case "PINCH_CHANGE":
      return {
        ...event,
        focalX: to.left + (event.focalX - from.left) * sx,
        focalY: to.top + (event.focalY - from.top) * sy,
      };
    default:
      return event;
  }
};

/** Whether `event` is a chart's gesture or its request to show a window. */
const movesView = (event: ViewportEvent) => {
  "worklet";
  return (
    event.type === "PAN_START" ||
    event.type === "PAN_CHANGE" ||
    event.type === "PAN_END" ||
    event.type === "PINCH_START" ||
    event.type === "PINCH_CHANGE" ||
    event.type === "PINCH_END" ||
    event.type === "SET_WINDOW" ||
    event.type === "RESET"
  );
};

const endsGesture = (event: ViewportEvent) => {
  "worklet";
  return (
    event.type === "PAN_END" ||
    event.type === "PINCH_END" ||
    event.type === "CANCEL" ||
    event.type === "UNMOUNT"
  );
};

type ModelStep = {
  model: ViewportModel;
  applied: Matrix4 | null;
  shown: ViewportWindow;
  write: Matrix4 | null;
};

/**
 * A step on a plot without a layout. A settle stops where it is, as a finger
 * would stop it, so no frame loop runs on a plot it cannot measure. A rubber
 * band keeps its overshoot, as shown, for the spring-back once the plot is
 * measured. A clamp chart holds a window outside its constraints only for a
 * finger, so the stop pulls it inside and onto the snap lattice. A glide
 * that stops here rests on the snap lattice too, as one that ends on a
 * frame: the lattice is in fractions of the window, so it needs no plot. Of the
 * events only a gesture's end counts: the flags and the phase end as on a
 * measured plot, but no settle starts and the window does not move. Nothing
 * is written: the first measured step writes a window that moved here.
 */
const stepUnmeasured = (
  model: ViewportModel,
  layout: ViewportLayout,
  event: ViewportEvent | null,
): ViewportModel => {
  "worklet";
  let stopped =
    model.settle === null
      ? model
      : model.settle.kind === "follow"
        ? // Follow mode waits for a plot (LAYOUT or data starts it again).
          { ...model, phase: "idle" as const, settle: null }
        : reduceChartViewport(model, { type: "INTERRUPT" });
  if (hasOver(stopped) && stopped.settings.overscroll === "rubberBand") {
    if (stopped.window !== model.window) {
      stopped = { ...stopped, window: model.window };
    }
  } else {
    if (hasOver(stopped)) {
      const window = constrain(stopped.window, stopped.constraints);
      stopped = { ...stopped, over: NO_OVER, window };
    }
    if (
      model.settle?.kind === "momentum" ||
      !sameWindow(stopped.window, model.window)
    ) {
      stopped = { ...stopped, window: snappedWindow(stopped) };
    }
  }
  if (event === null || !endsGesture(event)) return stopped;
  if (
    stopped.phase === "idle" &&
    !stopped.active.pan &&
    !stopped.active.pinch &&
    !hasOver(stopped)
  ) {
    return stopped;
  }
  // The reducer sees the unmeasured layout; the model keeps its last
  // measured one.
  const unmeasured = { ...stopped, layout };
  const ended = reduceChartViewport(unmeasured, event);
  return ended === unmeasured ? stopped : { ...ended, layout: stopped.layout };
};

/**
 * One step of the model, in this order:
 * 1. the reference layout, constraints and settings, where they changed;
 * 2. an external write: a matrix that differs from `applied` by more than
 *    float noise becomes SET_MATRIX. The first read starts no settle. With
 *    `rejoins` there is no read: the window stays and is written for the
 *    new plot;
 * 3. the event;
 * 4. a spring-back that waits for the last finger starts when none is down;
 * 5. the write: only when the window or the layout changed, so a step that
 *    moves nothing does not stop a Reanimated animation on the matrix. An
 *    external write that the constraints left as it was is adopted, not
 *    written again, so the animation behind it keeps running.
 */
const stepModel = (
  model: ViewportModel,
  appliedBefore: Matrix4 | null,
  shown: ViewportWindow,
  layout: ViewportLayout,
  constraints: ViewportConstraints,
  settings: ViewportSettings,
  matrix: Matrix4,
  touches: number,
  event: ViewportEvent | null,
  rejoins: boolean,
  followRequest: boolean | undefined,
): ModelStep => {
  "worklet";
  let applied = appliedBefore;
  if (!isViewportLayoutMeasured(layout)) {
    return {
      model: stepUnmeasured(model, layout, event),
      applied,
      shown,
      write: null,
    };
  }
  let next = model;
  if (!sameLayout(next.layout, layout)) {
    next = reduceChartViewport(next, { type: "LAYOUT", ...layout });
  }
  if (!sameConstraints(next.constraints, constraints)) {
    next = reduceChartViewport(next, { type: "CONSTRAINTS", ...constraints });
  }
  if (!sameViewportSettings(next.settings, settings)) {
    next = reduceChartViewport(next, { type: "SETTINGS", ...settings });
  }
  const external =
    !rejoins &&
    (applied === null || !sameViewportMatrix(matrix, applied, layout));
  if (external) {
    next = reduceChartViewport(next, {
      type: "SET_MATRIX",
      kx: matrix[0],
      ky: matrix[5],
      tx: matrix[3],
      ty: matrix[7],
      lead: applied !== null,
    });
  }
  if (followRequest !== undefined) {
    next = reduceChartViewport(next, { type: "FOLLOW", on: followRequest });
  }
  if (event) next = reduceChartViewport(next, event);
  if (
    hasOver(next) &&
    next.phase === "idle" &&
    model.phase === "idle" &&
    touches === 0
  ) {
    next = reduceChartViewport(next, { type: "CANCEL", gesture: "pan" });
  }

  if (!external && next.window === shown && next.layout === model.layout) {
    return { model: next, applied, shown, write: null };
  }
  const derived = matrixFromWindow(next.window, next.layout);
  if (external && sameViewportMatrix(derived, matrix, next.layout)) {
    applied = matrix;
    return { model: next, applied, shown: next.window, write: null };
  }
  return { model: next, applied: derived, shown: next.window, write: derived };
};

/**
 * One step of a transformState's viewport: `id`'s chart joins, leaves or
 * publishes, its event goes to the one model, and the result says what to
 * write. Pure; the hook and the test harness both call it.
 *
 * A chart that is not in the group (it unmounted) changes nothing until it
 * mounts again. The last chart to leave ends the gestures and the settle;
 * the first to join reads the matrix as at a first read, since the view may
 * have moved meanwhile; when it did not move and the joiner's plot is
 * another one, the window stays instead and the matrix is written for that
 * plot, so the view does not depend on which chart is measured first. A
 * chart that leaves while others stay ends only its
 * own gestures, as cancelled ones; a settle goes on. Its place and the limits
 * pass on at the next step that is not a mount or an unmount (the caller
 * runs one: a step with no chart and no event).
 *
 * Each chart has its own gesture slots, so two charts can pan or pinch at
 * once: the model's gesture is active while any chart's is, and only the
 * last end releases.
 */
export const stepViewportGroup = (
  input: ViewportGroupInput,
  event: ViewportEvent | null,
): ViewportGroupResult => {
  "worklet";
  const { group, id, matrix } = input;
  let { model, ids, charts, mover } = group;
  let applied = group.applied;
  let toModel = event;
  let leaves = false;

  if (id === null) {
    if (ids.length === 0) return { group, write: null };
  } else if (
    event?.type !== "MOUNT" &&
    (charts[id] === undefined || charts[id].gone)
  ) {
    return { group, write: null };
  }
  if (event?.type !== "MOUNT" && event?.type !== "UNMOUNT") {
    // The charts that unmounted and did not come back are out now.
    let left = false;
    for (const each of ids) left = left || charts[each]!.gone;
    if (left) {
      const rest: Record<string, ViewportChart> = {};
      for (const each of ids) {
        if (!charts[each]!.gone) rest[each] = charts[each]!;
      }
      ids = ids.filter((each) => rest[each] !== undefined);
      charts = rest;
    }
  }
  if (id !== null) {
    const slot = charts[id];
    const layout = input.layout ?? slot?.layout ?? UNMEASURED;
    const constraints =
      input.constraints ?? slot?.constraints ?? model.constraints;
    const published =
      slot === undefined ||
      !sameLayout(slot.layout, layout) ||
      !sameConstraints(slot.constraints, constraints) ||
      (input.settings === undefined
        ? slot.settings !== undefined
        : slot.settings === undefined ||
          !sameViewportSettings(slot.settings, input.settings));
    let next: ViewportChart =
      slot === undefined
        ? {
            layout,
            constraints,
            settings: input.settings,
            pan: false,
            pinch: false,
            pinchScale: model.pinchScale,
            touches: 0,
            gone: false,
            follow: null,
          }
        : published
          ? { ...slot, layout, constraints, settings: input.settings }
          : slot;

    switch (event?.type) {
      case "MOUNT":
        toModel = null;
        if (slot === undefined) {
          if (ids.length === 0) applied = null;
          ids = [...ids, id];
        } else if (slot.gone || slot.touches !== 0) {
          // A chart that mounts again keeps its place.
          next = { ...next, touches: 0, gone: false };
        }
        break;
      case "UNMOUNT": {
        if (!othersStay(ids, charts, id)) {
          leaves = true;
          break;
        }
        toModel = null;
        next = { ...next, pan: false, pinch: false, touches: 0, gone: true };
        if (mover === id) mover = null;
        // A finger resting on another chart holds an overshoot, as for a
        // CANCEL.
        const held = otherTouches(ids, charts, id);
        if (slot!.pinch && !otherHas(charts, id, "pinch")) {
          model = reduceChartViewport(model, {
            type: "CANCEL",
            gesture: "pinch",
            held,
          });
        }
        if (slot!.pan && !otherHas(charts, id, "pan")) {
          model = reduceChartViewport(model, {
            type: "CANCEL",
            gesture: "pan",
            held,
          });
        }
        break;
      }
      case "INTERRUPT":
        next = { ...next, touches: next.touches + 1 };
        break;
      case "CANCEL":
        next = {
          ...next,
          touches: Math.max(0, next.touches - 1),
          [event.gesture]: false,
        };
        if (otherHas(charts, id, event.gesture)) toModel = null;
        else if (otherTouches(ids, charts, id)) {
          // A finger rests on another chart: a held overshoot waits for it.
          toModel = { ...event, held: true };
        }
        break;
      case "PAN_START":
        if (!next.pan) next = { ...next, pan: true };
        break;
      case "PAN_END":
        if (next.pan) next = { ...next, pan: false };
        if (otherHas(charts, id, "pan")) toModel = null;
        break;
      case "PINCH_START":
        next = { ...next, pinch: true, pinchScale: 1 };
        break;
      case "PINCH_END":
        if (next.pinch) next = { ...next, pinch: false };
        if (otherHas(charts, id, "pinch")) toModel = null;
        break;
      case "PINCH_CHANGE":
        // A plot without a layout ignores the change, as the model does:
        // its focal point is nowhere on a plot.
        if (
          event.scale > 0 &&
          Number.isFinite(event.scale) &&
          isViewportLayoutMeasured(next.layout)
        ) {
          // The model holds one cumulative scale. When another chart's pinch
          // moved it, this chart's change goes in relative to its own last.
          if (next.pinchScale !== model.pinchScale) {
            toModel = {
              ...event,
              scale: model.pinchScale * (event.scale / next.pinchScale),
            };
          }
          next = { ...next, pinchScale: event.scale };
        }
        break;
      default:
        break;
    }
    if (next !== slot) charts = { ...charts, [id]: next };
    // The mover is the chart whose gesture or action moved the view last.
    // A finger that lands or lifts without a gesture, and a chart's layout
    // or props, move nothing: a glide another chart started keeps that
    // chart's settings.
    if (event !== null && movesView(event)) mover = id;
  }

  const first = charts[ids[0]!]!;
  const reference = referenceChart(ids, charts);
  const layout = charts[reference]!.layout;
  const measured = isViewportLayoutMeasured(layout);
  // Follow mode moves by one chart's data, so two charts' maps never take
  // turns: the reference chart's, as the model runs on its plot, or while it
  // sends none (a horizontal or empty chart), the first chart that does.
  let followFrom =
    group.followFrom !== null && ids.includes(group.followFrom)
      ? group.followFrom
      : null;
  // A chart that cannot follow any more (for example, its x axis now places
  // values by index) keeps its place but stops being the source, so another
  // chart's data moves the view.
  if (id !== null && input.following === undefined && followFrom === id) {
    followFrom = null;
  }
  const sent = id === null ? undefined : charts[id];
  if (id !== null && sent !== undefined) {
    const stored =
      input.following === undefined
        ? null
        : event?.type === "FOLLOW_DATA"
          ? event
          : sent.follow;
    if (stored !== sent.follow) {
      charts = { ...charts, [id]: { ...sent, follow: stored } };
    }
  }
  if (toModel?.type === "FOLLOW_DATA" && id !== null) {
    if (id === reference || followFrom === null || followFrom === id) {
      followFrom = id;
    } else {
      toModel = null;
    }
  }
  // No source (it stopped following or left): the reference chart's last
  // data, or the first other chart's, moves the view from now on.
  if (followFrom === null && toModel === null && !leaves) {
    const lead = charts[reference];
    if (lead !== undefined && lead.follow !== null && !lead.gone) {
      followFrom = reference;
      toModel = lead.follow;
    } else {
      for (const each of ids) {
        const chart = charts[each];
        if (chart !== undefined && chart.follow !== null && !chart.gone) {
          followFrom = each;
          toModel = chart.follow;
          break;
        }
      }
    }
  }
  // A chart that cannot follow steps, and no chart sends data: the model's
  // data is from a chart that stopped following or left, and a reset or a
  // resume would go back to its live edge.
  let followLost =
    id !== null &&
    input.following === undefined &&
    followFrom === null &&
    model.follow !== null &&
    model.follow.data !== null;
  for (const each of followLost ? ids : []) {
    const chart = charts[each];
    if (chart !== undefined && chart.follow !== null && !chart.gone) {
      followLost = false;
    }
  }
  if (followLost) {
    model = reduceChartViewport(model, { type: "FOLLOW_SOURCE_LOST" });
  }
  const following = input.following;
  const followBefore = model.follow?.on;
  const followRequest =
    following !== undefined && following !== followBefore
      ? following
      : undefined;
  if (id !== null && toModel !== null && measured) {
    const sender = charts[id]!.layout;
    if (!isViewportLayoutMeasured(sender)) {
      // Pixels of a plot without a layout mean nothing on another plot.
      if (toModel.type === "PAN_CHANGE" || toModel.type === "PINCH_CHANGE") {
        toModel = null;
      } else if (toModel.type === "PAN_END") {
        toModel = { ...toModel, vx: 0, vy: 0 };
      }
    } else if (!sameLayout(sender, layout)) {
      toModel = eventOnPlot(toModel, sender, layout);
    }
  }
  // Another chart's plot becomes the reference (the first chart left, or
  // lost its layout): the window stays, and the step below writes the
  // matrix for the new plot. A glide's velocity is in pixels of the plot, so
  // it is scaled to keep its speed as a fraction of the plot. The old plot
  // is the model's: the chart it came from may be gone by now.
  const { settle } = model;
  if (
    group.reference !== null &&
    group.reference !== reference &&
    settle?.kind === "momentum" &&
    measured &&
    isViewportLayoutMeasured(model.layout) &&
    !sameLayout(model.layout, layout)
  ) {
    model = {
      ...model,
      settle: {
        kind: "momentum",
        vx: (settle.vx * layout.width) / model.layout.width,
        vy: (settle.vy * layout.height) / model.layout.height,
      },
    };
  }
  // The first measured step of a chart that joined when none was left.
  const joins = applied === null && measured;
  const rejoins =
    joins &&
    group.kept !== null &&
    isViewportLayoutMeasured(model.layout) &&
    !sameLayout(model.layout, layout) &&
    sameViewportMatrix(matrix, group.kept, model.layout);
  let kept = joins ? null : group.kept;
  const own =
    (mover === null ? undefined : charts[mover]?.settings) ??
    first.settings ??
    model.settings;
  const overscroll = first.settings?.overscroll ?? model.settings.overscroll;
  const settings = own.overscroll === overscroll ? own : { ...own, overscroll };
  let touches = 0;
  for (const each of ids) touches += charts[each]!.touches;

  const stepped = stepModel(
    model,
    applied,
    group.shown,
    layout,
    first.constraints,
    settings,
    matrix,
    touches,
    toModel,
    rejoins,
    followRequest,
  );
  model = stepped.model;
  // A plot without a layout leaves a request for a later step.
  const followAfter = model.follow?.on;
  const followWrite =
    followAfter !== undefined &&
    (followAfter !== followBefore || (followRequest !== undefined && measured))
      ? followAfter
      : undefined;

  if (leaves) {
    ids = [];
    charts = {};
    mover = null;
    // A chart that left before its first measured step applied nothing.
    kept = stepped.applied ?? kept;
  } else if (
    id !== null &&
    event !== null &&
    (event.type === "PINCH_END" ||
      (event.type === "CANCEL" && event.gesture === "pinch"))
  ) {
    // With no other pinch, the chart's scale is the model's again.
    const pinchScale = otherHas(charts, id, "pinch") ? 1 : model.pinchScale;
    if (charts[id]!.pinchScale !== pinchScale) {
      charts = { ...charts, [id]: { ...charts[id]!, pinchScale } };
    }
  }

  // The reference is the chart whose plot the model last ran on, so a chart
  // that is first but not measured yet takes over when it has a plot.
  const ran = leaves ? null : measured ? reference : group.reference;
  if (
    model === group.model &&
    stepped.applied === group.applied &&
    stepped.shown === group.shown &&
    ids === group.ids &&
    ran === group.reference &&
    charts === group.charts &&
    mover === group.mover &&
    kept === group.kept &&
    followFrom === group.followFrom
  ) {
    return { group, write: null, following: followWrite };
  }

  return {
    group: {
      model,
      applied: stepped.applied,
      shown: stepped.shown,
      ids,
      reference: ran,
      charts,
      mover,
      kept,
      followFrom,
    },
    write: stepped.write,
    following: followWrite,
  };
};

/**
 * Bring the transform state's window, phase and gesture flags in line with
 * the group's model, and `plot` with the plot the model runs on: the
 * reference plot, or null while no chart is on the state or none has been
 * measured. Each is written only when it differs, so they change exactly at
 * the model's transitions. Every step calls this, so the plot a chart
 * converts the matrix from (`matrixOnPlot`) is never an older one than the
 * matrix.
 */
export const applyViewportGroup = (
  group: ViewportGroup,
  state: ViewportOutputs,
  plot: SharedValue<ViewportLayout | null>,
) => {
  "worklet";
  const { model } = group;
  if (state.window.value !== model.window) state.window.value = model.window;
  if (state.phase.value !== model.phase) state.phase.value = model.phase;
  if (state.panActive.value !== model.active.pan) {
    state.panActive.value = model.active.pan;
  }
  if (state.zoomActive.value !== model.active.pinch) {
    state.zoomActive.value = model.active.pinch;
  }
  const next =
    group.ids.length === 0 || !isViewportLayoutMeasured(model.layout)
      ? null
      : model.layout;
  const current = plot.value;
  if (
    next === null
      ? current !== null
      : current === null || !sameLayout(current, next)
  ) {
    plot.value = next;
  }
};
