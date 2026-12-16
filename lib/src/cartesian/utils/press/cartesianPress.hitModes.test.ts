import { describe, expect, it } from "vitest";
import rawFixture from "../../../../test/fixtures/hit-mode-sequences.json";
import rawSelectionFixture from "../../../../test/fixtures/selection-sequences.json";
import { HIT_MODE_HOOKS } from "../../../../test/press/hitModeHarness";
import {
  parsePressEvent,
  parsePressFixture,
  runScriptedPressSequence,
} from "../../../../test/press/pressHarness";

// Hit-mode rows. The reducer runs with the library's own contexts; the
// checks use reference functions written from the hit-mode rules.

const file = parsePressFixture(rawFixture, { hitModes: true });
const sequenceIds = file.sequences.map((sequence) => sequence.id);
const firstSequence = rawFixture.sequences[0]!;
const scatter = rawFixture.fixtures["scatter-ab"];

describe("hit-mode-sequences.json", () => {
  it("parses, with unique sequence ids H01-H51", () => {
    expect(new Set(sequenceIds).size).toBe(sequenceIds.length);
    expect(sequenceIds).toEqual(
      Array.from(
        { length: 51 },
        (_, i) => `H${String(i + 1).padStart(2, "0")}`,
      ),
    );
  });

  it("rejects unknown sequence keys, values, shape kinds and events", () => {
    const withSequence = (sequence: object) =>
      parsePressFixture(
        { ...rawFixture, sequences: [{ ...firstSequence, ...sequence }] },
        { hitModes: true },
      );
    const withShape = (shape: object) =>
      parsePressFixture(
        {
          ...rawFixture,
          fixtures: {
            ...rawFixture.fixtures,
            x: { ...scatter, shapes: [shape] },
          },
        },
        { hitModes: true },
      );

    expect(() => withSequence({ hitRadius: 4 })).toThrow(
      /unknown key "hitRadius"/,
    );
    expect(() => withSequence({ hitMode: "point" })).toThrow(
      /unknown hitMode "point"/,
    );
    expect(() => withSequence({ tapTarget: "any" })).toThrow(
      /unknown tapTarget "any"/,
    );
    expect(() => withSequence({ geometry: "screen" })).toThrow(
      /unknown geometry "screen"/,
    );
    expect(() => withShape({ kind: "path", anchor: 0 })).toThrow(
      /unknown shape kind "path"/,
    );
    expect(() =>
      withShape({ kind: "circle", anchor: 0, cx: 0, cy: 0, r: 1, w: 2 }),
    ).toThrow(/unknown key "w"/);
    expect(() =>
      withShape({ kind: "rect", anchor: 0, x: 0, y: 0, w: 1, h: "2" }),
    ).toThrow(/expected a number/);
    expect(() =>
      parsePressFixture({
        ...rawFixture,
        sequences: [firstSequence],
      }),
    ).toThrow(/unknown key "shapes"/);
    expect(() =>
      parsePressEvent(file, ["HIT_MODE_CHANGED", "nearest"], "test"),
    ).toThrow(/unknown event "HIT_MODE_CHANGED"/);
    expect(() =>
      parsePressEvent(file, ["HIT_MODE_CHANGED", "inside"], "test", {
        hitModes: true,
      }),
    ).toThrow(/unknown hitMode "inside"/);
    expect(() =>
      parsePressEvent(file, ["HIT_MODE_CHANGED"], "test", { hitModes: true }),
    ).toThrow(/takes 1 arguments/);
    expect(() =>
      parsePressEvent(file, ["PRESS_AND_HOLD"], "test", { hitModes: true }),
    ).toThrow(/unknown event "PRESS_AND_HOLD"/);
  });

  it("leaves the other press files closed to hit-mode keys", () => {
    expect(() =>
      parsePressFixture({
        ...rawSelectionFixture,
        sequences: [{ ...rawSelectionFixture.sequences[0], geometry: "fixed" }],
      }),
    ).toThrow(/unknown key "geometry"/);
  });

  for (const sequence of file.sequences) {
    const title = `${sequence.id}: ${sequence.name}`;

    sequence.events?.forEach((raw, index) =>
      parsePressEvent(file, raw, `${sequence.id} event ${index}`, {
        hitModes: true,
      }),
    );

    it(title, () =>
      runScriptedPressSequence(file, sequence, {
        hooks: HIT_MODE_HOOKS,
        hitModes: true,
      }),
    );
  }
});
