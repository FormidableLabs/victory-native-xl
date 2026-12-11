/**
 * The press lifecycle as one reducer.
 *
 * The gesture callbacks and a reaction on the chart's data, layout, and
 * transform dispatch events into `reduceChartPress` on the UI thread; it is
 * the only writer of press state. Each chart family's outputs
 * (`applyPressOutputs` for Cartesian, `applyPolarPressOutputs` for polar)
 * then write the press states' shared values from the model. The reducer
 * and the outputs are pure (apart from those writes), worklet-safe, and hold
 * only numbers and plain arrays.
 *
 * Invariants, checked after every event by the sequence runner
 * (test/fixtures/press-sequences.json) and the model test, which name them
 * I1 to I8:
 * - I1 a press state is active exactly when a live touch holds its slot;
 * - I2 a touch id appears at most once across pending fingers and slots;
 * - I3 idle means no pending fingers and no live slots;
 * - I4 matchedIndex is in [-1, data length - 1], and -1 for a live slot only
 *   without data;
 * - I5 a live slot's outputs equal a fresh hit test at its last pointer;
 * - I6 after a data change, every press state without a finger is at init,
 *   or (I6′) shows its selection;
 * - I7 applying the same data change twice equals applying it once;
 * - I8 pending fingers plus live slots never exceed the press states.
 *
 * Selections: each press state may hold one, which survives every gesture,
 * follows its key through data changes, and shows (inactive) whenever no
 * finger drives the state.
 */

export type PressPoint = { x: number; y: number };
export type PressPhase = "idle" | "pending" | "scrubbing";

/** What a chart family's outputs do to press state `i` after a transition. */
export const PRESS_OUTPUT_NONE = 0;
/** Re-run the hit test at the slot's last pointer and mark it active. */
export const PRESS_OUTPUT_APPLY = 1;
/** Deactivate; keep every other output. */
export const PRESS_OUTPUT_FREE = 2;
/** Back to init: inactive, no match, positions 0. */
export const PRESS_OUTPUT_RESET = 3;
/** Inactive, showing the state's selection. */
export const PRESS_OUTPUT_SHOW = 4;
/** Re-run the hit test at the hover pointer and mark it active (state 0). */
export const PRESS_OUTPUT_HOVER = 5;

/** How far a tap may move, in px, both axes combined. */
export const TAP_SLOP = 10;

/**
 * The segment or series a press point names at a datum, in data terms, so a
 * selection shows the same `yIndex` after a layout change: in nearest mode
 * the key hit, else the value-axis value under the point.
 */
export type ChartPressYHit = { key: string | null } | { value: number };

/**
 * A press state's selection. Resolved: `key` is the category value (polar: the
 * label) at `index` and `rank` its occurrence among equal keys. Unresolved
 * (selected before there was data): `key` is null until data makes `index`
 * valid.
 */
export type PressSelection = {
  index: number;
  key: number | string | null;
  rank: number;
  /**
   * For `yIndex`: the segment or series the selecting point named (a tap,
   * `selectOnRelease`, `selectAt`), in data terms so a layout change
   * keeps it; null for one made by index.
   */
  hit: ChartPressYHit | null;
};

export type PressModel = {
  phase: PressPhase;
  /** Fingers down before ACTIVATE, in DOWN order. */
  pending: { id: number; p: PressPoint }[];
  /** Slot i drives press state i: the touch id holding it, or null. */
  slots: (number | null)[];
  /** Per slot, the last pointer in container space (pre-transform). */
  lastPointer: (PressPoint | null)[];
  dataVersion: number;
  /** Per press state, its selection or null. */
  selected: (PressSelection | null)[];
  /**
   * The DOWN point of the first finger since idle, for the tap slop. A tap
   * needs that finger to be the only one pending, so one point is enough.
   */
  tapOrigin: PressPoint | null;
  /** A second finger came down while one was pending; no tap until idle. */
  tapSpoiled: boolean;
  /** The hovering pointer (container space), driving press state 0. */
  hover: PressPoint | null;
  /**
   * The hover pointer while a finger is down. When the press ends it drives
   * state 0 again; after a pinch or a cancelled press it waits for the next
   * pointer move.
   */
  hoverPaused: PressPoint | null;
  /**
   * Output commands from the last transition, one per press state it
   * addresses. After STATES_CHANGED these address the previous states.
   */
  out: number[];
  /**
   * `isSelected` per addressed press state after the last transition: 1, 0,
   * or -1 to leave it (STATES_CHANGED and UNMOUNT, whose states keep their
   * selection for a remount to seed from).
   */
  outSelected: number[];
};

