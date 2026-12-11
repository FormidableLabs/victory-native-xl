import { describe, expect, it } from "vitest";
import rawFixture from "../../../test/fixtures/polar-press-sequences.json";
import {
  createRandom,
  generatePressSteps,
} from "../../../test/press/pressCore";
import {
  buildPolarLayers,
  checkPolarExpect,
  parsePolarEvent,
  parsePolarFixture,
  type PolarSequence,
  relayoutPolar,
  startPolarRun,
  stepPolarRun,
} from "../../../test/press/polarPressHarness";

const file = parsePolarFixture(rawFixture);
const sequenceIds = file.sequences.map((sequence) => sequence.id);

const runScripted = (sequence: PolarSequence) => {
  const run = startPolarRun(
    file.fixtures[sequence.data!]!,
    sequence.pressStates ?? 1,
    { tap: sequence.tap ?? false, hover: sequence.hover ?? false },
  );

  (sequence.events ?? []).forEach((raw, index) => {
    const where = `${sequence.id} event ${index} ${JSON.stringify(raw)}`;
    stepPolarRun(run, parsePolarEvent(file, raw, where), where);
  });

  checkPolarExpect(run, sequence.expect ?? {}, sequence.id);
};

const runRandom = (sequence: PolarSequence) => {
  const options = sequence.random!;
  const fixtures = options.fixtures.map((name) => file.fixtures[name]!);
  const steps = generatePressSteps({
    random: createRandom(options.seed),
    steps: options.steps,
    maxFingers: options.maxFingers,
    pressStates: options.pressStates,
    fixtures,
    relayout: relayoutPolar,
  });
  const run = startPolarRun(fixtures[0]!, options.pressStates);

  const phases = { idle: 0, pending: 0, scrubbing: 0 };
  let matched = 0;
  steps.forEach((step, index) => {
    stepPolarRun(
      run,
      step,
      `${sequence.id} step ${index} ${JSON.stringify(step.event)}`,
    );
    phases[run.model.phase] += 1;
    if (run.states.some((state) => state.matchedIndex.value >= 0)) matched++;
  });

  return { phases, matched };
};

describe("polar-press-sequences.json", () => {
  it("parses, with unique sequence ids", () => {
    expect(new Set(sequenceIds).size).toBe(sequenceIds.length);
  });

  it("rejects unknown events, fixture keys and layer keys", () => {
    expect(() => parsePolarEvent(file, ["WIGGLE"], "test")).toThrow(
      /unknown event "WIGGLE"/,
    );
    expect(() =>
      parsePolarEvent(file, ["SELECT", "point", 1, 2], "test"),
    ).toThrow(/unknown event "SELECT point"/);
    expect(() =>
      parsePolarEvent(file, ["DATA_CHANGED", "nope", 2], "test"),
    ).toThrow(/unknown fixture "nope"/);
    expect(() =>
      parsePolarFixture({
        ...file,
        sequences: [{ ...file.sequences[0], extra: 1 }],
      }),
    ).toThrow(/unknown key "extra"/);
    expect(() =>
      parsePolarFixture({
        ...file,
        sequences: [
          {
            ...file.sequences[0],
            expect: { ...file.sequences[0]!.expect, xValue: [1] },
          },
        ],
      }),
    ).toThrow(/unknown key "xValue"/);
    expect(() =>
      parsePolarFixture({
        ...file,
        fixtures: {
          ...file.fixtures,
          bad: {
            layers: [{ ...file.fixtures.gauge!.layers[0], cornerRadius: 4 }],
          },
        },
      }),
    ).toThrow(/unknown key "cornerRadius"/);
    expect(() =>
      parsePolarFixture({
        ...file,
        fixtures: { ...file.fixtures, bad: { rings: [] } },
      }),
    ).toThrow(/unknown key "rings"/);
  });

  it("builds padded layers with the pad in every positive slot", () => {
    const [layer] = buildPolarLayers(file.fixtures.padded!);
    expect(layer!.slices.map((slice) => slice.padAngle)).toEqual([
      10, 10, 10, 10,
    ]);
  });

  for (const sequence of file.sequences) {
    const title = `${sequence.id}: ${sequence.name}`;

    // Every event must be known.
    sequence.events?.forEach((raw, index) =>
      parsePolarEvent(file, raw, `${sequence.id} event ${index}`),
    );

    if (sequence.random) {
      it(title, () => {
        const { phases, matched } = runRandom(sequence);
        // The stream reaches every phase and matches slices, so it tests
        // more than idle.
        expect(phases.pending).toBeGreaterThan(0);
        expect(phases.scrubbing).toBeGreaterThan(0);
        expect(matched).toBeGreaterThan(0);
        expect(phases.idle + phases.pending + phases.scrubbing).toBe(
          sequence.random!.steps,
        );
      });
      continue;
    }

    it(title, () => runScripted(sequence));
  }
});
