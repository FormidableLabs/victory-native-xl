/**
 * The Cartesian press harness for the press reducer's sequence runner and
 * model test, built on the family-neutral `pressCore`, which it re-exports.
 *
 * Plain `{ value }` objects stand in for shared values; the reducer and
 * `applyPressOutputs` run exactly as they do in a worklet.
 */
import { expect } from "vitest";
import type { SharedValue } from "react-native-reanimated";
import type { ChartPressState } from "../../src/cartesian/hooks/useChartPressState";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import { getChartTouchCoordinates } from "../../src/shared/press/getChartTouchCoordinates";
import { getClosestDatumIndex } from "../../src/cartesian/utils/press/getClosestDatumIndex";
import {
  applyPressAtPointer,
  applyPressOutputs,
  applyPressSelections,
  type PressContext,
} from "../../src/cartesian/utils/press/cartesianPressOutputs";
import {
  type ChartPressYHit,
  createPressModel,
  type PressModel,
  type PressPoint,
  type PressSelection,
  type PressSelectionContext,
  reduceChartPress,
} from "../../src/shared/press/reduceChartPress";
import { readPressSelectionSeed } from "../../src/shared/press/pressStates";
import { getStackedBarTouchSegmentIndex } from "../../src/cartesian/utils/press/getStackedBarTouchSegmentIndex";
import { getValueAxisValue } from "../../src/cartesian/utils/press/getTouchDomainValue";
import { getTransformComponents } from "../../src/utils/transform";
import { fakeSharedValue as plainValue } from "../utils/fakeSharedValue";
import {
  checkModelInvariants,
  createRandom,
  DEFAULT_PRESS_OPTIONS,
  eachValue,
  generatePressSteps,
  getFixture,
  getMaxDistanceOracle,
  getPressOptions,
  getRecognisedTap,
  getSelectedIndices,
  IDEMPOTENT_EVENTS,
  initSnapshot,
  isDriven,
  isResolved,
  parsePressEvent,
  type PressExpect,
  type PressFixtureData,
  type PressFixtureFile,
  type PressInit,
  type PressOptions,
  type PressSequence,
  type PressSnapshot,
  type PressStep,
  type PressWorld,
  relayout,
  RESET_RESTORES_INIT,
  type TapTrack,
  updateTapTrack,
} from "./pressCore";

export * from "./pressCore";

// ---------------------------------------------------------------------------
// States and context
// ---------------------------------------------------------------------------

export type TestPressState = ChartPressState<PressInit> & {
  isSelected: SharedValue<boolean>;
};

/**
 * Fresh press states. `seed[i]` is the index state i holds as selected, as
 * `initialSelectedIndex` or a selection made before a remount leaves it.
 */
export const makePressStates = (
  n: number,
  init: PressInit,
  seed?: readonly (number | null)[],
): TestPressState[] =>
  Array.from({ length: n }, (_, i) => {
    const state = createChartPressState(init, plainValue);
    state.isSelected ??= plainValue(false);
    const index = seed?.[i];
    if (index !== undefined && index !== null) {
      state.isSelected.value = true;
      state.matchedIndex.value = index;
    }
    return state;
  });

export const buildPressContext = (world: PressWorld): PressContext => {
  const { fixture } = world;
  const series: PressContext["series"] = {};
  let min = Infinity;
  let max = -Infinity;
  for (const [key, { o, i }] of Object.entries(fixture.y)) {
    series[key] = { positions: o, values: i };
    for (const value of i) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }

  return {
    orientation: fixture.orientation,
    yKeys: Object.keys(fixture.y),
    categoryPositions: fixture.ox,
    xValues: fixture.ix,
    series,
    valueAxis: {
      range: [fixture.plotBounds.bottom, fixture.plotBounds.top],
      domain: Number.isFinite(min) ? [min, max] : [0, 1],
      type: "linear",
    },
    transform: world.transform,
  };
};