export type PressEvent =
  | { type: "DOWN"; id: number; x: number; y: number }
  | { type: "MOVE"; id: number; x: number; y: number }
  // `cancelled`: from onTouchesCancelled, which is never a tap, whether it
  // arrives before or after FINALIZE.
  | { type: "UP"; id: number; cancelled?: boolean }
  | { type: "ACTIVATE" }
  | { type: "END" }
  | { type: "FINALIZE"; cancelled: boolean }
  | { type: "DATA_CHANGED"; version: number }
  | { type: "LAYOUT_CHANGED" }
  | { type: "TRANSFORM_CHANGED" }
  | {
      type: "STATES_CHANGED";
      n: number;
      /** Per new state, the index its shared values hold as selected. */
      seed?: readonly (number | null)[];
    }
  | { type: "UNMOUNT" }
  | { type: "SELECT"; state: number; index: number }
  /** `selectAt`: select the press hit at a pre-transform point. */
  | { type: "SELECT_POINT"; state: number; x: number; y: number }
  | { type: "CLEAR"; state: number }
  /** A tap at a container-space point, as if recognised from idle. */
  | { type: "TAP"; x: number; y: number }
  | { type: "HOVER"; x: number; y: number }
  | { type: "HOVER_EXIT" };

/**
 * What the reducer needs for selections, taps, hover and press/pinch
 * arbitration, shared by both chart families. The hit functions are worklets
 * built on the UI thread from the current data, layout and transform.
 */
export type PressSelectionContext = {
  /** Selection keys in data order: category values, or polar labels. */
  keys: readonly (number | string)[];
  tap: { enabled: boolean; maxDistance: number };
  selectOnRelease: boolean;
  hover: boolean;
  pinchEnabled: boolean;
  /** A container-space pointer as the pre-transform point hits use. */
  toCanvas: (pointer: PressPoint) => PressPoint;
  /** The press hit at a pre-transform point; -1 without data. */
  nearest: (point: PressPoint) => number;
  /** What a pre-transform point names at datum `index`, for `yIndex`. */
  yHit?: (point: PressPoint, index: number) => ChartPressYHit;
  /** The tap hit at a container-space pointer; -1 for a miss. */
  tapHit: (pointer: PressPoint) => number;
  /**
   * Whether two `yHit`s at datum `index` name the same drawn target, for
   * a tap at container-space `pointer`. A tap on the selected datum clears
   * it only when they do. Absent: it always clears.
   */
  isSameTarget?: (
    index: number,
    a: ChartPressYHit | null,
    b: ChartPressYHit | null,
    pointer: PressPoint,
  ) => boolean;
  /**
   * Whether hover at a container-space pointer misses (polar: off the drawn
   * slices); a miss ends the hover. Absent: hover never misses.
   */
  hoverMisses?: (pointer: PressPoint) => boolean;
};

const filled = <T>(n: number, value: T): T[] => {
  "worklet";
  const values: T[] = [];
  for (let i = 0; i < n; i++) values.push(value);
  return values;
};

export const createPressModel = (n: number, dataVersion = 0): PressModel => {
  "worklet";
  return {
    phase: "idle",
    pending: [],
    slots: filled<number | null>(n, null),
    lastPointer: filled<PressPoint | null>(n, null),
    dataVersion,
    selected: filled<PressSelection | null>(n, null),
    tapOrigin: null,
    tapSpoiled: false,
    hover: null,
    hoverPaused: null,
    out: filled(n, PRESS_OUTPUT_NONE),
    outSelected: filled(n, -1),
  };
};

