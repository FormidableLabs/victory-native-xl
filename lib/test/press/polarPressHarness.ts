/**
 * The polar press runner's harness, on top of the Cartesian one: the same
 * reducer, event parsing and random streams, with the polar apply step,
 * hit layers built by `computePieSlices`, and the polar invariants below.
 *
 * Plain `{ value }` objects stand in for shared values; the reducer and
 * `applyPolarPressOutputs` run exactly as they do in a worklet.
 */
import { expect } from "vitest";
import type { Matrix4 } from "react-native-skia";
import { getChartTouchCoordinates } from "../../src/shared/press/getChartTouchCoordinates";
import {
  createPressModel,
  type PressModel,
  type PressSelectionContext,
  reduceChartPress,
} from "../../src/shared/press/reduceChartPress";
import { computePieSlices } from "../../src/pie/utils/computePieSlices";
import {
  applyPolarPressAtPointer,
  applyPolarPressIndex,
  applyPolarPressOutputs,
  type PolarPressContext,
} from "../../src/polar/utils/applyPolarPressOutputs";
import {
  createPolarHitLayer,
  getPolarPressHit,
  type PolarHitLayer,
} from "../../src/polar/utils/getPolarPressHit";
import {
  createPolarPressState,
  type PolarPressState,
} from "../../src/polar/utils/polarPressState";
import { getPolarPressSelectionContext } from "../../src/polar/utils/polarPressSelection";
import {
  assertKeys,
  checkModelInvariants,
  getFixture,
  getSelectedIndices,
  isResolved,
  parsePressEvent,
  type PressStep,
} from "./pressCore";
import { fakeSharedValue as plainValue } from "../utils/fakeSharedValue";

// ---------------------------------------------------------------------------
// Fixture parsing. Unknown keys and event names throw.
// ---------------------------------------------------------------------------

export type PolarLayerSpec = {
  center: [number, number];
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  sweep: number;
  values: number[];
  padAngle?: number;
};

export type PolarFixtureData = {
  layers: PolarLayerSpec[];
  /** The labelKey values, per data index (default: the index as a string). */
  labels?: string[];
};

export type PolarExpect = {
  phase?: string;
  isActive?: boolean[];
  matchedIndex?: number[];
  value?: number[];
  angle?: number[];
  radius?: number[];
  centroid?: [number, number][];
  slots?: (number | null)[];
  dataVersion?: number;
  isSelected?: boolean[];
  selected?: (number | null)[];
  hover?: boolean;
};

/** A polar row's chart options: a boolean tap, and no maxDistance. */
export type PolarOptions = { tap: boolean; hover: boolean };

export type PolarSequence = {
  id: string;
  name: string;
  pressStates?: number;
  data?: string;
  events?: unknown[][];
  expect?: PolarExpect;
  tap?: boolean;
  hover?: boolean;
  random?: {
    seed: number;
    steps: number;
    maxFingers: number;
    pressStates: number;
    fixtures: string[];
  };
};

export type PolarFixtureFile = {
  version: number;
  notes: string[];
  fixtures: Record<string, PolarFixtureData>;
  sequences: PolarSequence[];
};

const EXPECT_KEYS = [
  "phase",
  "isActive",
  "matchedIndex",
  "value",
  "angle",
  "radius",
  "centroid",
  "slots",
  "dataVersion",
  "isSelected",
  "selected",
  "hover",
];

const LAYER_KEYS = [
  "center",
  "innerRadius",
  "outerRadius",
  "startAngle",
  "sweep",
  "values",
  "padAngle",
];