/** The press hit at a pre-transform point, as the reducer's context sees it. */
const nearestCategory = (fixture: PressFixtureData, point: PressPoint) => {
  const index = getClosestDatumIndex({
    orientation: fixture.orientation,
    categoryPositions: fixture.ox,
    touchX: point.x,
    touchY: point.y,
  });
  return typeof index === "number" ? index : -1;
};

/**
 * The Cartesian tap hit, written from the tap rule as the oracle for the
 * tap check: a miss outside the plot rectangle (which does not move
 * with the transform) or farther than `maxDistance` along the category axis
 * from the nearest category's transformed position; otherwise that category.
 */
export const getTapHitOracle = (
  world: PressWorld,
  options: PressOptions,
  pointer: PressPoint,
) => {
  const { fixture, transform } = world;
  const bounds = fixture.plotBounds;
  if (
    pointer.x < bounds.left ||
    pointer.x > bounds.right ||
    pointer.y < bounds.top ||
    pointer.y > bounds.bottom
  ) {
    return -1;
  }
  const index = nearestCategory(
    fixture,
    getChartTouchCoordinates({ touch: pointer, transform }),
  );
  if (index === -1) return -1;
  const { scaleX, scaleY, translateX, translateY } =
    getTransformComponents(transform);
  const distance =
    fixture.orientation === "horizontal"
      ? Math.abs(scaleY * fixture.ox[index]! + translateY - pointer.y)
      : Math.abs(scaleX * fixture.ox[index]! + translateX - pointer.x);
  return distance > getMaxDistanceOracle(options) ? -1 : index;
};

/** The selection half of the reducer's context, built from the world. */
export const buildSelectionContext = (
  world: PressWorld,
  options: PressOptions,
): PressSelectionContext => ({
  keys: world.fixture.ix,
  tap: { enabled: options.tap, maxDistance: getMaxDistanceOracle(options) },
  selectOnRelease: options.selectOnRelease,
  hover: options.hover,
  pinchEnabled: options.pinch,
  toCanvas: (pointer) =>
    getChartTouchCoordinates({
      touch: pointer,
      transform: world.transform,
    }),
  nearest: (point) => nearestCategory(world.fixture, point),
  yHit: (point) => getStackedYHitOracle(world, point),
  tapHit: (pointer) => getTapHitOracle(world, options, pointer),
});

export const snapshotState = (state: TestPressState): PressSnapshot => {
  const y: Record<string, [number, number]> = {};
  for (const key in state.y) {
    y[key] = [state.y[key]!.value.value, state.y[key]!.position.value];
  }
  return {
    isActive: state.isActive.value,
    matchedIndex: state.matchedIndex.value,
    yIndex: state.yIndex.value,
    x: [state.x.value.value, state.x.position.value],
    y,
  };
};

const cloneState = (state: TestPressState, init: PressInit) => {
  const clone = makePressStates(1, init)[0]!;
  clone.isActive.value = state.isActive.value;
  clone.isSelected.value = state.isSelected.value;
  clone.matchedIndex.value = state.matchedIndex.value;
  clone.yIndex.value = state.yIndex.value;
  clone.x.value.value = state.x.value.value;
  clone.x.position.value = state.x.position.value;
  for (const key in state.y) {
    clone.y[key]!.value.value = state.y[key]!.value.value;
    clone.y[key]!.position.value = state.y[key]!.position.value;
  }
  return clone;
};

/**
 * `applyIndex(selection)` written from the fixture arrays (selection oracle):
 * inactive, the selected index, its x and y values and positions, and
 * `yIndex` from the selection's point through the stacked rule, else -1.
 */
