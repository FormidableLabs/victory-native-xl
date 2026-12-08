import { describe, expect, it } from "vitest";
import fc from "fast-check";
import rawFixture from "../../../../test/fixtures/press-sequences.json";
import rawSelectionFixture from "../../../../test/fixtures/selection-sequences.json";
import rawHitModeFixture from "../../../../test/fixtures/hit-mode-sequences.json";
import { HIT_MODE_HOOKS } from "../../../../test/press/hitModeHarness";
import {
  HIT_MODES,
  TAP_TARGETS,
  type HitMode,
  type HitShape,
  makeTransform,
  parsePressFixture,
  type PressFixtureData,
  type PressOptions,
  type PressRunHooks,
  type PressStep,
  relayout,
  snapshotState,
  startPressRun,
  stepPressRun,
} from "../../../../test/press/pressHarness";
import type { PressEvent } from "../../../shared/press/reduceChartPress";

const file = parsePressFixture(rawFixture);
const fixtures: PressFixtureData[] = [
  file.fixtures["five-points"]!,
  file.fixtures["three-points"]!,
  file.fixtures.empty!,
];

const selectionFile = parsePressFixture(rawSelectionFixture);
/** Reordered, shifted, missing and duplicate keys, for the selection remap. */
const selectionFixtures: PressFixtureData[] = [
  "five-points",
  "five-points-shifted",
  "five-points-reversed",
  "four-points-no-2",
  "dup-keys",
  "dup-keys-b",
  "three-points",
  "empty",
].map((name) => selectionFile.fixtures[name]!);

/** Fixed so a failure reproduces. */
const MODEL_TEST_SEED = 20261022;

const hitModeFile = parsePressFixture(rawHitModeFixture, {
  hitModes: true,
});
/** Every hit-mode fixture, plus one without data. */
const hitModeFixtures: PressFixtureData[] = [
  ...Object.values(hitModeFile.fixtures),
  {
    ...hitModeFile.fixtures["scatter-ab"]!,
    ox: [],
    ix: [],
    y: { a: { o: [], i: [] }, b: { o: [], i: [] } },
    shapes: [],
  },
];
/** Fixed so a failure reproduces. */
const HIT_MODE_MODEL_SEED = 20261117;

/**
 * The reference: which touch holds which slot, kept as a map rather than the
 * reducer's arrays. It knows nothing about hit testing or outputs.
 */
class ReferencePress {
  phase: "idle" | "pending" | "scrubbing" = "idle";
  pending: number[] = [];
  slotOf = new Map<number, number>();

  constructor(public n: number) {}

  private freeSlot() {
    const taken = new Set(this.slotOf.values());
    for (let slot = 0; slot < this.n; slot++) {
      if (!taken.has(slot)) return slot;
    }
    return -1;
  }

  private release() {
    this.slotOf.clear();
    this.pending = [];
    this.phase = "idle";
  }

  step(event: PressEvent) {
    switch (event.type) {
      case "DOWN": {
        if (this.pending.includes(event.id) || this.slotOf.has(event.id)) {
          return;
        }
        if (this.phase === "scrubbing") {
          const slot = this.freeSlot();
          if (slot !== -1) this.slotOf.set(event.id, slot);
        } else if (this.pending.length + this.slotOf.size < this.n) {
          this.pending.push(event.id);
          this.phase = "pending";
        }
        return;
      }
      case "UP": {
        if (this.phase === "pending") {
          this.pending = this.pending.filter((id) => id !== event.id);
          if (!this.pending.length) this.phase = "idle";
        } else if (this.phase === "scrubbing") {
          this.slotOf.delete(event.id);
          if (!this.slotOf.size) this.phase = "idle";
        }
        return;
      }
      case "ACTIVATE": {
        if (this.phase !== "pending") return;
        for (const id of this.pending) this.slotOf.set(id, this.freeSlot());
        this.pending = [];
        this.phase = this.slotOf.size ? "scrubbing" : "idle";
        return;
      }
      case "END":
      case "FINALIZE":
      case "UNMOUNT":
        this.release();
        return;
      case "STATES_CHANGED":
        this.release();
        this.n = event.n;
        return;
      default:
        return;
    }
  }