export const parsePolarFixture = (raw: unknown): PolarFixtureFile => {
  assertKeys(raw, ["version", "notes", "fixtures", "sequences"], "file");
  // The checks below cover the keys and some values; the cast trusts the
  // fixture for the values they skip.
  const file = raw as PolarFixtureFile;
  if (file.version !== 1) {
    throw new Error(`file: unknown version ${String(file.version)}`);
  }

  for (const [name, fixture] of Object.entries(file.fixtures)) {
    assertKeys(fixture, ["layers", "labels"], `fixture ${name}`);
    fixture.layers.forEach((layer, i) =>
      assertKeys(layer, LAYER_KEYS, `fixture ${name}.layers[${i}]`),
    );
  }

  for (const sequence of file.sequences) {
    const where = `sequence ${sequence.id}`;
    assertKeys(
      sequence,
      [
        "id",
        "name",
        "pressStates",
        "data",
        "events",
        "expect",
        "random",
        "tap",
        "hover",
      ],
      where,
    );
    if (sequence.expect) {
      assertKeys(sequence.expect, EXPECT_KEYS, `${where}.expect`);
    }
    if (sequence.random) {
      assertKeys(
        sequence.random,
        ["seed", "steps", "maxFingers", "pressStates", "fixtures"],
        `${where}.random`,
      );
      for (const name of sequence.random.fixtures)
        getFixture(file, name, where);
    }
    if (sequence.data !== undefined) getFixture(file, sequence.data, where);
  }

  return file;
};

/**
 * One fixture event: the Cartesian events, without `SELECT "point"` (polar
 * charts have no `selectAt`).
 */
export const parsePolarEvent = (
  file: PolarFixtureFile,
  raw: unknown[],
  where: string,
): PressStep<PolarFixtureData> => {
  const step = parsePressEvent(file, raw, where);
  if (step.event.type === "SELECT_POINT") {
    throw new Error(`${where}: unknown event "SELECT point"`);
  }
  return step;
};

/** A fixture's hit layers, in registration order, from computePieSlices. */
export const buildPolarLayers = (fixture: PolarFixtureData): PolarHitLayer[] =>
  fixture.layers.map((spec, order) => {
    const center = { x: spec.center[0], y: spec.center[1] };
    return createPolarHitLayer({
      order,
      slices: computePieSlices({
        data: spec.values.map((value, i) => ({ value, label: `s${i}` })),
        valueKey: "value",
        labelKey: "label",
        colorKey: "color",
        startAngle: spec.startAngle,
        circleSweepDegrees: spec.sweep,
        innerRadius: spec.innerRadius,
        radius: spec.outerRadius,
        center,
        padAngle: spec.padAngle,
      }),
      center,
      innerRadius: spec.innerRadius,
      outerRadius: spec.outerRadius,
      startAngle: spec.startAngle,
      sweep: spec.sweep,
    });
  });

/** The same data laid out again: centres and radii scaled by `factor`. */
export const relayoutPolar = (
  fixture: PolarFixtureData,
  factor: number,
): PolarFixtureData => ({
  layers: fixture.layers.map((layer) => ({
    ...layer,
    center: [layer.center[0] * factor, layer.center[1] * factor],
    innerRadius: layer.innerRadius * factor,
    outerRadius: layer.outerRadius * factor,
  })),
});

// ---------------------------------------------------------------------------
// States and context
// ---------------------------------------------------------------------------

export type TestPolarPressState = PolarPressState;

export const makePolarPressStates = (n: number): TestPolarPressState[] =>
  Array.from({ length: n }, () => createPolarPressState(plainValue));

export type PolarWorld = {
  fixture: PolarFixtureData;
  transform: Matrix4 | undefined;
};

export const buildPolarContext = (world: PolarWorld): PolarPressContext => ({
  layers: buildPolarLayers(world.fixture),
  transform: world.transform,
});

/** The selection keys: the fixture's labels, else each index as a string. */
export const getPolarKeys = (fixture: PolarFixtureData) =>
  fixture.labels ??
  Array.from(
    {
      length: Math.max(
        0,
        ...fixture.layers.map((layer) => layer.values.length),
      ),
    },
    (_, i) => String(i),
  );

/**
 * The reducer's selection context, as the chart builds it: the fixture's
 * labels, the press hit by angle and the analytic tap hit, which a headless
 * test checks against the drawn path (`polar-tap-hit.test.ts`).
 */
export const buildPolarSelectionContext = (
  world: PolarWorld,
  options: PolarOptions,
): PressSelectionContext =>
  getPolarPressSelectionContext(
    buildPolarContext(world),
    getPolarKeys(world.fixture),
    {
      tap: options.tap,
      selectOnRelease: false,
      hover: options.hover,
      pinchEnabled: false,
    },
  );