export const getStackedYIndexOracle = (
  world: PressWorld,
  index: number,
  p: PressPoint | null,
) => {
  const { fixture } = world;
  return p
    ? getStackedBarTouchSegmentIndex({
        values: Object.keys(fixture.y).map((key) => fixture.y[key]!.i[index]!),
        touchValue: getValueAxisValue(
          fixture.orientation === "horizontal" ? p.x : p.y,
          buildPressContext(world).valueAxis,
        ),
      })
    : -1;
};

/** The stacked rule's hit at a pre-transform point: the value there. */
export const getStackedYHitOracle = (
  world: PressWorld,
  p: PressPoint,
): ChartPressYHit => ({
  value: getValueAxisValue(
    world.fixture.orientation === "horizontal" ? p.x : p.y,
    buildPressContext(world).valueAxis,
  ),
});

/**
 * The `yIndex` a selection shows, from the hit it stored when
 * it was made: the stacked segment at its value, or its point-mode key
 * among `keys`; -1 without a hit.
 */
export const getSelectionYIndexOracle = (
  world: PressWorld,
  keys: readonly string[],
  index: number,
  hit: ChartPressYHit | null,
) => {
  if (!hit) return -1;
  if ("key" in hit) return hit.key === null ? -1 : keys.indexOf(hit.key);
  const { fixture } = world;
  return getStackedBarTouchSegmentIndex({
    values: Object.keys(fixture.y).map((key) => fixture.y[key]!.i[index]!),
    touchValue: hit.value,
  });
};

export const selectionSnapshot = (
  selection: PressSelection,
  world: PressWorld,
  of: PressSnapshot,
  yIndex = getSelectionYIndexOracle(
    world,
    Object.keys(world.fixture.y),
    selection.index,
    selection.hit,
  ),
): PressSnapshot => {
  const { fixture } = world;
  const index = selection.index;
  const y: Record<string, [number, number]> = {};
  for (const key in of.y) {
    const series = fixture.y[key]!;
    y[key] = [series.i[index]!, series.o[index]!];
  }
  return {
    isActive: false,
    matchedIndex: index,
    yIndex,
    x: [fixture.ix[index]!, fixture.ox[index]!],
    y,
  };
};

/**
 * How a run builds the reducer's contexts and which oracles its checks use.
 * The default is the selection runner: oracle hits fed to the reducer, the
 * category tap oracle, and the stacked `yIndex` rule. The hit-mode runner
 * (hitModeHarness.ts) feeds the library's own contexts and checks them
 * against oracles written from the hit-mode rules.
 */
export type PressRunHooks = {
  pressContext: (world: PressWorld, options: PressOptions) => PressContext;
  selectionContext: (
    world: PressWorld,
    options: PressOptions,
  ) => PressSelectionContext;
  /** The tap hit at a container-space pointer, -1 for a miss. */
  tapHit: (
    world: PressWorld,
    options: PressOptions,
    pointer: PressPoint,
  ) => number;
  /** The hit a selection made at pre-transform point `p` stores. */
  selectionYHit: (
    world: PressWorld,
    options: PressOptions,
    index: number,
    p: PressPoint,
  ) => ChartPressYHit;
  /** The `yIndex` a resolved selection shows on state `state`. */
  selectionYIndex: (
    selection: PressSelection,
    world: PressWorld,
    options: PressOptions,
    state: TestPressState,
  ) => number;
  /** More checks after every event. */
  check?: (args: PressCheckArgs) => void;
};

export type PressCheckArgs = {
  model: PressModel;
  previousModel: PressModel;
  tap: PressPoint | null;
  step: PressStep;
  world: PressWorld;
  states: TestPressState[];
  init: PressInit;
  options: PressOptions;
  where: string;
};

export const DEFAULT_PRESS_HOOKS: PressRunHooks = {
  pressContext: (world) => buildPressContext(world),
  selectionContext: (world, options) => buildSelectionContext(world, options),
  tapHit: getTapHitOracle,
  selectionYHit: (world, _options, _index, p) => getStackedYHitOracle(world, p),
  selectionYIndex: (selection, world) =>
    getSelectionYIndexOracle(
      world,
      Object.keys(world.fixture.y),
      selection.index,
      selection.hit,
    ),
};

