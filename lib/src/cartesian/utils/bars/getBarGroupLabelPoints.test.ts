import { describe, expect, it } from "vitest";
import type { PointsArray } from "../../../types";
import { getBarGroupLabelPoints } from "./getBarGroupLabelPoints";

const POINTS: PointsArray = [
  { x: 10, xValue: "a", y: 40, yValue: 3 },
  { x: 30, xValue: "b", y: null, yValue: null },
];

describe("getBarGroupLabelPoints", () => {
  it("moves the x coordinate on vertical charts", () => {
    expect(getBarGroupLabelPoints(POINTS, "x", -4)).toEqual([
      { x: 6, xValue: "a", y: 40, yValue: 3 },
      { x: 26, xValue: "b", y: null, yValue: null },
    ]);
  });

  it("moves the y coordinate on horizontal charts", () => {
    expect(
      getBarGroupLabelPoints(
        [{ x: 50, xValue: "a", y: 20, yValue: 7 }],
        "y",
        2.5,
      ),
    ).toEqual([{ x: 50, xValue: "a", y: 22.5, yValue: 7 }]);
  });

  it("keeps the values and the input array", () => {
    const copy = structuredClone(POINTS);
    getBarGroupLabelPoints(POINTS, "x", 3);
    expect(POINTS).toEqual(copy);
  });
});