export type PolarSnapshot = {
  isActive: boolean;
  matchedIndex: number;
  value: number;
  angle: number;
  radius: number;
  centroid: [number, number];
};

export const snapshotPolarState = (state: PolarPressState): PolarSnapshot => ({
  isActive: state.isActive.value,
  matchedIndex: state.matchedIndex.value,
  value: state.value.value,
  angle: state.angle.value,
  radius: state.radius.value,
  centroid: [state.centroid.x.value, state.centroid.y.value],
});

export const POLAR_RESET: PolarSnapshot = {
  isActive: false,
  matchedIndex: -1,
  value: 0,
  angle: 0,
  radius: 0,
  centroid: [0, 0],
};

const expectSnapshotClose = (
  actual: PolarSnapshot,
  expected: PolarSnapshot,
  tolerance: number,
  where: string,
) => {
  expect(actual.isActive, `${where} isActive`).toBe(expected.isActive);
  expect(actual.matchedIndex, `${where} matchedIndex`).toBe(
    expected.matchedIndex,
  );
  const numbers: [string, number, number][] = [
    ["value", actual.value, expected.value],
    ["angle", actual.angle, expected.angle],
    ["radius", actual.radius, expected.radius],
    ["centroid.x", actual.centroid[0], expected.centroid[0]],
    ["centroid.y", actual.centroid[1], expected.centroid[1]],
  ];
  for (const [key, a, b] of numbers) {
    expect(Math.abs(a - b), `${where} ${key} ${a} vs ${b}`).toBeLessThanOrEqual(
      tolerance,
    );
  }
};

const cloneState = (state: TestPolarPressState) => {
  const clone = makePolarPressStates(1)[0]!;
  clone.isActive.value = state.isActive.value;
  clone.isSelected.value = state.isSelected.value;
  clone.matchedIndex.value = state.matchedIndex.value;
  clone.value.value = state.value.value;
  clone.angle.value = state.angle.value;
  clone.radius.value = state.radius.value;
  clone.centroid.x.value = state.centroid.x.value;
  clone.centroid.y.value = state.centroid.y.value;
  return clone;
};

const isHittable = (layer: PolarHitLayer, index: number) => {
  const slice = layer.slices[index];
  if (!slice) return false;
  const width = (layer.sweep < 0 ? -1 : 1) * (slice.end - slice.start);
  return (
    width > 0 &&
    Number.isFinite(width) &&
    slice.value > 0 &&
    Number.isFinite(slice.value)
  );
};

// ---------------------------------------------------------------------------
// Invariants: I1-I3, I8 (shared), I7, and the polar ones
// ---------------------------------------------------------------------------