export const checkPressInvariants = ({
  model,
  previousModel,
  tap,
  previousStates,
  step,
  world,
  states,
  init,
  options,
  where,
  hooks = DEFAULT_PRESS_HOOKS,
}: {
  model: PressModel;
  previousModel: PressModel;
  tap: PressPoint | null;
  /**
   * Snapshots before the step, for the transform check (null when the
   * states changed).
   */
  previousStates: { snapshot: PressSnapshot; isSelected: boolean }[] | null;
  step: PressStep;
  world: PressWorld;
  states: TestPressState[];
  init: PressInit;
  options: PressOptions;
  where: string;
  hooks?: PressRunHooks;
}) => {
  const ctx = hooks.pressContext(world, options);
  checkModelInvariants({ model, states, where });
  expect(model.selected.length, `${where}: selected length`).toBe(
    model.slots.length,
  );

  // I4: matchedIndex in [-1, len - 1]; -1 for a live slot (or the hovered
  // state) only without data; never -1 while selected. A selection
  // waiting for data holds its own index instead (checked below).
  const len = ctx.categoryPositions.length;
  states.forEach((state, i) => {
    const index = state.matchedIndex.value;
    const waiting = model.selected[i];
    if (waiting && !isResolved(waiting) && !isDriven(model, i)) return;
    expect(
      index >= -1 && index <= len - 1,
      `${where}: I4 matchedIndex ${index} of ${len} (state ${i})`,
    ).toBe(true);
    if (isDriven(model, i) && len > 0) {
      expect(index, `${where}: I4 driven state ${i} has a match`).not.toBe(-1);
    }
    // A finger or the hover pointer drives a state that waits for data to
    // -1 (I4 without data), selected or not.
    if (state.isSelected.value && !(isDriven(model, i) && len === 0)) {
      expect(index, `${where}: selected state ${i} has a match`).not.toBe(-1);
    }
  });

  // I5: a live slot's outputs equal apply(lastPointer) from the current
  // context; the hover pointer's likewise for state 0
  states.forEach((state, i) => {
    const pointer =
      model.slots[i] !== null
        ? model.lastPointer[i]
        : i === 0
          ? model.hover ?? null
          : null;
    if (!pointer) return;
    const expected = makePressStates(1, init)[0]!;
    expected.isActive.value = true;
    applyPressAtPointer<PressInit>(expected, pointer, ctx);
    expect(snapshotState(state), `${where}: I5 state ${i}`).toEqual(
      snapshotState(expected),
    );
  });

  states.forEach((state, i) => {
    const selection = model.selected[i];
    // isSelected[i] === (selected[i] !== null), waiting for data or not
    expect(state.isSelected.value, `${where}: isSelected state ${i}`).toBe(
      !!selection,
    );
    // A resolved, undriven selection shows applyIndex
    if (isResolved(selection) && !isDriven(model, i)) {
      const snapshot = snapshotState(state);
      expect(snapshot, `${where}: selection outputs, state ${i}`).toEqual(
        selectionSnapshot(
          selection,
          world,
          snapshot,
          hooks.selectionYIndex(selection, world, options, state),
        ),
      );
    }
    // A selection made at a point this step stores what the point
    // names (a tap, selectOnRelease or selectAt); a layout change keeps
    // it, so yIndex never names another segment or series.
    const previous = previousModel.selected[i];
    if (isResolved(selection) && selection.hit && selection !== previous) {
      const pointer =
        step.event.type === "SELECT_POINT"
          ? null
          : i === 0 && tap
            ? tap
            : previousModel.lastPointer[i];
      const p =
        step.event.type === "SELECT_POINT"
          ? { x: step.event.x, y: step.event.y }
          : pointer &&
            getChartTouchCoordinates({
              touch: pointer,
              transform: world.transform,
            });
      expect(p, `${where}: state ${i} selected at a point`).toBeTruthy();
      expect(selection.hit, `${where}: stored hit, state ${i}`).toEqual(
        hooks.selectionYHit(world, options, selection.index, p!),
      );
    }
    if (
      step.event.type === "LAYOUT_CHANGED" &&
      isResolved(selection) &&
      isResolved(previous)
    ) {
      expect(selection.hit, `${where}: hit kept on layout, state ${i}`).toEqual(
        previous.hit,
      );
    }
    // A selection waiting for data shows its
    // index with init values and positions 0.
    if (selection && !isResolved(selection) && !isDriven(model, i)) {
      const snapshot = snapshotState(state);
      expect(snapshot, `${where}: waiting selection, state ${i}`).toEqual({
        ...initSnapshot(init, RESET_RESTORES_INIT, snapshot),
        matchedIndex: selection.index,
      });
    }
  });

  if (step.event.type === "DATA_CHANGED") {
    // I6': every press state without a live finger, hover or selection
    // equals its init (values too once resets restore init)
    states.forEach((state, i) => {
      if (isDriven(model, i) || model.selected[i]) return;
      const snapshot = snapshotState(state);
      expect(snapshot, `${where}: I6' state ${i}`).toEqual(
        initSnapshot(init, RESET_RESTORES_INIT, snapshot),
      );
    });
    if (previousModel.phase === "idle") {
      expect(model.phase, `${where}: I6 stays idle`).toBe("idle");
    }
    // A resolved selection's key is the category value at its index
    model.selected.forEach((selection, i) => {
      if (!isResolved(selection)) return;
      expect(
        world.fixture.ix[selection.index],
        `${where}: selection key, state ${i}`,
      ).toBe(selection.key);
    });
  }

  // A transform never changes a selection or an undriven selected
  // state's outputs
  if (step.event.type === "TRANSFORM_CHANGED") {
    expect(model.selected, `${where}: transform keeps selected`).toEqual(
      previousModel.selected,
    );
    if (previousStates) {
      states.forEach((state, i) => {
        if (!state.isSelected.value || isDriven(model, i)) return;
        expect(
          { snapshot: snapshotState(state), isSelected: true },
          `${where}: transform keeps state ${i}`,
        ).toEqual(previousStates[i]);
      });
    }
  }

  // A tap toggles state 0's selection, selects another category, or
  // clears on a miss; other states are untouched
  if (tap) {
    const hit = hooks.tapHit(world, options, tap);
    const before = previousModel.selected[0];
    const after = model.selected[0];
    if (hit === -1 || (isResolved(before) && before.index === hit)) {
      expect(after ?? null, `${where}: tap at ${hit} clears`).toBe(null);
    } else {
      expect(after?.index, `${where}: tap selects ${hit}`).toBe(hit);
    }
    expect(model.selected.slice(1), `${where}: tap, other states`).toEqual(
      previousModel.selected.slice(1),
    );
  }

  // With pinch on, at most one finger waits for activation
  if (options.pinch) {
    expect(
      model.pending.length,
      `${where}: pinch, one pending`,
    ).toBeLessThanOrEqual(1);
  }

  hooks.check?.({
    model,
    previousModel,
    tap,
    step,
    world,
    states,
    init,
    options,
    where,
  });
};

