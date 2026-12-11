/**
 * The press harness's family-neutral core: fixture parsing, steps, the
 * random generator and model invariants. It imports nothing from a chart
 * family, so polar tests can use it.
 */
import { expect } from "vitest";
import type { Matrix4 } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import {
  type PressEvent,
  type PressModel,
  type PressPoint,
  type PressSelection,
} from "../../src/shared/press/reduceChartPress";
import { identity4, setScale, setTranslate } from "../../src/utils/transform";
import { fieldOf } from "../utils/fixtureFields";

/**
 * Whether a reset (data change while not pressed) restores the hook's init
 * values, not only positions and indices. Checked by invariant I6.
 */
export const RESET_RESTORES_INIT = true;

// ---------------------------------------------------------------------------
// Fixture parsing. Unknown keys and event names throw.
// ---------------------------------------------------------------------------

/** `chartPressConfig.hitMode`. */
export type HitMode = "category" | "nearest";
export const HIT_MODES: HitMode[] = ["category", "nearest"];
const isHitMode = (value: unknown): value is HitMode =>
  HIT_MODES.some((mode) => mode === value);
/** `chartPressConfig.tap.target`. */
export type TapTarget = "lane" | "mark";
export const TAP_TARGETS: TapTarget[] = ["lane", "mark"];

/** A registered library-mark shape, canvas (pre-transform) coordinates. */
export type HitShape =
  | { kind: "rect"; anchor: number; x: number; y: number; w: number; h: number }
  | { kind: "circle"; anchor: number; cx: number; cy: number; r: number };

export type PressFixtureData = {
  orientation: "vertical" | "horizontal";
  ox: number[];
  ix: number[];
  y: Record<string, { o: number[]; i: number[] }>;
  plotBounds: { left: number; right: number; top: number; bottom: number };
  /** hit-mode-sequences.json only: the shapes marks register. */
  shapes?: HitShape[];
};

export type PressInit = { x: number; y: Record<string, number> };

export type PressExpect = {
  phase?: string;
  isActive?: boolean[];
  matchedIndex?: number[];
  slots?: (number | null)[];
  dataVersion?: number;
  xValue?: (number | "init")[];
  invariants?: "all";
  isSelected?: boolean[];
  selected?: (number | null)[];
  yIndex?: number[];
  hover?: boolean;
};

/** The chart options a sequence runs with (the press context). */
export type PressOptions = {
  tap: boolean;
  /** As given; unset, the default (see getMaxDistanceOracle). */
  maxDistance?: number;
  selectOnRelease: boolean;
  hover: boolean;
  pinch: boolean;
  hitMode: HitMode;
  /** What a tap must hit; unset, taps find their datum by `hitMode`. */
  tapTarget?: TapTarget;
  geometry: "scale" | "fixed";
};

export const DEFAULT_PRESS_OPTIONS: PressOptions = {
  tap: false,
  selectOnRelease: false,
  hover: false,
  pinch: false,
  hitMode: "category",
  geometry: "scale",
};

/**
 * The tap's `maxDistance`; unset, negative or `NaN` takes the
 * default, `Infinity`, or 0 with a tap target.
 */
export const getMaxDistanceOracle = (options: PressOptions) => {
  const value = options.maxDistance;
  if (value === undefined || Number.isNaN(value) || value < 0) {
    return options.tapTarget ? 0 : Infinity;
  }
  return value;
};

export type PressRandom = {
  seed: number;
  steps: number;
  maxFingers: number;
  pressStates: number;
  fixtures: string[];
  /** Selection rows: mix in taps and hover; arrays run once per value. */
  tap?: boolean;
  hover?: boolean;
  pinch?: boolean | boolean[];
  selectOnRelease?: boolean | boolean[];
};

