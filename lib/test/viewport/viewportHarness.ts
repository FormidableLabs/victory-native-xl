/**
 * Shared harness for the viewport reducer's sequence runner and model test.
 *
 * Plain `{ value }` objects stand in for shared values; the reducer and the
 * group step run exactly as they do in a worklet.
 */
import { expect } from "vitest";
import type { Matrix4 } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import {
  applyViewportOutputs,
  createViewportModel,
  DEFAULT_VIEWPORT_SETTINGS,
  reduceChartViewport,
  type ViewportEvent,
  type ViewportModel,
  type ViewportOutputs,
  type ViewportPhase,
  type ViewportSettings,
  type ViewportSettle,
} from "../../src/shared/viewport/reduceChartViewport";
import {
  clampSpan,
  constrain,
  isViewportLayoutMeasured,
  matrixFromWindow,
  matrixOnPlot,
  panStep,
  sameConstraints,
  UNCONSTRAINED,
  type ViewportAxisConstraint,
  type ViewportConstraints,
  type ViewportDimensions,
  type ViewportLayout,
  type ViewportSpan,
  type ViewportWindow,
  zoomStep,
} from "../../src/shared/viewport/viewportMath";
import {
  applyViewportGroup,
  createViewportGroup,
  stepViewportGroup,
  type ViewportGroup,
} from "../../src/shared/viewport/viewportGroup";
import {
  nextTransformGeneration,
  type TransformGeneration,
} from "../../src/shared/viewport/transformGeneration";
import { sameViewportSettings } from "../../src/shared/viewport/viewportSettings";
import { identity4 } from "../../src/utils/transform";
import { fakeSharedValue as plainValue } from "../utils/fakeSharedValue";
import { fieldOf } from "../utils/fixtureFields";

/** Tolerances from the fixture notes. */
export const FRACTION_TOLERANCE = 1e-9;
export const MATRIX_TOLERANCE = 1e-6;

// ---------------------------------------------------------------------------
// Fixture parsing. Unknown keys and event names throw.
// ---------------------------------------------------------------------------

type Dimension = "x" | "y";

export type ViewportExpect = {
  phase?: ViewportPhase;
  window?: { x: ViewportSpan; y: ViewportSpan };
  matrix?: { kx?: number; ky?: number; tx?: number; ty?: number };
  active?: { pan?: boolean; pinch?: boolean };
  panActive?: boolean;
  zoomActive?: boolean;
  sharedPhase?: ViewportPhase;
  invariants?: "all";
};

export type ViewportSequenceConfig = {
  panDimensions?: Dimension[];
  pinchDimensions?: Dimension[];
  momentum?: boolean;
  deceleration?: number;
  snap?: { x?: number[] | null; y?: number[] | null };
  overscroll?: ViewportOverscroll;
  shared?: boolean;
};

export type ViewportSequence = {
  id: string;
  name: string;
  layout?: string;
  config?: ViewportSequenceConfig;
  events?: unknown[][];
  expect: ViewportExpect;
  random?: {
    seed: number;
    steps: number;
    layouts: string[];
    withConstraints: boolean;
    /** The run repeats for every combination of these values. */
    momentum?: boolean[];
    overscroll?: ViewportOverscroll[];
    snap?: boolean[];
  };
};

export type { ViewportSettings };

export type ViewportOverscroll = ViewportSettings["overscroll"];

export const DEFAULT_SETTINGS = DEFAULT_VIEWPORT_SETTINGS;

/** The limits a transformState's viewport runs with. */
export type ViewportLimits = {
  constraints: ViewportConstraints;
  overscroll: ViewportOverscroll;
};

/** Whether an axis is held outside the constraints. */
const overOf = (model: ViewportModel) =>
  model.over.x !== null || model.over.y !== null;

export type HarnessEvent = ViewportEvent;

const reduce = reduceChartViewport;

export type ViewportFixtureFile = {
  version: number;
  notes: string[];
  layouts: Record<string, ViewportLayout>;
  sequences: ViewportSequence[];
};

const assertKeys = (value: unknown, allowed: string[], where: string) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${where}: expected an object`);
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new Error(`${where}: unknown key "${key}"`);
    }
  }
};

const num = (value: unknown, where: string) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${where}: expected a number, got ${String(value)}`);
  }
  return value;
};

const checkDimensions = (value: unknown, where: string): void => {
  if (
    !Array.isArray(value) ||
    value.some((dimension) => dimension !== "x" && dimension !== "y")
  ) {
    throw new Error(`${where}: expected dimensions, got ${String(value)}`);
  }
};

export const getLayout = (
  file: ViewportFixtureFile,
  name: unknown,
  where: string,
) => {
  const layout = typeof name === "string" ? file.layouts[name] : undefined;
  if (!layout) throw new Error(`${where}: unknown layout "${String(name)}"`);
  return layout;
};

const parseOverscroll = (value: unknown, where: string) => {
  if (value !== "clamp" && value !== "rubberBand") {
    throw new Error(`${where}: unknown overscroll "${String(value)}"`);
  }
  return value;
};

const checkLattice = (value: unknown, where: string): void => {
  if (value === null || value === undefined) return;
  if (
    !Array.isArray(value) ||
    value.some((entry, i) => num(entry, where) < (value[i - 1] ?? -Infinity))
  ) {
    throw new Error(`${where}: a snap lattice is a sorted list of numbers`);
  }
};

const parseSequenceConfig = (config: unknown, where: string) => {
  assertKeys(
    config,
    [
      "panDimensions",
      "pinchDimensions",
      "momentum",
      "deceleration",
      "snap",
      "overscroll",
      "shared",
    ],
    `${where}.config`,
  );
  const panDimensions = fieldOf(config, "panDimensions");
  if (panDimensions) {
    checkDimensions(panDimensions, `${where}.config`);
  }
  const pinchDimensions = fieldOf(config, "pinchDimensions");
  if (pinchDimensions) {
    checkDimensions(pinchDimensions, `${where}.config`);
  }
  for (const key of ["momentum", "shared"]) {
    const flag = fieldOf(config, key);
    if (flag !== undefined && typeof flag !== "boolean") {
      throw new Error(`${where}.config: ${key} takes a boolean`);
    }
  }
  const deceleration = fieldOf(config, "deceleration");
  if (deceleration !== undefined) {
    const d = num(deceleration, `${where}.config.deceleration`);
    if (!(d > 0 && d < 1)) {
      throw new Error(`${where}.config: deceleration must be in (0, 1)`);
    }
  }
  const snap = fieldOf(config, "snap");
  if (snap !== undefined) {
    assertKeys(snap, ["x", "y"], `${where}.config.snap`);
    checkLattice(fieldOf(snap, "x"), `${where}.config.snap.x`);
    checkLattice(fieldOf(snap, "y"), `${where}.config.snap.y`);
  }
  const overscroll = fieldOf(config, "overscroll");
  if (overscroll !== undefined) {
    parseOverscroll(overscroll, `${where}.config`);
  }
};

