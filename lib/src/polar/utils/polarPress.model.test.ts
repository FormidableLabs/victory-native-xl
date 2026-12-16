import fc from "fast-check";
import { describe, expect, it } from "vitest";
import rawFixture from "../../../test/fixtures/polar-press-sequences.json";
import { makeTransform, type PressStep } from "../../../test/press/pressCore";
import {
  parsePolarFixture,
  type PolarFixtureData,
  relayoutPolar,
  snapshotPolarState,
  startPolarRun,
  stepPolarRun,
} from "../../../test/press/polarPressHarness";

const file = parsePolarFixture(rawFixture);
const fixtures: PolarFixtureData[] = [
  "four-slices",
  "four-slices-reordered",
  "gauge",
  "donut-zero",
  "two-rings",
  "counterclockwise",
  "all-zero",
  "empty",
  "no-layer",
].map((name) => file.fixtures[name]!);

/** Fixed so a failure reproduces. */
const POLAR_MODEL_TEST_SEED = 20261027;

const finger = fc.integer({ min: 1, max: 3 });
const coordinate = fc.integer({ min: -50, max: 450 });

const command = fc.oneof(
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
    weight: 5,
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
      fixture: fc.integer({ min: 0, max: fixtures.length - 1 }),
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
      kx: fc.double({ min: 0.5, max: 3, noNaN: true }),
      ky: fc.double({ min: 0.5, max: 3, noNaN: true }),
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

describe("polar press model test", () => {
  it("keeps the press invariants after every step, and keeps released values", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 0, max: fixtures.length - 1 }),
        fc.array(command, { minLength: 1, maxLength: 80 }),
        (n, first, commands) => {
          let fixture = fixtures[first]!;
          const run = startPolarRun(fixture, n);
          let version = 0;

          commands.forEach((cmd, index) => {
            let step: PressStep<PolarFixtureData>;
            switch (cmd.kind) {
              case "down":
              case "move":
                step = {
                  event: {
                    type: cmd.kind === "down" ? "DOWN" : "MOVE",
                    id: cmd.finger,
                    x: cmd.x,
                    y: cmd.y,
                  },
                };
                break;
              case "up":
                step = { event: { type: "UP", id: cmd.finger } };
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
                  fixture = fixtures[cmd.fixture]!;
                }
                step = { event: { type: "DATA_CHANGED", version }, fixture };
                break;
              case "layout":
                fixture = relayoutPolar(fixture, cmd.factor);
                step = { event: { type: "LAYOUT_CHANGED" }, fixture };
                break;
              case "transform":
                step = {
                  event: { type: "TRANSFORM_CHANGED" },
                  transform: makeTransform(cmd.kx, cmd.ky, cmd.tx, cmd.ty),
                };
                break;
              case "unmount":
                step = { event: { type: "UNMOUNT" } };
                break;
              case "states":
                step = { event: { type: "STATES_CHANGED", n: cmd.n } };
                break;
            }

            const where = `step ${index} ${JSON.stringify(step.event)}`;
            const liveBefore = run.model.slots.slice();
            const before = run.states.map(snapshotPolarState);

            // The press invariants are checked inside stepPolarRun.
            stepPolarRun(run, step, where);

            if (
              step.event.type === "STATES_CHANGED" ||
              step.event.type === "DATA_CHANGED"
            ) {
              return;
            }
            liveBefore.forEach((slot, i) => {
              if (run.model.slots[i] !== null) return;
              // A press that ends keeps its values; only isActive drops. A
              // state without a finger is left alone.
              expect(
                snapshotPolarState(run.states[i]!),
                `${where}: ${slot === null ? "idle" : "released"} ${i}`,
              ).toEqual({ ...before[i]!, isActive: false });
            });
          });
        },
      ),
      { seed: POLAR_MODEL_TEST_SEED, numRuns: 300 },
    );
  });
});