export type PressSequence = {
  id: string;
  name: string;
  pressStates?: number;
  data?: string;
  events?: unknown[][];
  expect: PressExpect;
  expectPrevious?: PressExpect;
  random?: PressRandom;
  tap?: boolean;
  maxDistance?: number;
  selectOnRelease?: boolean;
  hover?: boolean;
  pinch?: boolean;
  /** hit-mode-sequences.json only. */
  hitMode?: HitMode;
  tapTarget?: TapTarget;
  geometry?: "scale" | "fixed";
};

/** A sequence's options, defaults for the keys it leaves out. */
export const getPressOptions = (
  sequence: Partial<PressOptions>,
): PressOptions => ({
  tap: sequence.tap ?? false,
  maxDistance: sequence.maxDistance,
  selectOnRelease: sequence.selectOnRelease ?? false,
  hover: sequence.hover ?? false,
  pinch: sequence.pinch ?? false,
  hitMode: sequence.hitMode ?? "category",
  tapTarget: sequence.tapTarget,
  geometry: sequence.geometry ?? "scale",
});

export type PressFixtureFile = {
  version: number;
  notes: string[];
  fixtures: Record<string, PressFixtureData>;
  init: PressInit;
  sequences: PressSequence[];
};

export const assertKeys = (
  value: unknown,
  allowed: string[],
  where: string,
) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${where}: expected an object`);
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new Error(`${where}: unknown key "${key}"`);
    }
  }
};

const EXPECT_KEYS = [
  "phase",
  "isActive",
  "matchedIndex",
  "slots",
  "dataVersion",
  "xValue",
  "invariants",
  "isSelected",
  "selected",
  "yIndex",
  "hover",
];

export const SEQUENCE_KEYS = [
  "id",
  "name",
  "pressStates",
  "data",
  "events",
  "expect",
  "expectPrevious",
  "random",
  "tap",
  "maxDistance",
  "selectOnRelease",
  "hover",
  "pinch",
];

export const RANDOM_KEYS = [
  "seed",
  "steps",
  "maxFingers",
  "pressStates",
  "fixtures",
  "tap",
  "hover",
  "pinch",
  "selectOnRelease",
];

const SHAPE_KEYS: Record<HitShape["kind"], string[]> = {
  rect: ["kind", "anchor", "x", "y", "w", "h"],
  circle: ["kind", "anchor", "cx", "cy", "r"],
};

const parseShape = (shape: unknown, where: string) => {
  const kind = fieldOf(shape, "kind");
  if (kind !== "rect" && kind !== "circle") {
    throw new Error(`${where}: unknown shape kind "${String(kind)}"`);
  }
  assertKeys(shape, SHAPE_KEYS[kind], where);
  for (const key of SHAPE_KEYS[kind].slice(1)) {
    num(fieldOf(shape, key), `${where}.${key}`);
  }
};

/**
 * Parse a press fixture file. `hitModes` (hit-mode-sequences.json) also
 * allows the sequence keys `hitMode`, `tapTarget` and `geometry`, the fixture key
 * `shapes`, and the event HIT_MODE_CHANGED (parsePressEvent).
 */
export const parsePressFixture = (
  raw: unknown,
  { hitModes = false }: { hitModes?: boolean } = {},
): PressFixtureFile => {
  assertKeys(
    raw,
    ["version", "notes", "fixtures", "init", "sequences"],
    "file",
  );
  // The checks below cover the keys and some values; the cast trusts the
  // fixture for the values they skip.
  const file = raw as PressFixtureFile;
  if (file.version !== 1) {
    throw new Error(`file: unknown version ${String(file.version)}`);
  }

  for (const [name, fixture] of Object.entries(file.fixtures)) {
    assertKeys(
      fixture,
      ["orientation", "ox", "ix", "y", "plotBounds"].concat(
        hitModes ? ["shapes"] : [],
      ),
      `fixture ${name}`,
    );
    fixture.shapes?.forEach((shape, index) =>
      parseShape(shape, `fixture ${name}.shapes[${index}]`),
    );
    for (const [key, series] of Object.entries(fixture.y)) {
      assertKeys(series, ["o", "i"], `fixture ${name}.y.${key}`);
    }
    assertKeys(
      fixture.plotBounds,
      ["left", "right", "top", "bottom"],
      `fixture ${name}.plotBounds`,
    );
  }
  assertKeys(file.init, ["x", "y"], "init");

  for (const sequence of file.sequences) {
    const where = `sequence ${sequence.id}`;
    assertKeys(
      sequence,
      SEQUENCE_KEYS.concat(
        hitModes ? ["hitMode", "tapTarget", "geometry"] : [],
      ),
      where,
    );
    if (
      sequence.hitMode !== undefined &&
      !HIT_MODES.includes(sequence.hitMode)
    ) {
      throw new Error(
        `${where}: unknown hitMode "${String(sequence.hitMode)}"`,
      );
    }
    if (
      sequence.tapTarget !== undefined &&
      !TAP_TARGETS.includes(sequence.tapTarget)
    ) {
      throw new Error(
        `${where}: unknown tapTarget "${String(sequence.tapTarget)}"`,
      );
    }
    if (
      sequence.geometry !== undefined &&
      sequence.geometry !== "scale" &&
      sequence.geometry !== "fixed"
    ) {
      throw new Error(
        `${where}: unknown geometry "${String(sequence.geometry)}"`,
      );
    }
    assertKeys(sequence.expect, EXPECT_KEYS, `${where}.expect`);
    if (sequence.expectPrevious) {
      assertKeys(
        sequence.expectPrevious,
        EXPECT_KEYS,
        `${where}.expectPrevious`,
      );
    }
    if (sequence.random) {
      assertKeys(sequence.random, RANDOM_KEYS, `${where}.random`);
      for (const name of sequence.random.fixtures)
        getFixture(file, name, where);
    }
    if (sequence.data !== undefined) getFixture(file, sequence.data, where);
  }

  return file;
};

export const getFixture = <F>(
  file: { fixtures: Record<string, F> },
  name: unknown,
  where: string,
): F => {
  const fixture = typeof name === "string" ? file.fixtures[name] : undefined;
  if (!fixture) throw new Error(`${where}: unknown fixture "${String(name)}"`);
  return fixture;
};

/** What the runner's world looks like apart from the reducer. */
export type PressWorld = {
  fixture: PressFixtureData;
  transform: Matrix4 | undefined;
};

/**
 * A step the runner feeds to the reducer, plus how the world changes first
 * (new data, layout, or transform).
 */
export type PressStep<F = PressFixtureData> = {
  event: PressEvent;
  fixture?: F;
  transform?: Matrix4;
  /** STATES_CHANGED keeps the current states and reads their seed. */
  readSeed?: boolean;
  /** HIT_MODE_CHANGED: the chart's hitMode prop changes first. */
  hitMode?: HitMode;
};

export const num = (value: unknown, where: string) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${where}: expected a number, got ${String(value)}`);
  }
  return value;
};