/** The settings a sequence's config asks for. */
export const settingsOf = (
  config: ViewportSequenceConfig = {},
): ViewportSettings => ({
  momentum: {
    enabled: config.momentum ?? false,
    deceleration: config.deceleration ?? DEFAULT_SETTINGS.momentum.deceleration,
  },
  snap: { x: config.snap?.x ?? null, y: config.snap?.y ?? null },
  overscroll: config.overscroll ?? "clamp",
});

export const parseViewportFixture = (raw: unknown): ViewportFixtureFile => {
  assertKeys(raw, ["version", "notes", "layouts", "sequences"], "file");
  // The checks below cover the keys and some values; the cast trusts the
  // fixture for the values they skip.
  const file = raw as ViewportFixtureFile;
  if (file.version !== 1) {
    throw new Error(`file: unknown version ${String(file.version)}`);
  }

  for (const [name, layout] of Object.entries(file.layouts)) {
    assertKeys(layout, ["left", "top", "width", "height"], `layout ${name}`);
  }

  for (const sequence of file.sequences) {
    const where = `sequence ${sequence.id}`;
    assertKeys(
      sequence,
      ["id", "name", "layout", "config", "events", "expect", "random"],
      where,
    );
    assertKeys(
      sequence.expect,
      [
        "phase",
        "window",
        "matrix",
        "active",
        "panActive",
        "zoomActive",
        "sharedPhase",
        "invariants",
      ],
      `${where}.expect`,
    );
    if (sequence.expect.window) {
      assertKeys(sequence.expect.window, ["x", "y"], `${where}.expect.window`);
    }
    if (sequence.expect.matrix) {
      assertKeys(
        sequence.expect.matrix,
        ["kx", "ky", "tx", "ty"],
        `${where}.expect.matrix`,
      );
    }
    if (sequence.expect.active) {
      assertKeys(
        sequence.expect.active,
        ["pan", "pinch"],
        `${where}.expect.active`,
      );
    }
    if (sequence.config) parseSequenceConfig(sequence.config, where);
    if (sequence.random) {
      assertKeys(
        sequence.random,
        [
          "seed",
          "steps",
          "layouts",
          "withConstraints",
          "momentum",
          "overscroll",
          "snap",
        ],
        `${where}.random`,
      );
      for (const name of sequence.random.layouts) getLayout(file, name, where);
      const { momentum, overscroll, snap } = sequence.random;
      if (momentum && momentum.some((v) => typeof v !== "boolean")) {
        throw new Error(`${where}.random: momentum takes booleans`);
      }
      if (snap && snap.some((v) => typeof v !== "boolean")) {
        throw new Error(`${where}.random: snap takes booleans`);
      }
      overscroll?.forEach((v) => parseOverscroll(v, `${where}.random`));
    }
    if (sequence.layout !== undefined) getLayout(file, sequence.layout, where);
  }

  return file;
};

/** A step the runner feeds to the reducer. */
export type ViewportStep = {
  event: HarnessEvent;
  /** How many times to feed it (SETTLE_FRAME's repeat); default 1. */
  repeat?: number;
};

export const dimensionsOf = (dimensions: Dimension[] = ["x", "y"]) => ({
  x: dimensions.includes("x"),
  y: dimensions.includes("y"),
});

const parseAxisConstraint = (
  raw: unknown,
  where: string,
): ViewportAxisConstraint => {
  assertKeys(raw, ["bounds", "minSpan", "maxSpan"], where);
  const rawBounds = fieldOf(raw, "bounds");
  const maxSpan = fieldOf(raw, "maxSpan");
  let bounds: ViewportSpan | null = null;
  if (rawBounds !== null) {
    if (!Array.isArray(rawBounds) || rawBounds.length !== 2) {
      throw new Error(`${where}: bounds must be [start, end] or null`);
    }
    const ends: unknown[] = rawBounds;
    bounds = [num(ends[0], where), num(ends[1], where)];
  }
  return {
    bounds,
    minSpan: num(fieldOf(raw, "minSpan"), where),
    // JSON has no Infinity; null is "unlimited".
    maxSpan: maxSpan === null ? Infinity : num(maxSpan, where),
  };
};