const isHeld = (model: PressModel, id: number) => {
  "worklet";
  if (model.slots.indexOf(id) !== -1) return true;
  for (let i = 0; i < model.pending.length; i++) {
    if (model.pending[i]?.id === id) return true;
  }
  return false;
};

const countLive = (slots: (number | null)[]) => {
  "worklet";
  let live = 0;
  for (let i = 0; i < slots.length; i++) if (slots[i] !== null) live++;
  return live;
};

/** An idle model of size n that keeps the data version. */
const createPressModelFrom = (model: PressModel, n: number, out: number[]) => {
  "worklet";
  return { ...createPressModel(n, model.dataVersion), out };
};

/** A selection that holds a key; unresolved ones wait for data. */
export const isPressSelectionResolved = (
  selection: PressSelection | null | undefined,
): selection is PressSelection & { key: number | string } => {
  "worklet";
  return !!selection && selection.key !== null;
};

/** Is press state i driven by a finger, or (state 0) by the hover pointer? */
const isDriven = (model: PressModel, i: number) => {
  "worklet";
  return model.slots[i] !== null || (i === 0 && model.hover !== null);
};

const isValidIndex = (keys: readonly unknown[], index: number) => {
  "worklet";
  return Number.isInteger(index) && index >= 0 && index < keys.length;
};

/** `resolve(i)`: the key at i, and its occurrence among equal keys. */
const resolveSelection = (
  keys: readonly (number | string)[],
  index: number,
  hit: ChartPressYHit | null,
): PressSelection => {
  "worklet";
  const key = keys[index] ?? null;
  let rank = 0;
  for (let i = 0; i < index; i++) if (keys[i] === key) rank++;
  return { index, key, rank, hit };
};

/** A selection at a pre-transform point: its datum and what it names. */
const resolveSelectionAt = (
  selection: PressSelectionContext,
  index: number,
  p: PressPoint,
): PressSelection => {
  "worklet";
  return resolveSelection(
    selection.keys,
    index,
    selection.yHit ? selection.yHit(p, index) : null,
  );
};

/**
 * A selection after the data changed: a resolved one moves to the
 * rank-th occurrence of its key (the last one when there are fewer), or is
 * lost; an unresolved one resolves once its index is valid, and is dropped
 * when the new data is non-empty and the index is not.
 */
const remapSelection = (
  selection: PressSelection,
  keys: readonly (number | string)[],
): PressSelection | null => {
  "worklet";
  if (selection.key === null) {
    if (keys.length === 0) return selection;
    return isValidIndex(keys, selection.index)
      ? resolveSelection(keys, selection.index, null)
      : null;
  }
  let found = -1;
  let count = 0;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i] !== selection.key) continue;
    found = i;
    if (count === selection.rank) break;
    count++;
  }
  return found === -1 ? null : resolveSelection(keys, found, null);
};

/**
 * What an undriven state shows: its selection (waiting for data or not), or
 * (FREE) retained values.
 */
const showOrFree = (selected: (PressSelection | null)[], i: number) => {
  "worklet";
  return selected[i] ? PRESS_OUTPUT_SHOW : PRESS_OUTPUT_FREE;
};

/**
 * A live slot is freed (UP, END, FINALIZE): with `selectOnRelease`, the
 * category the finger last showed becomes the selection; otherwise a
 * selected state shows its selection again, and an unselected one keeps
 * its values.
 */
const releaseSlot = (
  model: PressModel,
  selected: (PressSelection | null)[],
  out: number[],
  slot: number,
  selection: PressSelectionContext | undefined,
) => {
  "worklet";
  const pointer = model.lastPointer[slot];
  if (selection && selection.selectOnRelease && pointer) {
    const p = selection.toCanvas(pointer);
    const index = selection.nearest(p);
    if (isValidIndex(selection.keys, index)) {
      selected[slot] = resolveSelectionAt(selection, index, p);
      out[slot] = PRESS_OUTPUT_SHOW;
      return;
    }
  }
  out[slot] = showOrFree(selected, slot);
};