export const parsePressEvent = <F = PressFixtureData>(
  file: { fixtures: Record<string, F> },
  raw: unknown[],
  where: string,
  { hitModes = false }: { hitModes?: boolean } = {},
): PressStep<F> => {
  const [name, ...args] = raw;
  const arity = (count: number) => {
    if (args.length !== count) {
      throw new Error(`${where}: ${String(name)} takes ${count} arguments`);
    }
  };

  /** The optional trailing press state index (default 0). */
  const stateAt = (index: number) => {
    if (args.length > index + 1) {
      throw new Error(`${where}: ${String(name)} takes too many arguments`);
    }
    return args.length === index + 1 ? num(args[index], where) : 0;
  };

  switch (name) {
    case "DOWN":
    case "MOVE":
      arity(3);
      return {
        event: {
          type: name,
          id: num(args[0], where),
          x: num(args[1], where),
          y: num(args[2], where),
        },
      };
    case "UP":
      arity(1);
      return { event: { type: "UP", id: num(args[0], where) } };
    case "UP_CANCELLED":
      arity(1);
      return {
        event: { type: "UP", id: num(args[0], where), cancelled: true },
      };
    case "ACTIVATE":
    case "END":
    case "UNMOUNT":
    case "HOVER_EXIT":
      arity(0);
      return { event: { type: name } };
    case "TAP":
    case "HOVER":
      arity(2);
      return {
        event: { type: name, x: num(args[0], where), y: num(args[1], where) },
      };
    case "SELECT":
      if (args[0] === "point") {
        return {
          event: {
            type: "SELECT_POINT",
            x: num(args[1], where),
            y: num(args[2], where),
            state: stateAt(3),
          },
        };
      }
      return {
        event: {
          type: "SELECT",
          index: num(args[0], where),
          state: stateAt(1),
        },
      };
    case "CLEAR":
      return { event: { type: "CLEAR", state: stateAt(0) } };
    case "FINALIZE":
      arity(1);
      if (typeof args[0] !== "boolean") {
        throw new Error(`${where}: FINALIZE takes a boolean`);
      }
      return { event: { type: "FINALIZE", cancelled: args[0] } };
    case "DATA_CHANGED":
      arity(2);
      return {
        event: { type: "DATA_CHANGED", version: num(args[1], where) },
        fixture: getFixture(file, args[0], where),
      };
    case "LAYOUT_CHANGED":
      arity(1);
      return {
        event: { type: "LAYOUT_CHANGED" },
        fixture: getFixture(file, args[0], where),
      };
    case "TRANSFORM_CHANGED":
      arity(4);
      return {
        event: { type: "TRANSFORM_CHANGED" },
        transform: makeTransform(
          num(args[0], where),
          num(args[1], where),
          num(args[2], where),
          num(args[3], where),
        ),
      };
    case "STATES_CHANGED": {
      if (args.length !== 1 && args.length !== 2) {
        throw new Error(`${where}: STATES_CHANGED takes 1 or 2 arguments`);
      }
      const n = num(args[0], where);
      if (args.length === 1) return { event: { type: "STATES_CHANGED", n } };
      // "read": the seed the chart reads from the current states' shared
      // values (readPressSelectionSeed), filled in by the runner.
      if (args[1] === "read") {
        return { event: { type: "STATES_CHANGED", n }, readSeed: true };
      }
      const seed = args[1];
      if (
        !Array.isArray(seed) ||
        seed.length !== n ||
        !seed.every((entry) => entry === null || typeof entry === "number")
      ) {
        throw new Error(`${where}: STATES_CHANGED seed must be ${n} indices`);
      }
      return {
        event: {
          type: "STATES_CHANGED",
          n,
          seed: seed,
        },
      };
    }
    case "HIT_MODE_CHANGED": {
      if (!hitModes) break;
      arity(1);
      const mode = args[0];
      if (!isHitMode(mode)) {
        throw new Error(`${where}: unknown hitMode "${String(mode)}"`);
      }
      // The chart republishes its press layout with the new mode, which the
      // press sees as LAYOUT_CHANGED: live slots re-hit.
      return { event: { type: "LAYOUT_CHANGED" }, hitMode: mode };
    }
  }
  throw new Error(`${where}: unknown event "${String(name)}"`);
};