export const parseViewportEvent = (
  raw: unknown[],
  where: string,
  config: ViewportSequence["config"] = {},
): ViewportStep => {
  const [name, ...args] = raw;
  const arity = (count: number, optional = 0) => {
    if (args.length < count || args.length > count + optional) {
      const counts = optional ? `${count} or ${count + optional}` : count;
      throw new Error(`${where}: ${String(name)} takes ${counts} arguments`);
    }
  };
  const duration = (value: unknown) => {
    if (value === undefined) return {};
    const ms = num(value, where);
    if (ms < 0) throw new Error(`${where}: a duration is never negative`);
    return { duration: ms };
  };

  switch (name) {
    case "LAYOUT":
      arity(4);
      return {
        event: {
          type: "LAYOUT",
          left: num(args[0], where),
          top: num(args[1], where),
          width: num(args[2], where),
          height: num(args[3], where),
        },
      };
    case "CONSTRAINTS": {
      arity(1);
      assertKeys(args[0], ["x", "y"], `${where} CONSTRAINTS`);
      return {
        event: {
          type: "CONSTRAINTS",
          x: parseAxisConstraint(
            fieldOf(args[0], "x"),
            `${where} CONSTRAINTS.x`,
          ),
          y: parseAxisConstraint(
            fieldOf(args[0], "y"),
            `${where} CONSTRAINTS.y`,
          ),
        },
      };
    }
    case "PAN_START":
    case "PINCH_END":
    case "SETTLE_END":
    case "INTERRUPT":
    case "UNMOUNT":
      arity(0);
      return { event: { type: name } };
    case "RESET":
      arity(0, 1);
      return { event: { type: "RESET", ...duration(args[0]) } };
    case "SETTLE_FRAME": {
      arity(1, 1);
      const dt = num(args[0], where);
      if (dt < 0) throw new Error(`${where}: a frame's dt is never negative`);
      const repeat = args[1] === undefined ? 1 : num(args[1], where);
      if (!Number.isInteger(repeat) || repeat < 1) {
        throw new Error(`${where}: repeat is a positive integer`);
      }
      return { event: { type: "SETTLE_FRAME", dt }, repeat };
    }
    case "PAN_CHANGE":
      arity(2);
      return {
        event: {
          type: "PAN_CHANGE",
          dx: num(args[0], where),
          dy: num(args[1], where),
          dims: dimensionsOf(config.panDimensions),
        },
      };
    case "PAN_END":
      arity(2);
      return {
        event: {
          type: "PAN_END",
          vx: num(args[0], where),
          vy: num(args[1], where),
        },
      };
    case "PINCH_START":
      arity(2);
      return {
        event: {
          type: "PINCH_START",
          focalX: num(args[0], where),
          focalY: num(args[1], where),
        },
      };
    case "PINCH_CHANGE":
      arity(3);
      return {
        event: {
          type: "PINCH_CHANGE",
          scale: num(args[0], where),
          focalX: num(args[1], where),
          focalY: num(args[2], where),
          dims: dimensionsOf(config.pinchDimensions),
        },
      };
    case "CANCEL":
      arity(1);
      if (args[0] !== "pan" && args[0] !== "pinch") {
        throw new Error(`${where}: CANCEL takes "pan" or "pinch"`);
      }
      return { event: { type: "CANCEL", gesture: args[0] } };
    case "SET_WINDOW":
      arity(4, 1);
      return {
        event: {
          type: "SET_WINDOW",
          window: {
            x: [num(args[0], where), num(args[1], where)],
            y: [num(args[2], where), num(args[3], where)],
          },
          ...duration(args[4]),
        },
      };
    case "SET_MATRIX":
      arity(4);
      return {
        event: {
          type: "SET_MATRIX",
          kx: num(args[0], where),
          ky: num(args[1], where),
          tx: num(args[2], where),
          ty: num(args[3], where),
        },
      };
    default:
      throw new Error(`${where}: unknown event "${String(name)}"`);
  }
};

// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------

export { plainValue };

/** A plain value that records every write, to catch flicker within a frame. */
export type RecordedValue<T> = SharedValue<T> & { writes: T[] };

const isUpdater = <T>(next: T | ((value: T) => T)): next is (value: T) => T =>
  typeof next === "function";

export const recordedValue = <T>(initial: T): RecordedValue<T> => {
  let current = initial;
  const writes: T[] = [];
  const box: RecordedValue<T> = {
    get value() {
      return current;
    },
    set value(next: T) {
      writes.push(next);
      current = next;
    },
    get: () => box.value,
    set: (next) => {
      box.value = isUpdater(next) ? next(box.value) : next;
    },
    addListener: () => {},
    removeListener: () => {},
    modify: (modifier) => {
      if (modifier) box.value = modifier(box.value);
    },
    writes,
  };
  return box;
};

/** Transform state outputs that record every write, to share between charts. */
export const createRecordedOutputs = () => ({
  window: recordedValue<ViewportWindow>({ x: [0, 1], y: [0, 1] }),
  matrix: recordedValue<Matrix4>(identity4),
  phase: recordedValue<ViewportPhase>("idle"),
  panActive: recordedValue(false),
  zoomActive: recordedValue(false),
});

export const createViewportOutputs = (): ViewportOutputs => ({
  window: plainValue<ViewportWindow>({ x: [0, 1], y: [0, 1] }),
  matrix: plainValue<Matrix4>(identity4),
  phase: plainValue<ViewportPhase>("idle"),
  panActive: plainValue(false),
  zoomActive: plainValue(false),
});

export type ViewportRun = {
  model: ViewportModel;
  outputs: ViewportOutputs;
  /** The matrix the last apply wrote. */
  applied: Matrix4;
  settings: ViewportSettings;
  /**
   * Whether the current settle began at a gesture's release with snap
   * configured, so it must end on the lattice (J10).
   */
  snapping: boolean;
};

export const settingsEvent = (settings: ViewportSettings): HarnessEvent => ({
  type: "SETTINGS",
  ...settings,
});

export const startViewportRun = (
  layout: ViewportLayout,
  settings?: ViewportSettings,
): ViewportRun => {
  let model = createViewportModel({ ...layout });
  if (settings) model = reduce(model, settingsEvent(settings));
  const outputs = createViewportOutputs();
  const applied = applyViewportOutputs(model, model, outputs);
  return {
    model,
    outputs,
    applied,
    settings: settings ?? DEFAULT_SETTINGS,
    snapping: false,
  };
};

/**
 * A chart on a transform state, as useChartViewport connects it: what it
 * publishes, and the state's one viewport (the group), which every chart on
 * the same matrix shares. Charts may share one matrix, or every output (one
 * transformState passed to several charts).
 */
export type SteppedChart = {
  /** The chart's key in the group. */
  id: string;
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  outputs: ViewportOutputs;
  /** The viewport of the chart's transform state. */
  group: SharedValue<ViewportGroup>;
  /** The settings the chart publishes; none keeps the model's. */
  settings?: ViewportSettings;
  /** The last measured layout the chart stepped with (the hook's appliedLayout). */
  appliedLayout: ViewportLayout | null;
  /**
   * The plot the state's matrix is made for, as the hook's record keeps it
   * beside the group. Only applyViewportGroup writes it.
   */
  plot: SharedValue<ViewportLayout | null>;
  /**
   * The matrix the chart draws: the state's matrix, from the state's plot to
   * the chart's applied one, by the functions the hook uses. It does not run
   * the hook or any reader of the matrix.
   */
  readonly matrix: Matrix4;
  /** Whether the chart has mounted; its first step mounts it. */
  mounted: boolean;
  /**
   * The state's model as this chart shows it: the model itself on the
   * reference plot, and on another plot the same model, with the same
   * window, on that plot.
   */
  readonly model: ViewportModel;
  /** The matrix the group last wrote or adopted. */
  readonly applied: Matrix4 | null;
  /** The chart's gestures with a finger down. */
  readonly touches: number;
};