const selectionOutputs = (states: TestPressState[]) =>
  states.map((state) => ({
    snapshot: snapshotState(state),
    isSelected: state.isSelected.value,
  }));

/**
 * The same event again, on clones: for DATA_CHANGED (I7) and for SELECT,
 * SELECT point and CLEAR, the second one changes nothing.
 */
const checkIdempotent = ({
  model,
  step,
  world,
  states,
  init,
  options,
  where,
  hooks,
}: {
  model: PressModel;
  step: PressStep;
  world: PressWorld;
  states: TestPressState[];
  init: PressInit;
  options: PressOptions;
  where: string;
  hooks: PressRunHooks;
}) => {
  const label = step.event.type === "DATA_CHANGED" ? "I7" : "reselect";
  const clones = states.map((state) => cloneState(state, init));
  const again = reduceChartPress(
    model,
    step.event,
    hooks.selectionContext(world, options),
  );
  applyPressOutputs<PressInit>(
    again,
    hooks.pressContext(world, options),
    clones,
  );

  expect(again.phase, `${where}: ${label} phase`).toBe(model.phase);
  expect(again.slots, `${where}: ${label} slots`).toEqual(model.slots);
  expect(again.pending, `${where}: ${label} pending`).toEqual(model.pending);
  expect(again.dataVersion, `${where}: ${label} version`).toBe(
    model.dataVersion,
  );
  expect(again.selected, `${where}: ${label} selected`).toEqual(model.selected);
  expect(selectionOutputs(clones), `${where}: ${label} outputs`).toEqual(
    selectionOutputs(states),
  );
};