export const makeTransform = (kx: number, ky: number, tx: number, ty: number) =>
  setTranslate(setScale(identity4, kx, ky), tx, ty);

export type PressSnapshot = {
  isActive: boolean;
  matchedIndex: number;
  yIndex: number;
  x: [number, number];
  y: Record<string, [number, number]>;
};

export const initSnapshot = (
  init: PressInit,
  restoreValues: boolean,
  of: PressSnapshot,
) => {
  const y: Record<string, [number, number]> = {};
  for (const key in of.y) {
    y[key] = [restoreValues ? init.y[key]! : of.y[key]![0], 0];
  }
  return {
    isActive: false,
    matchedIndex: -1,
    yIndex: -1,
    x: [restoreValues ? init.x : of.x[0], 0],
    y,
  };
};

/** A resolved selection: one that holds a key. */
export const isResolved = (
  selection: PressSelection | null | undefined,
): selection is PressSelection & { key: number | string } =>
  !!selection && selection.key !== null;

/**
 * The runner's own record of the current touch sequence, for the tap check:
 * the DOWN point of the first finger since idle, and whether a second
 * finger came down while one was pending. Kept apart from the model
 * so the oracle does not read the reducer's bookkeeping.
 */
export type TapTrack = { origin: PressPoint | null; spoiled: boolean };

