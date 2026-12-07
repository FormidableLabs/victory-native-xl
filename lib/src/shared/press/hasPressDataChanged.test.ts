import { describe, expect, it } from "vitest";
import {
  hasPressDataChanged,
  type PressDataContent,
} from "./hasPressDataChanged";

const content = (
  overrides: Partial<PressDataContent> = {},
): PressDataContent => ({
  xKey: "day",
  yKeys: ["a", "b"],
  ix: [1, 2, 3],
  y: { a: { i: [10, 20, 30] }, b: { i: [1, null, 3] } },
  ...overrides,
});

describe("hasPressDataChanged", () => {
  it("is false for new arrays with the same content", () => {
    expect(hasPressDataChanged(content(), content())).toBe(false);
  });

  it("is false when only the y key order changes", () => {
    expect(hasPressDataChanged(content(), content({ yKeys: ["b", "a"] }))).toBe(
      false,
    );
  });

  it("treats NaN as equal to NaN", () => {
    const withNaN = content({
      y: { a: { i: [NaN, 20, 30] }, b: { i: [1, null, 3] } },
    });
    expect(hasPressDataChanged(withNaN, content({ ...withNaN }))).toBe(false);
  });

  it("treats null and undefined y values as the same missing value", () => {
    const withUndefined = content({
      y: { a: { i: [10, 20, 30] }, b: { i: [1, undefined, 3] } },
    });
    expect(hasPressDataChanged(content(), withUndefined)).toBe(false);
  });

  it("is false for the same arrays", () => {
    const same = content();
    expect(hasPressDataChanged(same, { ...same })).toBe(false);
  });

  it.each<[string, Partial<PressDataContent>]>([
    ["the x key", { xKey: "month" }],
    ["the y keys", { yKeys: ["a"] }],
    ["an x value", { ix: [1, 2, 4] }],
    ["the length", { ix: [1, 2] }],
    ["a y value", { y: { a: { i: [10, 20, 31] }, b: { i: [1, null, 3] } } }],
    [
      "a missing value becoming present",
      { y: { a: { i: [10, 20, 30] }, b: { i: [1, 2, 3] } } },
    ],
  ])("is true when %s changes", (_, overrides) => {
    expect(hasPressDataChanged(content(), content(overrides))).toBe(true);
  });
});
