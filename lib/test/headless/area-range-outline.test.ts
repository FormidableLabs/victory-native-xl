import { createElement } from "react";
import { Skia } from "react-native-skia";
import { describe, expect, it } from "vitest";
import { AreaRange, type PointsArray } from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Without gaps, an AreaRange built from two arrays fills the outline that
// runs along `upperPoints` and back along `lowerPoints`, each at its own x
// values, and with every point of both arrays.

const COLOR = "#000001";

const edge = (points: [number, number | null][]): PointsArray =>
  points.map(([x, y]) => ({ x, xValue: x, y, yValue: y }));

const draw = async (
  upper: [number, number | null][],
  lower: [number, number][],
  connectMissingData = false,
) => {
  const scene = await recordSceneGraph(
    verticalChart({
      data: [{ x: 0, y: 0 }],
      xKey: "x",
      yKeys: ["y"],
      explicitSize: { width: 320, height: 240 },
      headless: true,
      children: () =>
        createElement(AreaRange, {
          upperPoints: edge(upper),
          lowerPoints: edge(lower),
          color: COLOR,
          connectMissingData,
        }),
    }),
  );
  const path = Skia.Path.MakeFromSVGString(
    (scene.paths[COLOR] ?? []).join(" "),
  );
  if (!path) throw new Error("The path did not parse.");
  return path;
};

const outline = (points: [number, number][]) => {
  const path = Skia.Path.MakeFromSVGString(
    `M${points.map(([x, y]) => `${x} ${y}`).join(" L")} Z`,
  );
  if (!path) throw new Error("The outline did not parse.");
  return path;
};

/** Probes off the outline's edges, across and around it. */
const PROBES: [number, number][] = [];
for (let x = -2.5; x <= 112.5; x += 5) {
  for (let y = -2.5; y <= 72.5; y += 5) PROBES.push([x, y]);
}

describe("AreaRange from two arrays without gaps", () => {
  it("keeps the x values of the lower edge", async () => {
    const upper: [number, number][] = [
      [0, 10],
      [100, 10],
    ];
    const lower: [number, number][] = [
      [25, 40],
      [75, 40],
    ];
    const path = await draw(upper, lower);
    const expected = outline([...upper, ...[...lower].reverse()]);

    for (const [x, y] of PROBES) {
      expect([x, y, path.contains(x, y)]).toEqual([
        x,
        y,
        expected.contains(x, y),
      ]);
    }
  });

  it("keeps every point when the arrays have different lengths", async () => {
    const upper: [number, number][] = [
      [0, 10],
      [50, 0],
      [100, 10],
    ];
    const lower: [number, number][] = [
      [0, 40],
      [30, 60],
      [70, 30],
      [110, 40],
    ];
    const path = await draw(upper, lower);
    const expected = outline([...upper, ...[...lower].reverse()]);

    for (const [x, y] of PROBES) {
      expect([x, y, path.contains(x, y)]).toEqual([
        x,
        y,
        expected.contains(x, y),
      ]);
    }
  });

  it("keeps the lower point of a pair whose upper end it bridges", async () => {
    const lower: [number, number][] = [
      [0, 40],
      [50, 70],
      [100, 40],
    ];
    const path = await draw(
      [
        [0, 10],
        [50, null],
        [100, 10],
      ],
      lower,
      true,
    );
    const expected = outline([[0, 10], [100, 10], ...[...lower].reverse()]);

    for (const [x, y] of PROBES) {
      expect([x, y, path.contains(x, y)]).toEqual([
        x,
        y,
        expected.contains(x, y),
      ]);
    }
  });
});