// ---------------------------------------------------------------------------
// Running
// ---------------------------------------------------------------------------

export type PressRun = {
  model: PressModel;
  world: PressWorld;
  states: TestPressState[];
  previousStates: TestPressState[] | null;
  init: PressInit;
  options: PressOptions;
  tapTrack: TapTrack;
  hooks: PressRunHooks;
};

export const startPressRun = (
  fixture: PressFixtureData,
  n: number,
  init: PressInit,
  options: PressOptions = DEFAULT_PRESS_OPTIONS,
  hooks: PressRunHooks = DEFAULT_PRESS_HOOKS,
): PressRun => ({
  model: createPressModel(n),
  world: { fixture, transform: undefined },
  states: makePressStates(n, init),
  previousStates: null,
  init,
  options,
  tapTrack: { origin: null, spoiled: false },
  hooks,
});

export const stepPressRun = (run: PressRun, step: PressStep, where: string) => {
  if (step.fixture) run.world.fixture = step.fixture;
  if (step.transform) run.world.transform = step.transform;
  if (step.hitMode) run.options = { ...run.options, hitMode: step.hitMode };
  const { hooks } = run;
  if (step.readSeed && step.event.type === "STATES_CHANGED") {
    // The chart reads the seed from the states it keeps, as the dispatcher
    // does; states it adds hold none.
    const read = readPressSelectionSeed(run.states);
    const seed = Array.from(
      { length: step.event.n },
      (_, i) => read[i] ?? null,
    );
    step = { ...step, event: { ...step.event, seed } };
  }

  const before = selectionOutputs(run.states);
  const previousModel = run.model;
  const model = reduceChartPress(
    previousModel,
    step.event,
    hooks.selectionContext(run.world, run.options),
  );
  run.model = model;
  const tap = getRecognisedTap(run.tapTrack, previousModel, step, run.options);
  run.tapTrack = updateTapTrack(run.tapTrack, previousModel, model, step);

  // Outputs of STATES_CHANGED go to the states being replaced; the new
  // states hold the seed the chart reads from their shared values.
  const ctx = hooks.pressContext(run.world, run.options);
  applyPressOutputs<PressInit>(model, ctx, run.states);
  if (step.event.type === "STATES_CHANGED") {
    run.previousStates = run.states;
    run.states = makePressStates(step.event.n, run.init, step.event.seed);
    applyPressSelections<PressInit>(model, ctx, run.states);
  }

  checkPressInvariants({
    model,
    previousModel,
    tap,
    previousStates: step.event.type === "STATES_CHANGED" ? null : before,
    step,
    world: run.world,
    states: run.states,
    init: run.init,
    options: run.options,
    where,
    hooks,
  });

  if (IDEMPOTENT_EVENTS.includes(step.event.type)) {
    checkIdempotent({
      model,
      step,
      world: run.world,
      states: run.states,
      init: run.init,
      options: run.options,
      where,
      hooks,
    });
  }
};

