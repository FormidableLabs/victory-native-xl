import { describe, expect, it } from "vitest";
import { getRangeBarBasePx } from "./getRangeBarBasePx";

describe("getRangeBarBasePx", () => {
  it("reads the value pixel of the lower point", () => {
    expect(
      getRangeBarBasePx({ x: 10, xValue: "a", y: 40, yValue: 3 }, "y"),
    ).toBe(40);
    expect(
      getRangeBarBasePx({ x: 70, xValue: "a", y: 40, yValue: 3 }, "x"),
    ).toBe(70);
  });

  it("is null when the datum draws no bar", () => {
    expect(getRangeBarBasePx(undefined, "y")).toBeNull();
    expect(
      getRangeBarBasePx({ x: 10, xValue: "a", y: null, yValue: null }, "y"),
    ).toBeNull();
    expect(
      getRangeBarBasePx({ x: NaN, xValue: "a", y: 4, yValue: null }, "x"),
    ).toBeNull();
    expect(
      getRangeBarBasePx({ x: NaN, xValue: "a", y: 4, yValue: 0 }, "x"),
    ).toBeNull();
  });
});
