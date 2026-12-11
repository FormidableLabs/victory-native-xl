import { describe, expect, it } from "vitest";
import rawFixture from "../../../../test/fixtures/selection-sequences.json";
import {
  parsePressEvent,
  parsePressFixture,
  runRandomPressSequence,
  runScriptedPressSequence,
} from "../../../../test/press/pressHarness";
import {
  createPressModel,
  pressYieldsToPinch,
} from "../../../shared/press/reduceChartPress";

// Selection, tap, hover and press-vs-pinch rows.

const file = parsePressFixture(rawFixture);
const sequenceIds = file.sequences.map((sequence) => sequence.id);

describe("selection-sequences.json", () => {
  it("parses, with unique sequence ids", () => {
    expect(new Set(sequenceIds).size).toBe(sequenceIds.length);
  });

  it("rejects unknown events, sequence keys and expect keys", () => {
    expect(() => parsePressEvent(file, ["SELECT", 1, 0, 9], "test")).toThrow(
      /too many arguments/,
    );
    expect(() => parsePressEvent(file, ["PRESS_AND_HOLD"], "test")).toThrow(
      /unknown event "PRESS_AND_HOLD"/,
    );
    expect(() =>
      parsePressEvent(file, ["STATES_CHANGED", 2, [1]], "test"),
    ).toThrow(/seed must be 2 indices/);
    expect(() =>
      parsePressFixture({
        ...file,
        sequences: [{ ...file.sequences[0], hitMode: "nearest" }],
      }),
    ).toThrow(/unknown key "hitMode"/);
    expect(() =>
      parsePressFixture({
        ...file,
        sequences: [
          {
            ...file.sequences[0],
            expect: { ...file.sequences[0]!.expect, selectedKey: 1 },
          },
        ],
      }),
    ).toThrow(/unknown key "selectedKey"/);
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
        expect(phases.pending).toBeGreaterThan(0);
        expect(phases.scrubbing).toBeGreaterThan(0);
      });
      continue;
    }

    it(title, () => runScriptedPressSequence(file, sequence));
  }
});

describe("pressYieldsToPinch", () => {
  const idle = createPressModel(2);
  const pending = {
    ...idle,
    phase: "pending" as const,
    pending: [{ id: 1, p: { x: 100, y: 50 } }],
  };
  const twoPending = {
    ...pending,
    pending: pending.pending.concat([{ id: 2, p: { x: 300, y: 50 } }]),
  };

  it("is true only when a DOWN empties the pending fingers", () => {
    expect(pressYieldsToPinch(pending, idle)).toBe(true);
    expect(pressYieldsToPinch(idle, pending)).toBe(false);
    expect(pressYieldsToPinch(pending, twoPending)).toBe(false);
    expect(pressYieldsToPinch(idle, idle)).toBe(false);
  });

  it("is a worklet, so the press gesture can call it on the UI thread", () => {
    expect(String(pressYieldsToPinch)).toMatch(/^[^{]*\{\s*"worklet";/);
  });
});