export const checkPressExpect = (
  run: PressRun,
  expected: PressExpect,
  states: TestPressState[],
  where: string,
) => {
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
  if (expected.yIndex !== undefined) {
    expect(
      states.map((state) => state.yIndex.value),
      `${where}: yIndex`,
    ).toEqual(expected.yIndex);
  }
  if (expected.xValue !== undefined) {
    expect(
      states.map((state) => state.x.value.value),
      `${where}: xValue`,
    ).toEqual(
      expected.xValue.map((value) => (value === "init" ? run.init.x : value)),
    );
  }
};

// ---------------------------------------------------------------------------
// Sequence rows (press-sequences.json and selection-sequences.json)
// ---------------------------------------------------------------------------

export const runScriptedPressSequence = (
  file: PressFixtureFile,
  sequence: PressSequence,
  {
    hooks = DEFAULT_PRESS_HOOKS,
    hitModes = false,
  }: { hooks?: PressRunHooks; hitModes?: boolean } = {},
) => {
  const fixture = getFixture(file, sequence.data, sequence.id);
  const run = startPressRun(
    fixture,
    sequence.pressStates ?? 1,
    file.init,
    getPressOptions(sequence),
    hooks,
  );

  (sequence.events ?? []).forEach((raw, index) => {
    const where = `${sequence.id} event ${index} ${JSON.stringify(raw)}`;
    const step = parsePressEvent(file, raw, where, { hitModes });
    stepPressRun(run, step, where);
  });

  checkPressExpect(run, sequence.expect, run.states, sequence.id);
  if (sequence.expectPrevious) {
    expect(
      run.previousStates,
      `${sequence.id}: previous states`,
    ).not.toBeNull();
    checkPressExpect(
      run,
      sequence.expectPrevious,
      run.previousStates!,
      `${sequence.id} previous`,
    );
  }
};

/**
 * A seeded random row, once per combination of its option arrays. Selection
 * rows (any of tap, hover, pinch, selectOnRelease) mix in selection events.
 * Returns how many steps ended in each phase, over every run.
 */
export const runRandomPressSequence = (
  file: PressFixtureFile,
  sequence: PressSequence,
) => {
  const random = sequence.random!;
  const fixtures = random.fixtures.map((name) =>
    getFixture(file, name, sequence.id),
  );
  const isSelectionRow =
    random.tap !== undefined ||
    random.hover !== undefined ||
    random.pinch !== undefined ||
    random.selectOnRelease !== undefined;
  const maxIndex =
    Math.max(...fixtures.map((fixture) => fixture.ox.length)) - 1;

  const phases = { idle: 0, pending: 0, scrubbing: 0 };
  for (const pinch of eachValue(random.pinch)) {
    for (const selectOnRelease of eachValue(random.selectOnRelease)) {
      const options: PressOptions = {
        ...DEFAULT_PRESS_OPTIONS,
        tap: random.tap ?? false,
        hover: random.hover ?? false,
        pinch,
        selectOnRelease,
      };
      const steps = generatePressSteps({
        random: createRandom(random.seed),
        steps: random.steps,
        maxFingers: random.maxFingers,
        pressStates: random.pressStates,
        fixtures,
        relayout,
        selection: isSelectionRow
          ? { tap: options.tap, hover: options.hover, maxIndex }
          : undefined,
      });
      const run = startPressRun(
        fixtures[0]!,
        random.pressStates,
        file.init,
        options,
      );
      const label = `${sequence.id} pinch ${pinch} selectOnRelease ${selectOnRelease}`;
      steps.forEach((step, index) => {
        stepPressRun(
          run,
          step,
          `${label} step ${index} ${JSON.stringify(step.event)}`,
        );
        phases[run.model.phase] += 1;
      });
    }
  }

  return phases;
};