  slots() {
    const slots: (number | null)[] = Array.from({ length: this.n }, () => null);
    for (const [id, slot] of this.slotOf) slots[slot] = id;
    return slots;
  }
}

const coordinate = fc.integer({ min: -50, max: 450 });
const finger = fc.integer({ min: 1, max: 3 });

type Command =
  | { kind: "down" | "move"; finger: number; x: number; y: number }
  | { kind: "up"; finger: number }
  | { kind: "activate" | "end" | "unmount" }
  | { kind: "finalize"; cancelled: boolean }
  | { kind: "data"; fixture: number; bump: boolean }
  | { kind: "layout"; factor: number }
  | { kind: "transform"; k: number; ky?: number; tx: number; ty: number }
  | { kind: "states"; n: number; seed?: (number | null)[] }
  | { kind: "select"; state: number; index: number }
  | { kind: "selectPoint"; state: number; x: number; y: number }
  | { kind: "clear"; state: number }
  | { kind: "hitMode"; mode: HitMode }
  | { kind: "shapes"; shapes: HitShape[] }
  | { kind: "shuffle"; key: number };

const command: fc.Arbitrary<Command> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("down" as const),
      finger,
      x: coordinate,
      y: coordinate,
    }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("move" as const),
      finger,
      x: coordinate,
      y: coordinate,
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({ kind: fc.constant("up" as const), finger }),
  },
  {
    weight: 3,
    arbitrary: fc.record({ kind: fc.constant("activate" as const) }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("end" as const) }) },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("finalize" as const),
      cancelled: fc.boolean(),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("data" as const),
      fixture: fc.integer({ min: 0, max: 2 }),
      bump: fc.boolean(),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("layout" as const),
      factor: fc.double({ min: 0.5, max: 2, noNaN: true }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("transform" as const),
      k: fc.double({ min: 0.5, max: 3, noNaN: true }),
      tx: coordinate,
      ty: coordinate,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({ kind: fc.constant("unmount" as const) }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("states" as const),
      n: fc.integer({ min: 1, max: 3 }),
    }),
  },
);

/** The press commands plus selections. */
const selectionCommand = (fixtureCount: number): fc.Arbitrary<Command> =>
  fc.oneof(
    { weight: 6, arbitrary: command },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constant("data" as const),
        fixture: fc.integer({ min: 0, max: fixtureCount - 1 }),
        bump: fc.boolean(),
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constant("select" as const),
        state: fc.integer({ min: 0, max: 3 }),
        index: fc.integer({ min: -1, max: 6 }),
      }),
    },
    {
      weight: 1,
      arbitrary: fc.record({
        kind: fc.constant("selectPoint" as const),
        state: fc.integer({ min: 0, max: 3 }),
        x: coordinate,
        y: coordinate,
      }),
    },
    {
      weight: 1,
      arbitrary: fc.record({
        kind: fc.constant("clear" as const),
        state: fc.integer({ min: 0, max: 3 }),
      }),
    },
    {
      weight: 1,
      arbitrary: fc.integer({ min: 1, max: 3 }).chain((n) =>
        fc.record({
          kind: fc.constant("states" as const),
          n: fc.constant(n),
          seed: fc.array(fc.option(fc.integer({ min: -1, max: 6 })), {
            minLength: n,
            maxLength: n,
          }),
        }),
      ),
    },
  );

const shapeSize = fc.integer({ min: -40, max: 40 });
const hitShape: fc.Arbitrary<HitShape> = fc.oneof(
  fc
    .record({
      anchor: fc.integer({ min: -20, max: 420 }),
      x: coordinate,
      y: coordinate,
      w: shapeSize,
      h: shapeSize,
    })
    .map((shape) => ({ kind: "rect" as const, ...shape })),
  fc
    .record({
      anchor: fc.integer({ min: -20, max: 420 }),
      cx: coordinate,
      cy: coordinate,
      r: fc.integer({ min: 0, max: 30 }),
    })
    .map((shape) => ({ kind: "circle" as const, ...shape })),
);