/** The tap `step` makes, or null: the tap recognition rule, replicated. */
export const getRecognisedTap = (
  track: TapTrack,
  previous: PressModel,
  step: PressStep,
  options: PressOptions,
): PressPoint | null => {
  const event = step.event;
  if (!options.tap) return null;
  if (event.type === "TAP") {
    return previous.phase === "idle" ? { x: event.x, y: event.y } : null;
  }
  if (
    event.type !== "UP" ||
    event.cancelled ||
    previous.phase !== "pending" ||
    track.spoiled ||
    !track.origin ||
    previous.pending.length !== 1 ||
    previous.pending[0]!.id !== event.id
  ) {
    return null;
  }
  const { p } = previous.pending[0]!;
  const origin = track.origin;
  return Math.hypot(p.x - origin.x, p.y - origin.y) <= TAP_SLOP ? origin : null;
};

/** The tap track after `step` took `previous` to `model`. */
export const updateTapTrack = (
  track: TapTrack,
  previous: PressModel,
  model: PressModel,
  step: PressStep,
): TapTrack => {
  if (model.phase === "idle") return { origin: null, spoiled: false };
  const event = step.event;
  if (event.type !== "DOWN") return track;
  const held =
    previous.pending.some((entry) => entry.id === event.id) ||
    previous.slots.includes(event.id);
  if (held) return track;
  if (previous.pending.length > 0) return { ...track, spoiled: true };
  if (previous.phase === "idle") {
    return { origin: { x: event.x, y: event.y }, spoiled: false };
  }
  return track;
};

/** The tap slop, in px, both axes combined. */
export const TAP_SLOP = 10;

// ---------------------------------------------------------------------------
// Invariants I1-I8 (listed in src/shared/press/reduceChartPress.ts), with
// the hover and selection rules on top
// ---------------------------------------------------------------------------

/** I1-I3 and I8: the model and the press states' `isActive` agree. */
export const checkModelInvariants = ({
  model,
  states,
  where,
}: {
  model: PressModel;
  states: readonly { isActive: SharedValue<boolean> }[];
  where: string;
}) => {
  const n = model.slots.length;
  const live = model.slots.filter((slot) => slot !== null).length;

  expect(states.length, `${where}: states match slots`).toBe(n);
  expect(model.lastPointer.length, `${where}: lastPointer length`).toBe(n);

  // I1 with hover:
  // isActive[i] === (slots[i] !== null || (i === 0 && hover !== null))
  const hover = model.hover ?? null;
  states.forEach((state, i) => {
    expect(state.isActive.value, `${where}: I1 with hover, slot ${i}`).toBe(
      model.slots[i] !== null || (i === 0 && hover !== null),
    );
    expect(model.lastPointer[i] !== null, `${where}: I1 pointer ${i}`).toBe(
      model.slots[i] !== null,
    );
  });

  // I2: a touch id appears at most once across pending and slots
  const ids = [
    ...model.pending.map((entry) => entry.id),
    ...model.slots.filter((slot): slot is number => slot !== null),
  ];
  expect(new Set(ids).size, `${where}: I2 ids ${ids.join(",")}`).toBe(
    ids.length,
  );

  // I3: idle <=> nothing pending and no live slots; and the other phases agree
  expect(
    model.phase === "idle",
    `${where}: I3 idle with pending ${model.pending.length}, live ${live}`,
  ).toBe(model.pending.length === 0 && live === 0);
  if (model.phase === "pending") {
    expect(live, `${where}: I3 pending has no live slots`).toBe(0);
  }
  if (model.phase === "scrubbing") {
    expect(model.pending.length, `${where}: I3 scrubbing has no pending`).toBe(
      0,
    );
  }

  // I8: pending + live <= n
  expect(model.pending.length + live, `${where}: I8`).toBeLessThanOrEqual(n);

  // Hover drives only while idle; a paused hover does not drive
  if ((model.hoverPaused ?? null) !== null) {
    expect(hover, `${where}: paused hover is not driving`).toBeNull();
  }
  if (hover !== null) {
    expect(model.phase, `${where}: hover only while idle`).toBe("idle");
  }
};