/**
 * A tap at a container-space point, for state 0 only: a hit on the selected
 * category clears it, a hit elsewhere selects it at the tap's canvas point, and
 * a miss clears.
 */
const applyTap = (
  model: PressModel,
  point: PressPoint,
  selection: PressSelectionContext,
): PressModel => {
  "worklet";
  if (model.selected.length === 0) return model;
  const hit = selection.tapHit(point);
  const current = model.selected[0];
  const selected = model.selected.slice();
  const out = model.out.slice();
  const next = isValidIndex(selection.keys, hit)
    ? resolveSelectionAt(selection, hit, selection.toCanvas(point))
    : null;
  const clears =
    next === null ||
    (isPressSelectionResolved(current) &&
      current.index === hit &&
      (!selection.isSameTarget ||
        selection.isSameTarget(hit, current.hit, next.hit, point)));
  selected[0] = clears ? null : next;
  if (!isDriven(model, 0)) {
    out[0] = clears ? PRESS_OUTPUT_RESET : PRESS_OUTPUT_SHOW;
  }
  return { ...model, selected, out };
};

/** The pointer left (or, polar, missed): state 0 shows its selection again. */
const exitHover = (model: PressModel, out: number[]): PressModel => {
  "worklet";
  if (model.hover === null) return { ...model, hoverPaused: null, out };
  if (out.length > 0 && model.slots[0] === null) {
    out[0] = showOrFree(model.selected, 0);
  }
  return { ...model, hover: null, hoverPaused: null, out };
};

const isStateIndex = (model: PressModel, state: number) => {
  "worklet";
  return isValidIndex(model.slots, state);
};