/**
 * The selection commands plus hit-mode changes, random and reordered
 * shapes, and non-uniform transforms.
 */
const hitModeCommand = (fixtureCount: number): fc.Arbitrary<Command> =>
  fc.oneof(
    // Presses weigh more than in the selection commands, so live slots meet every hit mode.
    { weight: 8, arbitrary: command },
    { weight: 4, arbitrary: selectionCommand(fixtureCount) },
    {
      weight: 1,
      arbitrary: fc.record({
        kind: fc.constant("hitMode" as const),
        mode: fc.constantFrom(...HIT_MODES),
      }),
    },
    {
      weight: 1,
      arbitrary: fc.record({
        kind: fc.constant("shapes" as const),
        shapes: fc.array(hitShape, { maxLength: 8 }),
      }),
    },
    {
      weight: 1,
      arbitrary: fc.record({
        kind: fc.constant("shuffle" as const),
        key: fc.integer({ min: 1, max: 1000 }),
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constant("transform" as const),
        k: fc.double({ min: 0.5, max: 3, noNaN: true }),
        ky: fc.double({ min: 0.5, max: 3, noNaN: true }),
        tx: coordinate,
        ty: coordinate,
      }),
    },
  );

const hitModeOptions: fc.Arbitrary<PressOptions> = fc.record({
  tap: fc.oneof(
    { weight: 3, arbitrary: fc.constant(true) },
    { weight: 1, arbitrary: fc.constant(false) },
  ),
  maxDistance: fc.option(
    fc.constantFrom(0, 3, 12.5, 40, Infinity, -1, Number.NaN),
    { nil: undefined },
  ),
  selectOnRelease: fc.boolean(),
  hover: fc.boolean(),
  // ReferencePress has no pinch rule (a second finger fails a pending
  // press), so the model runs without it, as the selection test does.
  pinch: fc.constant(false),
  hitMode: fc.constantFrom(...HIT_MODES),
  tapTarget: fc.option(fc.constantFrom(...TAP_TARGETS), { nil: undefined }),
  geometry: fc.constantFrom("scale" as const, "fixed" as const),
});