// One group and one plot per transform state, keyed by its matrix, as
// useChartViewport keeps them.
type HarnessRecord = {
  group: SharedValue<ViewportGroup>;
  plot: SharedValue<ViewportLayout | null>;
};
const records = new WeakMap<object, HarnessRecord>();
const recordFor = (matrix: SharedValue<Matrix4>) => {
  let record = records.get(matrix);
  if (!record) {
    record = {
      group: plainValue<ViewportGroup>(createViewportGroup()),
      plot: plainValue<ViewportLayout | null>(null),
    };
    records.set(matrix, record);
  }
  return record;
};
let nextChartId = 0;

export const createSteppedChart = (
  layout: ViewportLayout,
  {
    constraints = UNCONSTRAINED,
    matrix = plainValue<Matrix4>(identity4),
    outputs,
  }: {
    constraints?: ViewportConstraints;
    matrix?: SharedValue<Matrix4>;
    /** Every output, shared; takes precedence over `matrix`. */
    outputs?: ViewportOutputs;
  } = {},
): SteppedChart => {
  const shared = outputs ?? { ...createViewportOutputs(), matrix };
  const { group, plot } = recordFor(shared.matrix);
  let view: {
    of: ViewportModel;
    own: ViewportLayout;
    model: ViewportModel;
  } | null = null;
  return {
    id: `chart${nextChartId++}`,
    layout: { ...layout },
    constraints,
    outputs: shared,
    group,
    appliedLayout: null,
    plot,
    mounted: false,
    get matrix() {
      return matrixOnPlot(shared.matrix.value, plot.value, this.appliedLayout);
    },
    get model() {
      const { model } = group.value;
      const { layout: own } = this;
      if (
        !isViewportLayoutMeasured(own) ||
        !isViewportLayoutMeasured(model.layout) ||
        (model.layout.left === own.left &&
          model.layout.top === own.top &&
          model.layout.width === own.width &&
          model.layout.height === own.height)
      ) {
        return model;
      }
      if (view === null || view.of !== model || view.own !== own) {
        view = { of: model, own, model: { ...model, layout: own } };
      }
      return view.model;
    },
    get applied() {
      return group.value.applied;
    },
    get touches() {
      return group.value.charts[this.id]?.touches ?? 0;
    },
  };
};

/** The limits the state's viewport runs with: the first chart's. */
export const limitsOf = (chart: SteppedChart): ViewportLimits => {
  const { ids, charts, model } = chart.group.value;
  const first = ids.length === 0 ? undefined : charts[ids[0]!];
  return {
    constraints: first?.constraints ?? chart.constraints,
    overscroll:
      first?.settings?.overscroll ??
      (first ? model.settings : chart.settings ?? model.settings).overscroll,
  };
};

/**
 * What useChartViewport does with one step: run stepViewportGroup with the
 * chart's values and write the result. A chart's first step mounts it.
 * Returns the matrix written, or null.
 */
export const runViewportStep = (
  chart: SteppedChart,
  event: HarnessEvent | null = null,
) => {
  const step = (e: ViewportEvent | null) => {
    const before = chart.group.value;
    const member = (group: ViewportGroup) =>
      group.charts[chart.id] !== undefined && !group.charts[chart.id]!.gone;
    const frame = e?.type === "SETTLE_FRAME" || e?.type === "SETTLE_END";
    // A settle's frames come from the state's one loop, not from a chart,
    // and the loop may outlive the chart that started it.
    const result = frame
      ? stepViewportGroup(
          { group: before, id: null, matrix: chart.outputs.matrix.value },
          e,
        )
      : stepViewportGroup(
          {
            group: before,
            id: chart.id,
            layout: chart.layout,
            constraints: chart.constraints,
            settings: chart.settings,
            matrix: chart.outputs.matrix.value,
          },
          e,
        );
    const next = result.group;
    if (next === before && !member(before)) return null;
    if (next !== before) chart.group.value = next;
    applyViewportGroup(next, chart.outputs, chart.plot);
    if (member(next)) {
      chart.appliedLayout = isViewportLayoutMeasured(chart.layout)
        ? chart.layout
        : null;
    }
    if (result.write) chart.outputs.matrix.value = result.write;
    return result.write;
  };
  let wrote: Matrix4 | null = null;
  if (!chart.mounted) {
    chart.mounted = true;
    if (event?.type !== "MOUNT") {
      wrote = step({ type: "MOUNT" });
      if (event === null) return wrote;
    }
  }
  return step(event) ?? wrote;
};

/**
 * The step the hook runs on the frame after a chart unmounts: the charts
 * left take over the reference plot and the limits. Returns the matrix
 * written, or null.
 */
export const runViewportHandOver = (chart: SteppedChart) => {
  const before = chart.group.value;
  const result = stepViewportGroup(
    { group: before, id: null, matrix: chart.outputs.matrix.value },
    null,
  );
  if (result.group !== before) chart.group.value = result.group;
  applyViewportGroup(result.group, chart.outputs, chart.plot);
  if (result.write) chart.outputs.matrix.value = result.write;
  return result.write;
};

/**
 * A chart's CartesianTransformSync as a pure model: the reaction on the
 * transform state and the chart's applied layout, and the gate that decides
 * when the transform reaches React. Counts the regenerations.
 */
export type ProviderGate = {
  chart: SteppedChart;
  generation: TransformGeneration | null;
  previous: {
    matrix: Matrix4;
    plot: ViewportLayout | null;
    layout: ViewportLayout | null;
    phase: ViewportPhase;
  } | null;
  regenerations: number;
};

export const createProviderGate = (chart: SteppedChart): ProviderGate => ({
  chart,
  generation: null,
  previous: null,
  regenerations: 0,
});

/**
 * Run the provider's reaction if anything it reads changed. Called after
 * every chart's step, so it sees every intermediate state a frame can show.
 */
export const observeProviderGate = (gate: ProviderGate) => {
  const { outputs } = gate.chart;
  // The layout the chart's viewport applied (null until it has one).
  const layout = gate.chart.appliedLayout;
  const current = {
    matrix: outputs.matrix.value,
    plot: gate.chart.plot.value,
    layout,
    phase: outputs.phase.value,
  };
  const { previous } = gate;
  if (
    previous &&
    previous.matrix === current.matrix &&
    previous.plot === current.plot &&
    previous.layout === current.layout &&
    previous.phase === current.phase
  ) {
    return;
  }
  gate.previous = current;
  const next = nextTransformGeneration(gate.generation, current);
  if (next === null) return;
  gate.generation = next;
  gate.regenerations += 1;
};