/** One transition, before `isSelected` and the tap bookkeeping are synced. */
const reduceEvent = (
  model: PressModel,
  event: PressEvent,
  selection: PressSelectionContext | undefined,
): PressModel => {
  "worklet";
  const n = model.slots.length;
  const out = filled(n, PRESS_OUTPUT_NONE);
  const unchanged = { ...model, out };

  switch (event.type) {
    case "DOWN": {
      if (isHeld(model, event.id)) return unchanged;
      const p = { x: event.x, y: event.y };

      if (model.phase === "scrubbing") {
        const slot = model.slots.indexOf(null);
        if (slot === -1) return unchanged;
        const slots = model.slots.slice();
        const lastPointer = model.lastPointer.slice();
        slots[slot] = event.id;
        lastPointer[slot] = p;
        out[slot] = PRESS_OUTPUT_APPLY;
        return { ...model, slots, lastPointer, out };
      }

      // A finger takes over from hover until the press ends; hover only
      // drives while idle, so this is the first finger.
      let start = model;
      if (model.hover !== null) {
        start = { ...model, hover: null, hoverPaused: model.hover };
        if (n > 0) out[0] = showOrFree(model.selected, 0);
      }

      // With pinch on, a second finger before the press activates is a
      // pinch. The press drops its pending fingers and the gesture layer
      // fails it, so the pinch wins at any speed.
      if (start.pending.length > 0 && selection && selection.pinchEnabled) {
        return { ...start, phase: "idle", pending: [], out };
      }

      // A second finger while one is pending, accepted or ignored for
      // capacity, means no tap until idle.
      const base =
        start.pending.length > 0 ? { ...start, tapSpoiled: true } : start;

      // idle or pending: wait for ACTIVATE, if there is room
      if (base.pending.length + countLive(base.slots) >= n) {
        return { ...base, out };
      }
      return {
        ...base,
        phase: "pending",
        pending: base.pending.concat([{ id: event.id, p }]),
        tapOrigin: base.phase === "idle" ? p : base.tapOrigin,
        out,
      };
    }

    case "MOVE": {
      const p = { x: event.x, y: event.y };

      if (model.phase === "pending") {
        const pending = model.pending.map((entry) =>
          entry.id === event.id ? { id: entry.id, p } : entry,
        );
        return { ...model, pending, out };
      }

      if (model.phase === "scrubbing") {
        const slot = model.slots.indexOf(event.id);
        if (slot === -1) return unchanged;
        const lastPointer = model.lastPointer.slice();
        lastPointer[slot] = p;
        out[slot] = PRESS_OUTPUT_APPLY;
        return { ...model, lastPointer, out };
      }

      return unchanged;
    }

    case "UP": {
      if (model.phase === "pending") {
        const pending = model.pending.filter((entry) => entry.id !== event.id);
        // Every pending finger lifted before activation: back to idle, so a
        // late ACTIVATE cannot mark the press active (#656).
        const next: PressModel = {
          ...model,
          phase: pending.length ? "pending" : "idle",
          pending,
          out,
        };
        // A tap: the only finger since idle, lifted (not cancelled) within
        // the slop of where it came down.
        const only = model.pending.length === 1 ? model.pending[0] : undefined;
        const origin = model.tapOrigin;
        if (
          selection &&
          selection.tap.enabled &&
          !event.cancelled &&
          !model.tapSpoiled &&
          only !== undefined &&
          only.id === event.id &&
          origin !== null &&
          Math.hypot(only.p.x - origin.x, only.p.y - origin.y) <= TAP_SLOP
        ) {
          return applyTap(next, origin, selection);
        }
        return next;
      }

      if (model.phase === "scrubbing") {
        const slot = model.slots.indexOf(event.id);
        if (slot === -1) return unchanged;
        const slots = model.slots.slice();
        const lastPointer = model.lastPointer.slice();
        const selected = model.selected.slice();
        releaseSlot(model, selected, out, slot, selection);
        slots[slot] = null;
        lastPointer[slot] = null;
        return {
          ...model,
          // No handover: the last finger up ends the press, so a late END or
          // FINALIZE is a no-op.
          phase: countLive(slots) ? "scrubbing" : "idle",
          slots,
          lastPointer,
          selected,
          out,
        };
      }

      return unchanged;
    }

    case "ACTIVATE": {
      if (model.phase !== "pending") return unchanged;
      const slots = model.slots.slice();
      const lastPointer = model.lastPointer.slice();
      for (let i = 0; i < model.pending.length; i++) {
        const slot = slots.indexOf(null);
        if (slot === -1) break;
        const entry = model.pending[i];
        if (entry === undefined) continue;
        slots[slot] = entry.id;
        lastPointer[slot] = entry.p;
        out[slot] = PRESS_OUTPUT_APPLY;
      }
      return {
        ...model,
        phase: countLive(slots) ? "scrubbing" : "idle",
        pending: [],
        slots,
        lastPointer,
        out,
      };
    }

    case "END":
    case "FINALIZE": {
      if (model.phase === "idle") return unchanged;
      // Values are retained; only isActive drops, or the selection shows
      // again.
      const selected = model.selected.slice();
      for (let i = 0; i < n; i++) {
        if (model.slots[i] !== null) {
          releaseSlot(model, selected, out, i, selection);
        }
      }
      return {
        ...createPressModelFrom(model, n, out),
        selected,
        hoverPaused: model.hoverPaused,
      };
    }

    case "UNMOUNT": {
      // Selections stay: the shared values keep isSelected and
      // matchedIndex, so a remount re-seeds from them.
      for (let i = 0; i < n; i++) {
        if (isDriven(model, i)) out[i] = showOrFree(model.selected, i);
      }
      return {
        ...createPressModelFrom(model, n, out),
        selected: model.selected,
      };
    }

    case "DATA_CHANGED": {
      // Live slots re-hit at their last pointer (idempotent for identical
      // content), hover re-hits at its pointer, selections remap by key and
      // show again; every other press state goes back to init. Pending
      // fingers stay down.
      const selected = selection
        ? model.selected.map((entry) =>
            entry === null ? null : remapSelection(entry, selection.keys),
          )
        : model.selected;
      for (let i = 0; i < n; i++) {
        if (model.slots[i] !== null) out[i] = PRESS_OUTPUT_APPLY;
        else if (i === 0 && model.hover !== null) out[i] = PRESS_OUTPUT_HOVER;
        else if (selected[i]) out[i] = PRESS_OUTPUT_SHOW;
        else out[i] = PRESS_OUTPUT_RESET;
      }
      return { ...model, dataVersion: event.version, selected, out };
    }

    case "LAYOUT_CHANGED": {
      // Positions follow the layout: live slots and hover re-hit, and
      // selections (resolved now if they were waiting for data) show again.
      const selected = selection
        ? model.selected.map((entry) =>
            entry !== null && entry.key === null
              ? remapSelection(entry, selection.keys)
              : entry,
          )
        : model.selected;
      for (let i = 0; i < n; i++) {
        if (model.slots[i] !== null) out[i] = PRESS_OUTPUT_APPLY;
        else if (i === 0 && model.hover !== null) out[i] = PRESS_OUTPUT_HOVER;
        else if (selected[i]) out[i] = PRESS_OUTPUT_SHOW;
      }
      return { ...model, selected, out };
    }

    case "TRANSFORM_CHANGED": {
      // Selections are in pre-transform positions: they never change.
      for (let i = 0; i < n; i++) {
        if (model.slots[i] !== null) out[i] = PRESS_OUTPUT_APPLY;
        else if (i === 0 && model.hover !== null) out[i] = PRESS_OUTPUT_HOVER;
      }
      return { ...model, out };
    }

    case "STATES_CHANGED": {
      // Deactivate the states being replaced; the new ones start idle, with
      // the selections their shared values hold (`seed`), resolved now if
      // the data allows.
      for (let i = 0; i < n; i++) {
        if (isDriven(model, i)) out[i] = PRESS_OUTPUT_FREE;
      }
      const next = createPressModelFrom(model, event.n, out);
      const seed = event.seed;
      if (!selection || !seed) return next;
      const keys = selection.keys;
      const selected = next.selected.slice();
      for (let i = 0; i < event.n; i++) {
        const index = seed[i];
        if (index === null || index === undefined) continue;
        if (isValidIndex(keys, index)) {
          selected[i] = resolveSelection(keys, index, null);
        } else if (keys.length === 0 && Number.isInteger(index) && index >= 0) {
          selected[i] = { index, key: null, rank: 0, hit: null };
        }
      }
      return { ...next, selected };
    }

    case "SELECT": {
      if (!selection || !isStateIndex(model, event.state)) return unchanged;
      const keys = selection.keys;
      const selected = model.selected.slice();
      if (keys.length === 0) {
        // Before data: wait for it, selected with its index and init
        // values.
        if (!Number.isInteger(event.index) || event.index < 0) return unchanged;
        selected[event.state] = {
          index: event.index,
          key: null,
          rank: 0,
          hit: null,
        };
        if (!isDriven(model, event.state)) out[event.state] = PRESS_OUTPUT_SHOW;
        return { ...model, selected, out };
      }
      if (!isValidIndex(keys, event.index)) return unchanged;
      selected[event.state] = resolveSelection(keys, event.index, null);
      if (!isDriven(model, event.state)) out[event.state] = PRESS_OUTPUT_SHOW;
      return { ...model, selected, out };
    }

    case "SELECT_POINT": {
      if (!selection || !isStateIndex(model, event.state)) return unchanged;
      // `selectAt`: the point is in pre-transform canvas space, as the
      // positions it is compared with.
      const p = { x: event.x, y: event.y };
      const index = selection.nearest(p);
      if (!isValidIndex(selection.keys, index)) return unchanged;
      const selected = model.selected.slice();
      selected[event.state] = resolveSelectionAt(selection, index, p);
      if (!isDriven(model, event.state)) out[event.state] = PRESS_OUTPUT_SHOW;
      return { ...model, selected, out };
    }

    case "CLEAR": {
      if (!isStateIndex(model, event.state)) return unchanged;
      const selected = model.selected.slice();
      selected[event.state] = null;
      if (!isDriven(model, event.state)) out[event.state] = PRESS_OUTPUT_RESET;
      return { ...model, selected, out };
    }

    case "TAP": {
      if (!selection || !selection.tap.enabled || model.phase !== "idle") {
        return unchanged;
      }
      return applyTap(unchanged, { x: event.x, y: event.y }, selection);
    }

    case "HOVER": {
      if (!selection || !selection.hover || n === 0) return unchanged;
      const p = { x: event.x, y: event.y };
      const misses = !!selection.hoverMisses && selection.hoverMisses(p);
      // A finger wins over hover: remember the pointer for the press's end.
      if (model.phase !== "idle") {
        return { ...model, hoverPaused: misses ? null : p, out };
      }
      if (misses) return exitHover(model, out);
      out[0] = PRESS_OUTPUT_HOVER;
      return { ...model, hover: p, hoverPaused: null, out };
    }

    case "HOVER_EXIT":
      return exitHover(model, out);

    default:
      return unchanged;
  }
};