/** Is press state i driven by a finger, or by the hover pointer? */
export const isDriven = (model: PressModel, i: number) =>
  model.slots[i] !== null || (i === 0 && (model.hover ?? null) !== null);

export const IDEMPOTENT_EVENTS = [
  "DATA_CHANGED",
  "SELECT",
  "SELECT_POINT",
  "CLEAR",
];

/** The `selected` expect key: a resolved selection's index, else null. */
export const getSelectedIndices = (model: PressModel) =>
  model.selected.map((selection) =>
    isResolved(selection) ? selection.index : null,
  );

// ---------------------------------------------------------------------------
// Seeded random streams
// ---------------------------------------------------------------------------

/** mulberry32: a small, deterministic PRNG for the seeded fixture row. */
export const createRandom = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** The same data laid out in a different plot (same length). */
export const relayout = (fixture: PressFixtureData, factor: number) => {
  const scale = (values: number[]) => values.map((value) => value * factor);
  const y: PressFixtureData["y"] = {};
  for (const [key, series] of Object.entries(fixture.y)) {
    y[key] = { o: scale(series.o), i: series.i };
  }
  return {
    ...fixture,
    ox: scale(fixture.ox),
    y,
    plotBounds: {
      left: fixture.plotBounds.left * factor,
      right: fixture.plotBounds.right * factor,
      top: fixture.plotBounds.top * factor,
      bottom: fixture.plotBounds.bottom * factor,
    },
  };
};

/**
 * Generate a random but physically plausible event stream: fingers go down
 * before they move or lift, with occasional late events for fingers already
 * up, gesture activation and termination at any time, and data, layout,
 * transform, and press-state changes mixed in.
 *
 * With `selection`, about a third of the steps are selection events
 * instead: SELECT (valid and invalid indices, and points), CLEAR, quick
 * taps and TAP, HOVER and HOVER_EXIT, and STATES_CHANGED with a seed.
 * Without it the stream has no selection events, and its draws from
 * `random` stay the same, so seeded rows replay the same stream.
 */