/**
 * What useChartViewport's reaction reads, as the hook publishes it: the
 * layout by its fields, the constraints and the settings by value, the
 * matrix by identity (any write, the chart's own too, runs the reaction).
 */
export type ReactionInputs = {
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  settings: ViewportSettings | undefined;
  matrix: Matrix4;
};

export const reactionInputsOf = (chart: SteppedChart): ReactionInputs => ({
  layout: { ...chart.layout },
  constraints: chart.constraints,
  settings: chart.settings,
  matrix: chart.outputs.matrix.value,
});

/**
 * Whether the chart's reaction runs: nothing seen yet, or an input changed
 * since `seen`, the inputs its last step read.
 */
export const reactionInputsChanged = (
  seen: ReactionInputs | undefined,
  chart: SteppedChart,
) => {
  if (seen === undefined) return true;
  const { layout, constraints, settings } = chart;
  return (
    chart.outputs.matrix.value !== seen.matrix ||
    layout.left !== seen.layout.left ||
    layout.top !== seen.layout.top ||
    layout.width !== seen.layout.width ||
    layout.height !== seen.layout.height ||
    !sameConstraints(constraints, seen.constraints) ||
    (settings === undefined || seen.settings === undefined
      ? settings !== seen.settings
      : !sameViewportSettings(settings, seen.settings))
  );
};

const syncedSeen = new WeakMap<SteppedChart, ReactionInputs>();

/**
 * One step on `chart`, then rounds of the reactions of the charts whose
 * inputs changed, until none runs, observing every provider after each step.
 * Returns the number of rounds that wrote the matrix.
 */
export const runSyncedStep = (
  charts: SteppedChart[],
  gates: ProviderGate[],
  chart: SteppedChart,
  event: ViewportEvent | null,
  maxRounds = 10,
) => {
  const stepRead = (each: SteppedChart, e: ViewportEvent | null) => {
    syncedSeen.set(each, reactionInputsOf(each));
    const wrote = runViewportStep(each, e);
    gates.forEach(observeProviderGate);
    return wrote !== null;
  };
  stepRead(chart, event);
  let wroteRounds = 0;
  for (let round = 0; round < maxRounds; round++) {
    let ran = false;
    let wrote = false;
    for (const each of charts) {
      if (!reactionInputsChanged(syncedSeen.get(each), each)) continue;
      ran = true;
      if (stepRead(each, null)) wrote = true;
    }
    if (!ran) return wroteRounds;
    if (wrote) wroteRounds += 1;
  }
  return Infinity;
};

const deepFreeze = <T>(value: T): T => {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    const children: unknown[] = Object.values(value);
    for (const child of children) deepFreeze(child);
  }
  return value;
};

/** Feed one step to the reducer, apply it, and check J1′-J12. */
export const stepViewportRun = (
  run: ViewportRun,
  step: ViewportStep,
  where: string,
) => {
  for (let i = 0; i < (step.repeat ?? 1); i++) {
    const at = step.repeat ? `${where} #${i + 1}` : where;
    const previous = run.model;
    const snapshot = structuredClone(previous);
    // J8: a mutation of a frozen input throws in strict mode, and the deep
    // comparison below catches anything else.
    deepFreeze(previous);
    const model = reduce(previous, step.event);
    expect(previous, `${at}: J8 input unchanged`).toEqual(snapshot);

    run.model = model;
    run.applied = applyViewportOutputs(model, previous, run.outputs);
    run.snapping = nextSnapping(run, previous, model, step.event);
    checkViewportInvariants({
      previous,
      model,
      event: step.event,
      run,
      where: at,
    });
  }
};

/**
 * A settle must end on the lattice (J10) when it began at a gesture's
 * release with snap configured; a programmatic or external change replaces
 * it with one that need not.
 */
const nextSnapping = (
  run: ViewportRun,
  previous: ViewportModel,
  model: ViewportModel,
  event: HarnessEvent,
) => {
  if (model.phase !== "settling") return false;
  if (
    event.type === "SET_WINDOW" ||
    event.type === "SET_MATRIX" ||
    event.type === "RESET"
  ) {
    return false;
  }
  if (previous.phase === "gesturing") {
    return run.settings.snap.x !== null || run.settings.snap.y !== null;
  }
  return run.snapping;
};

// ---------------------------------------------------------------------------
// Invariants J1′-J12 (listed in src/shared/viewport/reduceChartViewport.ts)
// ---------------------------------------------------------------------------

/** The base-plot fraction under the canvas coordinate `p` on one axis. */
const contentAt = (
  span: ViewportSpan,
  p: number,
  start: number,
  size: number,
) => span[0] + ((p - start) / size) * (span[1] - span[0]);

const sameWindow = (a: ViewportWindow, b: ViewportWindow, tolerance: number) =>
  Math.abs(a.x[0] - b.x[0]) <= tolerance &&
  Math.abs(a.x[1] - b.x[1]) <= tolerance &&
  Math.abs(a.y[0] - b.y[0]) <= tolerance &&
  Math.abs(a.y[1] - b.y[1]) <= tolerance;