/**
 * Whether a DOWN dropped the pending fingers for a pinch. Only that case
 * empties `pending` on a DOWN; the press gesture then fails so the pinch can
 * activate.
 */
export const pressYieldsToPinch = (prev: PressModel, next: PressModel) => {
  "worklet";
  return prev.pending.length > 0 && next.pending.length === 0;
};

/**
 * Whether `event` cleared a selection that waited for data because the data
 * does not have its index: a data or layout change that resolved a waiting
 * selection to nothing, or new states whose seed index the data at hand lacks.
 * A seed that is not a non-negative integer was never a selection.
 */
export const clearsWaitingSelection = (
  prev: PressModel,
  event: PressEvent,
  next: PressModel,
) => {
  "worklet";
  for (let i = 0; i < next.selected.length; i++) {
    if (next.selected[i] !== null) continue;
    if (event.type === "STATES_CHANGED") {
      const index = event.seed?.[i];
      if (typeof index === "number" && Number.isInteger(index) && index >= 0) {
        return true;
      }
    } else if (
      (event.type === "DATA_CHANGED" || event.type === "LAYOUT_CHANGED") &&
      prev.selected[i]?.key === null
    ) {
      return true;
    }
  }
  return false;
};

export const reduceChartPress = (
  model: PressModel,
  event: PressEvent,
  selection?: PressSelectionContext,
): PressModel => {
  "worklet";
  const reduced = reduceEvent(model, event, selection);
  // Back at idle, the next finger starts a new tap.
  let next =
    reduced.phase === "idle"
      ? { ...reduced, tapOrigin: null, tapSpoiled: false }
      : reduced;
  // A press that ended drives state 0 from the paused hover again. A pinch
  // that took the fingers, or a cancelled press, leaves fingers down: hover
  // waits for the next pointer move.
  if (
    next.hoverPaused !== null &&
    next.phase === "idle" &&
    model.phase !== "idle" &&
    (event.type === "END" ||
      ((event.type === "FINALIZE" || event.type === "UP") && !event.cancelled))
  ) {
    const out = next.out.slice();
    if (out.length > 0) out[0] = PRESS_OUTPUT_HOVER;
    next = { ...next, hover: next.hoverPaused, hoverPaused: null, out };
  }
  // A re-hit at a still pointer misses too (polar: the slices moved away).
  if (
    next.hover !== null &&
    next.out[0] === PRESS_OUTPUT_HOVER &&
    selection?.hoverMisses?.(next.hover)
  ) {
    next = exitHover(next, next.out.slice());
  }
  // After STATES_CHANGED the outputs address the states being replaced,
  // whose isSelected stays as it is for a remount to read. A chart that
  // passes no selection context never writes isSelected.
  if (!selection || event.type === "STATES_CHANGED") {
    return { ...next, outSelected: filled(next.out.length, -1) };
  }
  const outSelected: number[] = [];
  for (let i = 0; i < next.selected.length; i++) {
    outSelected.push(next.selected[i] ? 1 : 0);
  }
  return { ...next, outSelected };
};
