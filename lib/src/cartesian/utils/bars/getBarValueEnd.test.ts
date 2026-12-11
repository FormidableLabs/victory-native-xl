import { scaleLinear, scaleLog } from "d3-scale";
import { describe, expect, it } from "vitest";
import { getBarBaseValue, getBarValueEndSign } from "./getBarValueEnd";

describe("getBarBaseValue", () => {
  it("is the baseline when the scale places it", () => {
    expect(getBarBaseValue(scaleLinear().domain([25, -5]), 0)).toBe(0);
    expect(getBarBaseValue(scaleLinear().domain([0, 10]), 4)).toBe(4);
  });

  it("is the domain minimum when the base falls back to the plot edge", () => {
    expect(getBarBaseValue(scaleLog().domain([-1000, -1]), 0)).toBe(-1000);
    expect(getBarBaseValue(scaleLog().domain([1, 100]), 0)).toBe(1);
  });
});

describe("getBarValueEndSign", () => {
  it("follows the pixels on a vertical axis (up is positive)", () => {
    const base = { value: 10, base: 0, basePx: 100, valueAxis: "y" as const };
    expect(getBarValueEndSign({ ...base, valuePx: 40 })).toBe(60);
    // An inverted domain puts a larger value below its base.
    expect(getBarValueEndSign({ ...base, valuePx: 160 })).toBe(-60);
  });

  it("follows the pixels on a horizontal axis (right is positive)", () => {
    const base = { value: 10, base: 0, basePx: 100, valueAxis: "x" as const };
    expect(getBarValueEndSign({ ...base, valuePx: 140 })).toBe(40);
    expect(getBarValueEndSign({ ...base, valuePx: 70 })).toBe(-30);
  });

  it("falls back to the data sign at equal or non-finite pixels", () => {
    const base = { base: 0, basePx: 100, valueAxis: "y" as const };
    expect(getBarValueEndSign({ ...base, value: -1e-12, valuePx: 100 })).toBe(
      -1e-12,
    );
    expect(getBarValueEndSign({ ...base, value: 3, valuePx: NaN })).toBe(3);
  });
});