/** A permutation of `list` that depends only on `key`. */
const shuffled = <T>(list: readonly T[], key: number) =>
  list
    .map((item, i) => ({ item, rank: ((i + 1) * key * 7919) % 104729 }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);

/**
 * Drive the harness with commands, checking each step against the
 * slot reference. The harness checks the press invariants (I1-I8, listed in
 * reduceChartPress.ts) and the selection invariants itself; with the
 * hit-mode hooks, also the hit-mode invariants.
 */
const runModel = (
  pool: PressFixtureData[],
  init: typeof file.init,
  n: number,
  maxFingers: number,
  commands: Command[],
  options?: PressOptions,
  hooks?: PressRunHooks,
) => {
  const run = startPressRun(pool[0]!, n, init, options, hooks);
  const reference = new ReferencePress(n);
  let fixture = pool[0]!;
  let version = 0;

  commands.forEach((cmd, index) => {
    let step: PressStep;
    const id = Math.min("finger" in cmd ? cmd.finger : 1, maxFingers);

    switch (cmd.kind) {
      case "down":
      case "move":
        step = {
          event: {
            type: cmd.kind === "down" ? "DOWN" : "MOVE",
            id,
            x: cmd.x,
            y: cmd.y,
          },
        };
        break;
      case "up":
        step = { event: { type: "UP", id } };
        break;
      case "activate":
        step = { event: { type: "ACTIVATE" } };
        break;
      case "end":
        step = { event: { type: "END" } };
        break;
      case "finalize":
        step = {
          event: { type: "FINALIZE", cancelled: cmd.cancelled },
        };
        break;
      case "data":
        if (cmd.bump) {
          version += 1;
          fixture = pool[cmd.fixture % pool.length]!;
        }
        step = { event: { type: "DATA_CHANGED", version }, fixture };
        break;
      case "layout":
        fixture = relayout(fixture, cmd.factor);
        step = { event: { type: "LAYOUT_CHANGED" }, fixture };
        break;
      case "transform":
        step = {
          event: { type: "TRANSFORM_CHANGED" },
          transform: makeTransform(cmd.k, cmd.ky ?? cmd.k, cmd.tx, cmd.ty),
        };
        break;
      case "hitMode":
        step = { event: { type: "LAYOUT_CHANGED" }, hitMode: cmd.mode };
        break;
      case "shapes":
        fixture = { ...fixture, shapes: cmd.shapes };
        step = { event: { type: "LAYOUT_CHANGED" }, fixture };
        break;
      case "shuffle":
        fixture = {
          ...fixture,
          shapes: shuffled(fixture.shapes ?? [], cmd.key),
        };
        step = { event: { type: "LAYOUT_CHANGED" }, fixture };
        break;
      case "unmount":
        step = { event: { type: "UNMOUNT" } };
        break;
      case "states":
        step = {
          event: cmd.seed
            ? { type: "STATES_CHANGED", n: cmd.n, seed: cmd.seed }
            : { type: "STATES_CHANGED", n: cmd.n },
        };
        break;
      case "select":
        step = {
          event: { type: "SELECT", state: cmd.state, index: cmd.index },
        };
        break;
      case "selectPoint":
        step = {
          event: { type: "SELECT_POINT", state: cmd.state, x: cmd.x, y: cmd.y },
        };
        break;
      case "clear":
        step = { event: { type: "CLEAR", state: cmd.state } };
        break;
    }

    const where = `step ${index} ${JSON.stringify(step.event)}`;
    const liveBefore = run.model.slots.slice();
    const before = run.states.map(snapshotState);

    stepPressRun(run, step, where);
    reference.step(step.event);

    expect(run.model.phase, `${where}: phase`).toBe(reference.phase);
    expect(
      run.model.pending.map((entry) => entry.id),
      `${where}: pending`,
    ).toEqual(reference.pending);
    expect(run.model.slots, `${where}: slots`).toEqual(reference.slots());

    // A press that ends keeps its values and only isActive drops, unless
    // the state is selected: then it shows its selection (checked by the
    // harness).
    if (
      step.event.type !== "STATES_CHANGED" &&
      step.event.type !== "DATA_CHANGED"
    ) {
      liveBefore.forEach((slot, i) => {
        if (slot === null || run.model.slots[i] !== null) return;
        if (run.model.selected[i]) return;
        expect(
          { ...snapshotState(run.states[i]!), isActive: true },
          `${where}: retained ${i}`,
        ).toEqual(before[i]);
      });
    }
  });
};

describe("reduceChartPress model test", () => {
  it("agrees with a touch-id-to-slot reference and keeps the press invariants after every step", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 1, max: 3 }),
        fc.array(command, { minLength: 1, maxLength: 80 }),
        (n, maxFingers, commands) =>
          runModel(fixtures, file.init, n, maxFingers, commands),
      ),
      { seed: MODEL_TEST_SEED, numRuns: 300 },
    );
  });

  it("keeps the selection invariants with selections, reordered and duplicate keys", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 1, max: 3 }),
        fc.array(selectionCommand(selectionFixtures.length), {
          minLength: 1,
          maxLength: 80,
        }),
        (n, maxFingers, commands) =>
          runModel(
            selectionFixtures,
            selectionFile.init,
            n,
            maxFingers,
            commands,
          ),
      ),
      { seed: MODEL_TEST_SEED, numRuns: 300 },
    );
  });

  it("keeps the hit-mode and selection invariants across hit modes, shapes, geometry, non-uniform transforms and maxDistance", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 1, max: 3 }),
        hitModeOptions,
        // "max": fast-check's default size keeps arrays near 10 commands.
        fc.array(hitModeCommand(hitModeFixtures.length), {
          minLength: 1,
          maxLength: 80,
          size: "max",
        }),
        (n, maxFingers, options, commands) =>
          runModel(
            hitModeFixtures,
            hitModeFile.init,
            n,
            maxFingers,
            commands,
            options,
            HIT_MODE_HOOKS,
          ),
      ),
      { seed: HIT_MODE_MODEL_SEED, numRuns: 300 },
    );
    // 300 seeded runs take about 1 s alone and over 5 s on a busy machine.
  }, 30_000);
});
