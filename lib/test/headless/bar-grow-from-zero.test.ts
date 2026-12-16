import type { SkPath } from "react-native-skia";
import { describe, expect, it } from "vitest";
import type { RoundedCorners } from "victory-native";
import { renderBarPathChart } from "./fixtures/barPathChart";
import { mountHeadless } from "./utils/mountHeadless";

// A rounded bar must animate from value 0: its zero-height path has to
// interpolate with the grown one, or the grow snaps half way.

const pathFor = async (values: number[], roundedCorners: RoundedCorners) => {
  const capture: { path?: SkPath } = {};
  const mounted = await mountHeadless(
    renderBarPathChart({ values, roundedCorners, capture }),
  );
  const path = capture.path!.copy();
  await mounted.unmount();
  return path;
};

describe("rounded bars growing from 0", () => {
  it.each([
    ["the value end", { topLeft: 4, topRight: 4 }],
    [
      "every corner",
      { topLeft: 4, topRight: 4, bottomLeft: 4, bottomRight: 4 },
    ],
    // Radii of half the bar width make the grown bar's ends round.
    [
      "half the bar width",
      { topLeft: 40, topRight: 40, bottomLeft: 40, bottomRight: 40 },
    ],
  ])(
    "interpolates a zero-height bar with a grown one (%s)",
    async (_, corners) => {
      const flat = await pathFor([0, 0, 0], corners);
      const grown = await pathFor([3, 6, 9], corners);
      expect(grown.isInterpolatable(flat)).toBe(true);
    },
  );
});

describe("rounded bars with invalid radii", () => {
  it.each([
    ["a negative radius", { topLeft: -4, topRight: -4 }],
    ["an infinite radius", { topLeft: -Infinity, topRight: 4 }],
  ])("draw %s as a plain bar, as Skia's rrect does", async (_, corners) => {
    const plain = await pathFor([3, 6, 9], {});
    const invalid = await pathFor([3, 6, 9], corners);
    const bounds = (path: SkPath) => {
      const { x, y, width, height } = path.computeTightBounds();
      return { x, y, width, height };
    };
    expect(bounds(invalid)).toEqual(bounds(plain));
  });
});