export const generatePressSteps = <F = PressFixtureData>({
  random,
  steps,
  maxFingers,
  pressStates,
  fixtures,
  relayout: relayoutFixture,
  selection,
}: {
  random: () => number;
  steps: number;
  maxFingers: number;
  pressStates: number;
  fixtures: F[];
  /** The same data laid out again, scaled by `factor` (LAYOUT_CHANGED). */
  relayout: (fixture: F, factor: number) => F;
  selection?: { tap: boolean; hover: boolean; maxIndex: number };
}): PressStep<F>[] => {
  const pick = <T>(values: T[]) =>
    values[Math.floor(random() * values.length)]!;
  const coordinate = () => Math.round(random() * 500) - 50;
  const down = new Set<number>();
  let version = 1;
  let fixture: F = fixtures[0]!;
  const result: PressStep<F>[] = [];

  const index = () =>
    Math.floor(random() * ((selection?.maxIndex ?? 0) + 2)) -
    (random() < 0.1 ? 1 : 0);
  const state = () => Math.floor(random() * pressStates);

  for (let i = 0; i < steps; i++) {
    if (selection && random() < 0.3) {
      const pickEvent = random();
      if (pickEvent < 0.2) {
        result.push({
          event: { type: "SELECT", state: state(), index: index() },
        });
      } else if (pickEvent < 0.3) {
        result.push({
          event: {
            type: "SELECT_POINT",
            state: state(),
            x: coordinate(),
            y: coordinate(),
          },
        });
      } else if (pickEvent < 0.45) {
        result.push({ event: { type: "CLEAR", state: state() } });
      } else if (pickEvent < 0.65 && selection.tap) {
        // A quick tap: down, maybe a move within (or past) the slop, up.
        const finger = 1 + Math.floor(random() * maxFingers);
        if (down.has(finger)) continue;
        const x = coordinate();
        const y = coordinate();
        result.push({ event: { type: "DOWN", id: finger, x, y } });
        if (random() < 0.5) {
          const d = random() * 16;
          result.push({ event: { type: "MOVE", id: finger, x: x + d, y } });
        }
        result.push({ event: { type: "UP", id: finger } });
      } else if (pickEvent < 0.7 && selection.tap) {
        result.push({
          event: { type: "TAP", x: coordinate(), y: coordinate() },
        });
      } else if (pickEvent < 0.85 && selection.hover) {
        result.push({
          event: { type: "HOVER", x: coordinate(), y: coordinate() },
        });
      } else if (pickEvent < 0.95 && selection.hover) {
        result.push({ event: { type: "HOVER_EXIT" } });
      } else {
        const seed = Array.from({ length: pressStates }, () =>
          random() < 0.5 ? null : Math.max(0, index()),
        );
        result.push({
          event: { type: "STATES_CHANGED", n: pressStates, seed },
        });
      }
      continue;
    }

    const roll = random();
    const finger = 1 + Math.floor(random() * maxFingers);

    if (roll < 0.22) {
      if (down.has(finger)) {
        result.push({
          event: { type: "MOVE", id: finger, x: coordinate(), y: coordinate() },
        });
      } else {
        down.add(finger);
        result.push({
          event: { type: "DOWN", id: finger, x: coordinate(), y: coordinate() },
        });
      }
    } else if (roll < 0.42) {
      result.push({
        event: { type: "MOVE", id: finger, x: coordinate(), y: coordinate() },
      });
    } else if (roll < 0.56) {
      down.delete(finger);
      result.push({ event: { type: "UP", id: finger } });
    } else if (roll < 0.66) {
      result.push({ event: { type: "ACTIVATE" } });
    } else if (roll < 0.71) {
      result.push({ event: { type: "END" } });
    } else if (roll < 0.76) {
      result.push({ event: { type: "FINALIZE", cancelled: random() < 0.5 } });
    } else if (roll < 0.86) {
      // Same version again now and then: identity changed, content did not.
      if (random() < 0.7) {
        version += 1;
        fixture = pick(fixtures);
      }
      result.push({
        event: { type: "DATA_CHANGED", version },
        fixture,
      });
    } else if (roll < 0.91) {
      fixture = relayoutFixture(fixture, 0.5 + random());
      result.push({ event: { type: "LAYOUT_CHANGED" }, fixture });
    } else if (roll < 0.96) {
      const k = 0.5 + random() * 2.5;
      result.push({
        event: { type: "TRANSFORM_CHANGED" },
        transform: makeTransform(k, k, coordinate(), coordinate()),
      });
    } else if (roll < 0.98) {
      result.push({ event: { type: "STATES_CHANGED", n: pressStates } });
    } else {
      result.push({ event: { type: "UNMOUNT" } });
    }
  }

  return result;
};

export const eachValue = (value: boolean | boolean[] | undefined) =>
  Array.isArray(value) ? value : [value ?? false];