export const checkPolarInvariants = ({
  model,
  previousModel,
  step,
  world,
  states,
  where,
}: {
  model: PressModel;
  previousModel: PressModel;
  step: PressStep<PolarFixtureData>;
  world: PolarWorld;
  states: TestPolarPressState[];
  where: string;
}) => {
  const ctx = buildPolarContext(world);
  checkModelInvariants({ model, states, where });

  // isSelected[i] === (selected[i] !== null), waiting for data or not
  states.forEach((state, i) => {
    expect(state.isSelected.value, `${where}: isSelected state ${i}`).toBe(
      !!model.selected[i],
    );
  });

  // matchedIndex in [-1, data length - 1]; a live slot matches a
  // hittable slice, and has -1 only when the layer the hit test chose (the
  // nearest ring) has no hittable slice. A selection waiting for data holds
  // its own index instead (checked below).
  const len = Math.max(0, ...ctx.layers.map((layer) => layer.slices.length));
  states.forEach((state, i) => {
    const index = state.matchedIndex.value;
    const waiting = model.selected[i];
    const undriven =
      model.slots[i] === null && !(i === 0 && model.hover !== null);
    if (waiting && !isResolved(waiting) && undriven) return;
    expect(
      index >= -1 && index <= len - 1,
      `${where}: matchedIndex ${index} of ${len} (state ${i})`,
    ).toBe(true);
    const pointer = model.lastPointer[i];
    if (model.slots[i] === null || !pointer) return;
    const hit = getPolarPressHit(
      getChartTouchCoordinates({
        touch: pointer,
        transform: ctx.transform,
      }),
      ctx.layers,
    );
    const layer = ctx.layers[hit.layerIndex];
    if (index === -1) {
      const chosenHittable =
        layer !== undefined &&
        layer.slices.some((_, slice) => isHittable(layer, slice));
      expect(
        chosenHittable,
        `${where}: live state ${i} has a match in the chosen layer`,
      ).toBe(false);
    } else {
      expect(
        layer !== undefined && isHittable(layer, index),
        `${where}: state ${i} matched slice ${index} is hittable`,
      ).toBe(true);
    }
  });

  // A live slot's outputs, and state 0's under the hover pointer,
  // equal apply(pointer) from the current layers and transform.
  states.forEach((state, i) => {
    const pointer =
      model.slots[i] !== null
        ? model.lastPointer[i]
        : i === 0
          ? model.hover
          : null;
    if (!pointer) return;
    const expected = makePolarPressStates(1)[0]!;
    expected.isActive.value = true;
    applyPolarPressAtPointer(expected, pointer, ctx);
    expectSnapshotClose(
      snapshotPolarState(state),
      snapshotPolarState(expected),
      1e-9,
      `${where}: live outputs, state ${i}`,
    );
  });

  // A selected state that no finger or hover drives shows its
  // selection, computed afresh from the current layers.
  states.forEach((state, i) => {
    const selection = model.selected[i];
    if (!isResolved(selection) || model.slots[i] !== null) return;
    if (i === 0 && model.hover !== null) return;
    const expected = makePolarPressStates(1)[0]!;
    applyPolarPressIndex(expected, selection!.index, ctx);
    expectSnapshotClose(
      snapshotPolarState(state),
      snapshotPolarState(expected),
      1e-9,
      `${where}: selection outputs, state ${i}`,
    );
  });

  // A selection waiting for data shows its index at the reset
  // values.
  states.forEach((state, i) => {
    const selection = model.selected[i];
    if (!selection || isResolved(selection) || model.slots[i] !== null) return;
    if (i === 0 && model.hover !== null) return;
    expect(
      snapshotPolarState(state),
      `${where}: waiting selection, state ${i}`,
    ).toEqual({ ...POLAR_RESET, matchedIndex: selection.index });
  });

  // I6′: after DATA_CHANGED, every press state without a live finger,
  // the hover pointer or a selection is at the reset values.
  if (step.event.type === "DATA_CHANGED") {
    states.forEach((state, i) => {
      if (model.slots[i] !== null || model.selected[i]) return;
      if (i === 0 && model.hover !== null) return;
      expect(snapshotPolarState(state), `${where}: I6′ state ${i}`).toEqual(
        POLAR_RESET,
      );
    });
    if (previousModel.phase === "idle") {
      expect(model.phase, `${where}: I6 stays idle`).toBe("idle");
    }
  }
};

/** What the polar runner hands the reducer: the chart's selection context. */
const getPolarSelection = (
  world: PolarWorld,
  options: PolarOptions,
): PressSelectionContext => buildPolarSelectionContext(world, options);

/** I7: applying the same DATA_CHANGED twice has the same outputs as once. */
const checkIdempotent = ({
  model,
  step,
  world,
  states,
  options,
  where,
}: {
  model: PressModel;
  step: PressStep<PolarFixtureData>;
  world: PolarWorld;
  states: TestPolarPressState[];
  options: PolarOptions;
  where: string;
}) => {
  const clones = states.map(cloneState);
  const again = reduceChartPress(
    model,
    step.event,
    getPolarSelection(world, options),
  );
  applyPolarPressOutputs(again, buildPolarContext(world), clones);

  expect(again.phase, `${where}: I7 phase`).toBe(model.phase);
  expect(again.slots, `${where}: I7 slots`).toEqual(model.slots);
  expect(again.pending, `${where}: I7 pending`).toEqual(model.pending);
  expect(again.dataVersion, `${where}: I7 version`).toBe(model.dataVersion);
  expect(again.selected, `${where}: I7 selected`).toEqual(model.selected);
  expect(clones.map(snapshotPolarState), `${where}: I7 outputs`).toEqual(
    states.map(snapshotPolarState),
  );
  expect(
    clones.map((state) => state.isSelected.value),
    `${where}: I7 isSelected`,
  ).toEqual(states.map((state) => state.isSelected.value));
};