export const checkViewportInvariants = ({
  previous,
  model,
  event,
  run,
  where,
}: {
  previous: ViewportModel;
  model: ViewportModel;
  event: HarnessEvent;
  run: ViewportRun;
  where: string;
}) => {
  const { outputs } = run;

  checkModelInvariants(model, run.settings, where);

  // J1′: the outputs mirror the model.
  expect(outputs.phase.value, `${where}: J1′ phase output`).toBe(model.phase);
  expect(outputs.panActive.value, `${where}: J1′ panActive`).toBe(
    model.active.pan,
  );
  expect(outputs.zoomActive.value, `${where}: J1′ zoomActive`).toBe(
    model.active.pinch,
  );

  checkTransitionInvariants(previous, model, event, where);
  checkSettleEnds(model, run, where);

  // J4: the written matrix is derived from the window, and the window output
  // is the model's.
  const expected = matrixFromWindow(model.window, model.layout);
  outputs.matrix.value.forEach((value, i) => {
    expect(
      Math.abs(value - expected[i]!),
      `${where}: J4 matrix[${i}]`,
    ).toBeLessThanOrEqual(MATRIX_TOLERANCE);
  });
  expect(outputs.window.value, `${where}: J4 window output`).toEqual(
    model.window,
  );

  const layout = previous.layout;
  const measured = isViewportLayoutMeasured(layout);

  // J5: a pinch step that no bounds move keeps the content under the focal
  // point. The span limits apply before the zoom, so they keep it too.
  if (
    event.type === "PINCH_CHANGE" &&
    measured &&
    event.scale > 0 &&
    Number.isFinite(event.scale)
  ) {
    const stepped = zoomStep(
      previous.window,
      event.scale / previous.pinchScale,
      event.focalX,
      event.focalY,
      layout,
      event.dims,
      previous.constraints,
    );
    if (constrain(stepped, previous.constraints) === stepped) {
      if (event.dims.x) {
        expect(
          Math.abs(
            contentAt(model.window.x, event.focalX, layout.left, layout.width) -
              contentAt(
                previous.window.x,
                event.focalX,
                layout.left,
                layout.width,
              ),
          ),
          `${where}: J5 x focal`,
        ).toBeLessThanOrEqual(FRACTION_TOLERANCE);
      }
      if (event.dims.y) {
        expect(
          Math.abs(
            contentAt(model.window.y, event.focalY, layout.top, layout.height) -
              contentAt(
                previous.window.y,
                event.focalY,
                layout.top,
                layout.height,
              ),
          ),
          `${where}: J5 y focal`,
        ).toBeLessThanOrEqual(FRACTION_TOLERANCE);
      }
    }
  }

  // J6: a pan step that no bounds move shifts every content point by exactly
  // its delta. A pan out of a rubber-band overshoot moves the unresisted
  // window by the delta, not the one shown.
  if (event.type === "PAN_CHANGE" && measured && !overOf(previous)) {
    const unclamped = panStep(
      previous.window,
      event.dx,
      event.dy,
      layout,
      event.dims,
    );
    if (constrain(unclamped, previous.constraints) === unclamped) {
      const before = matrixFromWindow(previous.window, layout);
      const after = outputs.matrix.value;
      for (const f of [0, 0.5, 1]) {
        const x = layout.left + f * layout.width;
        const y = layout.top + f * layout.height;
        const moveX = after[0] * x + after[3] - (before[0] * x + before[3]);
        const moveY = after[5] * y + after[7] - (before[5] * y + before[7]);
        expect(
          Math.abs(moveX - (event.dims.x ? event.dx : 0)),
          `${where}: J6 x move at ${f}`,
        ).toBeLessThanOrEqual(MATRIX_TOLERANCE * (1 + Math.abs(x * after[0])));
        expect(
          Math.abs(moveY - (event.dims.y ? event.dy : 0)),
          `${where}: J6 y move at ${f}`,
        ).toBeLessThanOrEqual(MATRIX_TOLERANCE * (1 + Math.abs(y * after[5])));
      }
    }
  }

  // J7: a layout change never changes the window.
  if (event.type === "LAYOUT") {
    expect(model.window, `${where}: J7 window kept`).toEqual(previous.window);
  }
};

/** J1′, J2 and J3′: what holds for any model on its own. */
export const checkModelInvariants = (
  model: ViewportModel,
  settings: ViewportSettings,
  where: string,
) => {
  const settle = model.settle;

  // J1′: gesturing exactly while a gesture is active; settling exactly while
  // a settle runs.
  expect(model.phase === "gesturing", `${where}: J1′ gesturing`).toBe(
    model.active.pan || model.active.pinch,
  );
  expect(model.phase === "settling", `${where}: J1′ settling`).toBe(
    settle !== null,
  );

  // J2: finite, positive spans.
  for (const key of ["x", "y"] as const) {
    const [start, end] = model.window[key];
    expect(Number.isFinite(start), `${where}: J2 ${key} start`).toBe(true);
    expect(Number.isFinite(end), `${where}: J2 ${key} end`).toBe(true);
    expect(end - start, `${where}: J2 ${key} span`).toBeGreaterThan(0);
  }

  // J3′: constraining again changes nothing, except where a rubber band
  // shows an overshoot: while it pans, during its spring-back, and when a
  // finger stopped the spring-back (INTERRUPT keeps the overshoot as raw
  // until the gesture resolves). There each axis lies outside its bounds by
  // less than its span, and the spans are still constrained.
  const springBack =
    settle?.kind === "ease" &&
    !sameWindow(
      constrain(settle.from, model.constraints),
      settle.from,
      FRACTION_TOLERANCE,
    );
  const resisted =
    (model.phase === "gesturing" && settings.overscroll === "rubberBand") ||
    springBack ||
    (model.phase === "idle" && overOf(model));
  if (!resisted) {
    expect(
      sameWindow(
        constrain(model.window, model.constraints),
        model.window,
        FRACTION_TOLERANCE,
      ),
      `${where}: J3′ constrained ${JSON.stringify(model.window)}`,
    ).toBe(true);
    return;
  }
  for (const key of ["x", "y"] as const) {
    const [start, end] = model.window[key];
    const span = end - start;
    const constraint = model.constraints[key];
    expect(
      Math.abs(clampSpan(span, constraint) - span),
      `${where}: J3′ ${key} span constrained`,
    ).toBeLessThanOrEqual(FRACTION_TOLERANCE);
    if (!constraint.bounds) continue;
    expect(
      Math.max(constraint.bounds[0] - start, end - constraint.bounds[1]),
      `${where}: J3′ ${key} overshoot under one span`,
    ).toBeLessThan(span);
  }
};

