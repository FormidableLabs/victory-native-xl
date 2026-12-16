import { createElement } from "react";
import { Skia } from "react-native-skia";
import { describe, expect, it } from "vitest";
import { area } from "d3-shape";
import { AreaRange, type PointsArray } from "victory-native";
import { buildAreaRangePath } from "../../src/cartesian/utils/marks/chartPaths";
import { CURVE_TYPES, REFERENCE_CURVES as CURVES } from "../utils/d3Curves";
import { verticalChart } from "./utils/chartElement";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// An AreaRange breaks where either edge has no value: the band on each side
// of the gap is filled between its own two edges, and the gap stays empty.

const COLOR = "#000001";
const UPPER = [10, 10, null, 10, 10];
const LOWER = [40, 40, 40, 40, 40];
const DATA = UPPER.map((_, x) => ({ x, y: 1 }));

const render = (format: "points" | "upperAndLower", connect: boolean) => {
  let xs: number[] = [];
  return recordSceneGraph(
    verticalChart({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      explicitSize: { width: 320, height: 240 },
      headless: true,
      children: ({ points }) => {
        xs = points.y.map((point) => point.x);
        const edge = (ys: (number | null)[]): PointsArray =>
          points.y.map((point, i) => ({ ...point, y: ys[i] ?? null }));
        return format === "points"
          ? createElement(AreaRange, {
              points: points.y.map((point, i) => ({
                ...point,
                y: UPPER[i] ?? null,
                y0: LOWER[i] ?? null,
              })),
              color: COLOR,
              connectMissingData: connect,
            })
          : createElement(AreaRange, {
              upperPoints: edge(UPPER),
              lowerPoints: edge(LOWER),
              color: COLOR,
              connectMissingData: connect,
            });
      },
    }),
  ).then((scene) => ({ scene, xs }));
};

const contains = (svg: string, x: number, y: number) => {
  const path = Skia.Path.MakeFromSVGString(svg);
  if (!path) throw new Error("The path did not parse.");
  return path.contains(x, y);
};

describe.each(["points", "upperAndLower"] as const)(
  "AreaRange with a gap in its upper edge (%s)",
  (format) => {
    it("leaves the gap empty and fills each band between its edges", async () => {
      const { scene, xs } = await render(format, false);
      const svg = (scene.paths[COLOR] ?? []).join(" ");
      const between = (a: number, b: number) => (xs[a]! + xs[b]!) / 2;

      expect(contains(svg, xs[2]!, 25)).toBe(false);
      expect(contains(svg, xs[2]!, 5)).toBe(false);
      expect(contains(svg, between(0, 1), 25)).toBe(true);
      expect(contains(svg, between(3, 4), 25)).toBe(true);
      expect(contains(svg, between(0, 1), 5)).toBe(false);
      expect(contains(svg, between(3, 4), 5)).toBe(false);
    });

    it("bridges the gap between the edges when connecting missing data", async () => {
      const { scene, xs } = await render(format, true);
      const svg = (scene.paths[COLOR] ?? []).join(" ");

      expect(contains(svg, xs[2]!, 25)).toBe(true);
      expect(contains(svg, xs[2]!, 5)).toBe(false);
    });
  },
);

// A band is the area d3-shape draws between its two edges, for every curve.
describe("an AreaRange without gaps", () => {
  const upper = [30, 10, 50, 20, 40].map((y, i) => ({ x: i * 20, y }));
  const lower = [70, 90, 60, 85, 75].map((y, i) => ({ x: i * 20, y }));

  it.each(CURVE_TYPES)("draws what d3-shape prints (%s)", (curveType) => {
    const svg = area<number>()
      .x((i) => upper[i]!.x)
      .y1((i) => upper[i]!.y)
      .y0((i) => lower[i]!.y)
      .curve(CURVES[curveType])(upper.map((_, i) => i));
    const expected = svg ? Skia.Path.MakeFromSVGString(svg)?.toCmds() : [];

    expect(buildAreaRangePath(upper, lower, { curveType }).toCmds()).toEqual(
      expected,
    );
  });
});
