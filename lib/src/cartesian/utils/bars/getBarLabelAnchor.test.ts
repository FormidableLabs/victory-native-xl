import { describe, expect, it } from "vitest";
import { getBarLabelAnchor } from "./getBarLabelAnchor";
import { getBarLabelPosition } from "./getBarLabelPosition";

// A bar label hangs from a point on its bar, its anchor, at an offset in
// pixels (half its width, the 5 px gap, a third of the font size). Under
// geometry "fixed" only the anchor is mapped through the transform, so the
// label keeps its offset and size on screen.

const chartBounds = { left: 0, right: 240, top: 10, bottom: 200 };

describe("getBarLabelAnchor", () => {
  it("is the bar's end, edge or middle the label is placed from", () => {
    const vertical = {
      orientation: "vertical",
      x: 50,
      y: 80,
      barWidth: 20,
      chartBounds,
    } as const;
    expect(getBarLabelAnchor({ ...vertical, position: "top" })).toEqual({
      x: 50,
      y: 80,
    });
    expect(getBarLabelAnchor({ ...vertical, position: "bottom" })).toEqual({
      x: 50,
      y: 200,
    });
    // The middle of a bar from y 80 to the plot bottom, 200.
    expect(getBarLabelAnchor({ ...vertical, position: "left" })).toEqual({
      x: 40,
      y: 140,
    });
    expect(
      getBarLabelAnchor({ ...vertical, position: "right", rangeLowerY: 120 }),
    ).toEqual({ x: 60, y: 100 });

    const horizontal = {
      orientation: "horizontal",
      x: 180,
      y: 60,
      baselineX: 100,
      barWidth: 24,
      chartBounds,
    } as const;
    expect(getBarLabelAnchor({ ...horizontal, position: "top" })).toEqual({
      x: 140,
      y: 48,
    });
    expect(getBarLabelAnchor({ ...horizontal, position: "bottom" })).toEqual({
      x: 140,
      y: 72,
    });
    expect(getBarLabelAnchor({ ...horizontal, position: "left" })).toEqual({
      x: 100,
      y: 60,
    });
    expect(getBarLabelAnchor({ ...horizontal, position: "right" })).toEqual({
      x: 180,
      y: 60,
    });
  });

  // The invariant "fixed" relies on: the label's offset from its anchor
  // depends on the label (width, font size, rotation), never on where the
  // bar is or how big it is.
  it("leaves the label at an offset that does not depend on the bar", () => {
    const bars = [
      { x: 50, y: 80, barWidth: 20, baselineX: 0 },
      { x: 130, y: 20, barWidth: 44, baselineX: 30 },
      { x: 7.5, y: 190.25, barWidth: 3, baselineX: 90, rangeLowerY: 120 },
      { x: 210, y: 150, barWidth: 60, baselineX: 240, rangeLowerY: 40 },
    ];
    const labels = [
      { labelWidth: 20, fontSize: 12, labelRotate: 0 },
      { labelWidth: 31, fontSize: 9, labelRotate: 45 },
    ];
    for (const orientation of ["vertical", "horizontal"] as const) {
      for (const position of ["top", "bottom", "left", "right"] as const) {
        for (const label of labels) {
          const offsets = bars.map((bar) => {
            const args = { orientation, position, chartBounds, ...bar };
            const at = getBarLabelPosition({ ...args, ...label });
            const anchor = getBarLabelAnchor(args);
            return { x: at.x - anchor.x, y: at.y - anchor.y };
          });
          offsets.forEach((offset) => {
            const name = `${orientation} ${position} ${label.labelRotate}`;
            expect(offset.x, name).toBeCloseTo(offsets[0]!.x, 9);
            expect(offset.y, name).toBeCloseTo(offsets[0]!.y, 9);
          });
        }
      }
    }
  });
});