/** J11 and J12: what an event may do to the model before it. */
const checkTransitionInvariants = (
  previous: ViewportModel,
  model: ViewportModel,
  event: HarnessEvent,
  where: string,
) => {
  // J11: INTERRUPT and UNMOUNT end any settle; UNMOUNT ends everything.
  if (event.type === "INTERRUPT" || event.type === "UNMOUNT") {
    expect(model.settle, `${where}: J11 settle`).toBeNull();
  }
  if (event.type === "UNMOUNT") {
    expect(model.phase, `${where}: J11 phase`).toBe("idle");
    expect(model.active, `${where}: J11 flags`).toEqual({
      pan: false,
      pinch: false,
    });
  }

  // J12: momentum moves each edge with its release velocity (a pan by +d
  // moves the window by -d, panStep) and never speeds up.
  const before = previous.settle;
  if (event.type !== "SETTLE_FRAME" || before?.kind !== "momentum") return;
  const after = model.settle;
  for (const [key, v] of [
    ["x", before.vx],
    ["y", before.vy],
  ] as const) {
    const moved = model.window[key][0] - previous.window[key][0];
    expect(moved * v, `${where}: J12 ${key} direction`).toBeLessThanOrEqual(
      FRACTION_TOLERANCE,
    );
    if (after?.kind !== "momentum") continue;
    const next = key === "x" ? after.vx : after.vy;
    expect(next * v, `${where}: J12 ${key} sign`).toBeGreaterThanOrEqual(0);
    expect(Math.abs(next), `${where}: J12 ${key} speed`).toBeLessThanOrEqual(
      Math.abs(v),
    );
  }
};

/** The settle timing constants, for the J9 bound. */
const FRAME_MS = 16;
const MOMENTUM_FLOOR = 0.02;
const SNAP_EASE_MS = 250;

const easeFrames = (remaining: number) =>
  Math.ceil(Math.max(0, remaining) / FRAME_MS) + 1;

/** J9's bound on the 16 ms frames a settle may take to reach idle. */
export const settleFrameLimit = (
  settle: ViewportSettle | null,
  settings: ViewportSettings,
) => {
  if (!settle) return 0;
  switch (settle.kind) {
    // J9 leaves follow mode out: it runs until a pause. The sequences send
    // no follow events.
    case "follow":
      return 0;
    case "adopt":
      // A moved frame, then the quiet one.
      return 2;
    case "ease":
      return easeFrames(settle.duration - settle.t);
    case "momentum": {
      const speed = Math.hypot(settle.vx, settle.vy);
      const ms =
        speed > MOMENTUM_FLOOR
          ? Math.log(MOMENTUM_FLOOR / speed) /
            Math.log(settings.momentum.deceleration)
          : 0;
      // Then an ease to the lattice, or one quiet frame.
      return Math.ceil(ms / FRAME_MS) + 1 + easeFrames(SNAP_EASE_MS);
    }
  }
};

const onLattice = (value: number, lattice: number[]) =>
  lattice.some((entry) => Math.abs(entry - value) <= FRACTION_TOLERANCE);

/**
 * J9 and J10: from a settling model, 16 ms frames alone reach idle within
 * settleFrameLimit, leave the window constrained, and, for a settle that
 * began at a release with snap configured, leave each snapped axis's edge on
 * its lattice unless a bound holds it.
 */
const checkSettleEnds = (
  model: ViewportModel,
  run: ViewportRun,
  where: string,
) => {
  if (model.phase !== "settling") return;
  const limit = settleFrameLimit(model.settle, run.settings);
  const frame: HarnessEvent = { type: "SETTLE_FRAME", dt: FRAME_MS };
  let current = model;
  for (let i = 0; i < limit && current.phase === "settling"; i++) {
    const next = reduce(current, frame);
    checkTransitionInvariants(current, next, frame, `${where} J9 frame ${i}`);
    current = next;
  }
  expect(current.phase, `${where}: J9 idle within ${limit} frames`).toBe(
    "idle",
  );
  expect(
    sameWindow(
      constrain(current.window, current.constraints),
      current.window,
      FRACTION_TOLERANCE,
    ),
    `${where}: J10 constrained ${JSON.stringify(current.window)}`,
  ).toBe(true);
  if (!run.snapping) return;
  for (const key of ["x", "y"] as const) {
    const lattice = run.settings.snap[key];
    if (!lattice) continue;
    const [start, end] = current.window[key];
    const bounds = current.constraints[key].bounds;
    const held =
      bounds !== null &&
      (start <= bounds[0] + FRACTION_TOLERANCE ||
        end >= bounds[1] - FRACTION_TOLERANCE);
    expect(
      held || onLattice(start, lattice),
      `${where}: J10 ${key} edge ${start} on the lattice`,
    ).toBe(true);
  }
};

// ---------------------------------------------------------------------------
// Expectations
// ---------------------------------------------------------------------------

export const checkViewportExpect = (
  run: Pick<ViewportRun, "model" | "outputs">,
  expected: ViewportExpect,
  where: string,
  /** Not read: charts on one transformState have one model. */
  _other?: ViewportModel,
) => {
  const { model, outputs } = run;
  if (expected.phase !== undefined) {
    expect(model.phase, `${where}: phase`).toBe(expected.phase);
  }
  if (expected.sharedPhase !== undefined) {
    expect(outputs.phase.value, `${where}: sharedPhase`).toBe(
      expected.sharedPhase,
    );
  }
  if (expected.panActive !== undefined) {
    expect(outputs.panActive.value, `${where}: panActive`).toBe(
      expected.panActive,
    );
  }
  if (expected.zoomActive !== undefined) {
    expect(outputs.zoomActive.value, `${where}: zoomActive`).toBe(
      expected.zoomActive,
    );
  }
  if (expected.active) {
    if (expected.active.pan !== undefined) {
      expect(model.active.pan, `${where}: active.pan`).toBe(
        expected.active.pan,
      );
    }
    if (expected.active.pinch !== undefined) {
      expect(model.active.pinch, `${where}: active.pinch`).toBe(
        expected.active.pinch,
      );
    }
  }
  if (expected.window) {
    for (const key of ["x", "y"] as const) {
      for (const i of [0, 1]) {
        expect(
          Math.abs(model.window[key][i]! - expected.window[key][i]!),
          `${where}: window.${key}[${i}] ${model.window[key][i]}`,
        ).toBeLessThanOrEqual(FRACTION_TOLERANCE);
      }
    }
  }
  if (expected.matrix) {
    const m = outputs.matrix.value;
    const slots = { kx: 0, ky: 5, tx: 3, ty: 7 } as const;
    for (const key of ["kx", "ky", "tx", "ty"] as const) {
      const value = expected.matrix[key];
      if (value === undefined) continue;
      expect(
        Math.abs(m[slots[key]] - value),
        `${where}: matrix.${key} ${m[slots[key]]}`,
      ).toBeLessThanOrEqual(MATRIX_TOLERANCE);
    }
  }
};

// ---------------------------------------------------------------------------
// Random streams
// ---------------------------------------------------------------------------

