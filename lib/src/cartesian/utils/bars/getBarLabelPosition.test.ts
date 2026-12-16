import { describe, expect, it } from "vitest";
import { getBarLabelPosition } from "./getBarLabelPosition";

const chartBounds = {
  left: 0,
  right: 240,
  top: 0,
  bottom: 200,
};

describe("getBarLabelPosition", () => {
  it("places horizontal labels above and below positive bars", () => {
    expect(
      getBarLabelPosition({
        orientation: "horizontal",
        position: "top",
        x: 180,
        y: 60,
        baselineX: 100,
        labelWidth: 20,
        fontSize: 12,
        barWidth: 24,
        chartBounds,
      }),
    ).toEqual({ x: 130, y: 43 });

    expect(
      getBarLabelPosition({
        orientation: "horizontal",
        position: "bottom",
        x: 180,
        y: 60,
        baselineX: 100,
        labelWidth: 20,
        fontSize: 12,
        barWidth: 24,
        chartBounds,
      }),
    ).toEqual({ x: 130, y: 89 });
  });

  it("uses screen-relative left and right positions for negative horizontal bars", () => {
    expect(
      getBarLabelPosition({
        orientation: "horizontal",
        position: "left",
        x: 60,
        y: 80,
        baselineX: 100,
        labelWidth: 16,
        fontSize: 12,
        barWidth: 20,
        chartBounds,
      }),
    ).toEqual({ x: 39, y: 84 });

    expect(
      getBarLabelPosition({
        orientation: "horizontal",
        position: "right",
        x: 60,
        y: 80,
        baselineX: 100,
        labelWidth: 16,
        fontSize: 12,
        barWidth: 20,
        chartBounds,
      }),
    ).toEqual({ x: 105, y: 84 });
  });

  it("preserves vertical bar label positioning", () => {
    expect(
      getBarLabelPosition({
        orientation: "vertical",
        position: "bottom",
        x: 40,
        y: 120,
        labelWidth: 10,
        fontSize: 12,
        barWidth: 18,
        chartBounds,
      }),
    ).toEqual({ x: 35, y: 195 });
  });

  it("places vertical range-bar labels from the bar's lower pixel edge", () => {
    // A range bar from y 80 to 160 px: `bottom` sits inside the bar at its
    // lower edge with the released offset (not at the plot bottom, 195),
    // and `left`/`right` at the bar's midpoint (120) with the text centred
    // on it (+ 12 / 3), in either order of ends.
    const base = {
      orientation: "vertical" as const,
      x: 40,
      labelWidth: 10,
      fontSize: 12,
      barWidth: 18,
      chartBounds,
    };
    for (const [y, rangeLowerY] of [
      [80, 160],
      [160, 80],
    ] as const) {
      expect(
        getBarLabelPosition({ ...base, position: "bottom", y, rangeLowerY }),
      ).toEqual({ x: 35, y: 155 });
      expect(
        getBarLabelPosition({ ...base, position: "left", y, rangeLowerY }),
      ).toEqual({ x: 16, y: 124 });
      expect(
        getBarLabelPosition({ ...base, position: "right", y, rangeLowerY }),
      ).toEqual({ x: 54, y: 124 });
      expect(
        getBarLabelPosition({ ...base, position: "top", y, rangeLowerY }),
      ).toEqual({ x: 35, y: y - 5 });
    }
  });

  it("centres vertical left/right labels on the bar when the plot top is not 0", () => {
    // A bar from y 80 px to the plot bottom (200) has its middle at 140.
    // The text baseline sits a third of the font size below the middle,
    // as on horizontal bars, so the text is centred on it: 144.
    const base = {
      orientation: "vertical" as const,
      x: 40,
      y: 80,
      labelWidth: 10,
      fontSize: 12,
      barWidth: 18,
      chartBounds: { left: 0, right: 240, top: 40, bottom: 200 },
    };
    expect(getBarLabelPosition({ ...base, position: "left" })).toEqual({
      x: 16,
      y: 144,
    });
    expect(getBarLabelPosition({ ...base, position: "right" })).toEqual({
      x: 54,
      y: 144,
    });
  });

  it("centres vertical left/right labels between the value end and the baseline", () => {
    const base = {
      orientation: "vertical" as const,
      x: 40,
      labelWidth: 10,
      fontSize: 12,
      barWidth: 18,
      chartBounds: { left: 0, right: 240, top: 10, bottom: 200 },
    };
    // A baseline inside the plot: a bar up from 150 to 80 (middle 115) and
    // a negative bar down from 150 to 180 (middle 165).
    for (const [y, middle] of [
      [80, 115],
      [180, 165],
    ] as const) {
      for (const position of ["left", "right"] as const) {
        expect(
          getBarLabelPosition({ ...base, position, y, baselineY: 150 }).y,
        ).toBe(middle + 4);
      }
    }
    // A baseline outside the plot: the bar is cut at the plot edge, so its
    // visible middle is between the value end and that edge.
    expect(
      getBarLabelPosition({ ...base, position: "left", y: 80, baselineY: 260 })
        .y,
    ).toBe(140 + 4);
    expect(
      getBarLabelPosition({ ...base, position: "left", y: 80, baselineY: -40 })
        .y,
    ).toBe(45 + 4);
  });

  it("adds clearance for rotated labels above vertical bars", () => {
    const labelPosition = getBarLabelPosition({
      orientation: "vertical",
      position: "top",
      x: 80,
      y: 100,
      labelWidth: 48,
      fontSize: 12,
      labelRotate: -25,
      barWidth: 18,
      chartBounds,
    });

    const angle = (Math.PI / 180) * 25;
    const rotatedClearance =
      (48 * Math.sin(angle) + 12 * Math.cos(angle)) / 2 - 12 / 2;

    expect(labelPosition.x).toBe(56);
    expect(labelPosition.y).toBeCloseTo(100 - 5 - rotatedClearance);
  });
});
