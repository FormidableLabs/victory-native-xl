import { describe, expect, it } from "vitest";
import rawFixture from "../../../../test/fixtures/press-sequences.json";
import {
  parsePressEvent,
  parsePressFixture,
  runRandomPressSequence,
  runScriptedPressSequence,
} from "../../../../test/press/pressHarness";

const file = parsePressFixture(rawFixture);
const sequenceIds = file.sequences.map((sequence) => sequence.id);

describe("press-sequences.json", () => {
  it("parses, with unique sequence ids", () => {
    expect(new Set(sequenceIds).size).toBe(sequenceIds.length);
  });

  it("rejects unknown events and fixture keys", () => {
    expect(() => parsePressEvent(file, ["WIGGLE"], "test")).toThrow(
      /unknown event "WIGGLE"/,
    );
    expect(() =>
      parsePressEvent(file, ["DATA_CHANGED", "nope", 2], "test"),
    ).toThrow(/unknown fixture "nope"/);
    expect(() =>
      parsePressFixture({
        ...file,
        sequences: [{ ...file.sequences[0], extra: 1 }],
      }),
    ).toThrow(/unknown key "extra"/);
    expect(() =>
      parsePressFixture({
        ...file,
        sequences: [
          {
            ...file.sequences[0],
            expect: { ...file.sequences[0]!.expect, selection: 1 },
          },
        ],
      }),
    ).toThrow(/unknown key "selection"/);
  });

  for (const sequence of file.sequences) {
    const title = `${sequence.id}: ${sequence.name}`;

    // Every event must be known.
    sequence.events?.forEach((raw, index) =>
      parsePressEvent(file, raw, `${sequence.id} event ${index}`),
    );

    if (sequence.random) {
      it(title, () => {
        const phases = runRandomPressSequence(file, sequence);
        // The stream reaches every phase, so it tests more than idle.
        expect(phases.pending).toBeGreaterThan(0);
        expect(phases.scrubbing).toBeGreaterThan(0);
        expect(phases.idle + phases.pending + phases.scrubbing).toBe(
          sequence.random!.steps,
        );
      });
      continue;
    }

    it(title, () => runScriptedPressSequence(file, sequence));
  }
});