/** mulberry32, as in the press harness. */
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

export const randomAxisConstraint = (
  random: () => number,
): ViewportAxisConstraint => {
  const bounded = random() < 0.5;
  const b0 = random() * 0.5 - 0.25;
  const bounds: ViewportSpan | null = bounded
    ? [b0, b0 + 0.5 + random() * 1.5]
    : null;
  const minSpan = random() < 0.5 ? 0 : 0.05 + random() * 0.3;
  const maxSpan = random() < 0.5 ? Infinity : minSpan + 0.5 + random() * 3;
  return { bounds, minSpan, maxSpan };
};

const ALL: ViewportDimensions = { x: true, y: true };

type GeneratorState = { pinchScale: number };

/**
 * One event of the basic random stream: gestures that start, change, end,
 * and cancel in any order and overlap, with layout, constraint, window,
 * matrix, and reset events in between. Keep its draws from `random` as they
 * are: seeded rows replay them.
 */
const randomViewportEvent = (
  random: () => number,
  layout: ViewportLayout,
  withConstraints: boolean,
  state: GeneratorState,
): HarnessEvent => {
  const pick = <T>(values: T[]) =>
    values[Math.floor(random() * values.length)]!;
  const between = (min: number, max: number) => min + random() * (max - min);
  const focal = () => ({
    focalX: between(layout.left - 50, layout.left + layout.width + 50),
    focalY: between(layout.top - 50, layout.top + layout.height + 50),
  });
  const roll = random();
  if (roll < 0.25) {
    return {
      type: "PAN_CHANGE",
      dx: between(-80, 80),
      dy: between(-80, 80),
      dims: pick([ALL, { x: true, y: false }, { x: false, y: true }]),
    };
  } else if (roll < 0.45) {
    state.pinchScale *= between(0.7, 1.4);
    return {
      type: "PINCH_CHANGE",
      scale: state.pinchScale,
      ...focal(),
      dims: pick([ALL, { x: true, y: false }]),
    };
  } else if (roll < 0.52) {
    return { type: "PAN_START" };
  } else if (roll < 0.58) {
    return { type: "PAN_END", vx: between(-500, 500), vy: 0 };
  } else if (roll < 0.64) {
    state.pinchScale = 1;
    return { type: "PINCH_START", ...focal() };
  } else if (roll < 0.7) {
    state.pinchScale = 1;
    return { type: "PINCH_END" };
  } else if (roll < 0.75) {
    return { type: "CANCEL", gesture: pick(["pan", "pinch"] as const) };
  } else if (roll < 0.8) {
    return { type: "LAYOUT", ...layout };
  } else if (roll < 0.86 && withConstraints) {
    return {
      type: "CONSTRAINTS",
      x: random() < 0.3 ? UNCONSTRAINED.x : randomAxisConstraint(random),
      y: random() < 0.3 ? UNCONSTRAINED.y : randomAxisConstraint(random),
    };
  } else if (roll < 0.91) {
    const start = between(-1, 1);
    const startY = between(-1, 1);
    return {
      type: "SET_WINDOW",
      window: {
        x: [start, start + between(0.05, 2)],
        y: [startY, startY + between(0.05, 2)],
      },
    };
  } else if (roll < 0.97) {
    return {
      type: "SET_MATRIX",
      kx: pick([between(0.3, 5), 0, Number.NaN]),
      ky: between(0.3, 5),
      tx: between(-800, 800),
      ty: between(-800, 800),
    };
  }
  return { type: "RESET" };
};

/**
 * The basic random stream (row R1): gesture, layout, constraint, window,
 * matrix and reset events, with no settle events.
 */
export const generateViewportSteps = ({
  random,
  steps,
  layouts,
  withConstraints,
}: {
  random: () => number;
  steps: number;
  layouts: ViewportLayout[];
  withConstraints: boolean;
}): ViewportStep[] => {
  const pick = <T>(values: T[]) =>
    values[Math.floor(random() * values.length)]!;
  const state = { pinchScale: 1 };
  const result: ViewportStep[] = [];
  for (let i = 0; i < steps; i++) {
    const layout = pick(layouts);
    result.push({
      event: randomViewportEvent(random, layout, withConstraints, state),
    });
  }
  return result;
};

/**
 * The settling stream (row VR2): the basic stream's events with flicks,
 * settle frames (single and in runs long enough to finish a settle),
 * interrupts, animated window changes, and unmounts mixed in.
 */
export const generateSettlingSteps = ({
  random,
  steps,
  layouts,
  withConstraints,
}: {
  random: () => number;
  steps: number;
  layouts: ViewportLayout[];
  withConstraints: boolean;
}): ViewportStep[] => {
  const pick = <T>(values: T[]) =>
    values[Math.floor(random() * values.length)]!;
  const between = (min: number, max: number) => min + random() * (max - min);
  const state = { pinchScale: 1 };
  const result: ViewportStep[] = [];
  for (let i = 0; i < steps; i++) {
    const layout = pick(layouts);
    const roll = random();
    let step: ViewportStep;
    if (roll < 0.15) {
      step = {
        event: { type: "SETTLE_FRAME", dt: pick([16, between(0, 40)]) },
        repeat: random() < 0.3 ? 1 + Math.floor(random() * 60) : 1,
      };
    } else if (roll < 0.2) {
      step = {
        event: {
          type: "PAN_END",
          vx: between(-3000, 3000),
          vy: between(-3000, 3000),
        },
      };
    } else if (roll < 0.23) {
      step = { event: { type: "INTERRUPT" } };
    } else if (roll < 0.25) {
      step = { event: { type: "SETTLE_END" } };
    } else if (roll < 0.27) {
      const start = between(-1, 1);
      step = {
        event: {
          type: "SET_WINDOW",
          window: {
            x: [start, start + between(0.05, 2)],
            y: [0, between(0.05, 2)],
          },
          duration: pick([0, 300, between(1, 600)]),
        },
      };
    } else if (roll < 0.29) {
      step = { event: { type: "RESET", duration: pick([0, 300]) } };
    } else if (roll < 0.3) {
      step = { event: { type: "UNMOUNT" } };
    } else {
      step = {
        event: randomViewportEvent(random, layout, withConstraints, state),
      };
    }
    if (step.event.type === "UNMOUNT") state.pinchScale = 1;
    result.push(step);
  }
  return result;
};