// ---------------------------------------------------------------------------
// Running
// ---------------------------------------------------------------------------

export type PolarRun = {
  model: PressModel;
  world: PolarWorld;
  states: TestPolarPressState[];
  options: PolarOptions;
};

export const startPolarRun = (
  fixture: PolarFixtureData,
  n: number,
  options: PolarOptions = { tap: false, hover: false },
): PolarRun => ({
  model: createPressModel(n),
  world: { fixture, transform: undefined },
  states: makePolarPressStates(n),
  options,
});

export const stepPolarRun = (
  run: PolarRun,
  step: PressStep<PolarFixtureData>,
  where: string,
) => {
  if (step.fixture) run.world.fixture = step.fixture;
  if (step.transform) run.world.transform = step.transform;

  const previousModel = run.model;
  const model = reduceChartPress(
    previousModel,
    step.event,
    getPolarSelection(run.world, run.options),
  );
  run.model = model;

  // Outputs of STATES_CHANGED go to the states being replaced.
  applyPolarPressOutputs(model, buildPolarContext(run.world), run.states);
  if (step.event.type === "STATES_CHANGED") {
    run.states = makePolarPressStates(step.event.n);
  }

  checkPolarInvariants({
    model,
    previousModel,
    step,
    world: run.world,
    states: run.states,
    where,
  });

  if (step.event.type === "DATA_CHANGED") {
    checkIdempotent({
      model,
      step,
      world: run.world,
      states: run.states,
      options: run.options,
      where,
    });
  }
};

/** Number fields compare within 1e-6 (the fixture's precision). */
export const checkPolarExpect = (
  run: PolarRun,
  expected: PolarExpect,
  where: string,
) => {
  const { states } = run;
  const close = (key: string, actual: number[], wanted: number[]) => {
    expect(actual.length, `${where}: ${key} length`).toBe(wanted.length);
    wanted.forEach((value, i) =>
      expect(
        Math.abs(actual[i]! - value),
        `${where}: ${key}[${i}] ${actual[i]} vs ${value}`,
      ).toBeLessThanOrEqual(1e-6),
    );
  };

  if (expected.phase !== undefined) {
    expect(run.model.phase, `${where}: phase`).toBe(expected.phase);
  }
  if (expected.slots !== undefined) {
    expect(run.model.slots, `${where}: slots`).toEqual(expected.slots);
  }
  if (expected.dataVersion !== undefined) {
    expect(run.model.dataVersion, `${where}: dataVersion`).toBe(
      expected.dataVersion,
    );
  }
  if (expected.hover !== undefined) {
    expect((run.model.hover ?? null) !== null, `${where}: hover`).toBe(
      expected.hover,
    );
  }
  if (expected.selected !== undefined) {
    expect(getSelectedIndices(run.model), `${where}: selected`).toEqual(
      expected.selected,
    );
  }
  if (expected.isActive !== undefined) {
    expect(
      states.map((state) => state.isActive.value),
      `${where}: isActive`,
    ).toEqual(expected.isActive);
  }
  if (expected.isSelected !== undefined) {
    expect(
      states.map((state) => state.isSelected.value),
      `${where}: isSelected`,
    ).toEqual(expected.isSelected);
  }
  if (expected.matchedIndex !== undefined) {
    expect(
      states.map((state) => state.matchedIndex.value),
      `${where}: matchedIndex`,
    ).toEqual(expected.matchedIndex);
  }
  if (expected.value !== undefined) {
    close(
      "value",
      states.map((state) => state.value.value),
      expected.value,
    );
  }
  if (expected.angle !== undefined) {
    close(
      "angle",
      states.map((state) => state.angle.value),
      expected.angle,
    );
  }
  if (expected.radius !== undefined) {
    close(
      "radius",
      states.map((state) => state.radius.value),
      expected.radius,
    );
  }
  if (expected.centroid !== undefined) {
    close(
      "centroid",
      states.flatMap((state) => [
        state.centroid.x.value,
        state.centroid.y.value,
      ]),
      expected.centroid.flat(),
    );
  }
};
