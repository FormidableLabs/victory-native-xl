import { createElement } from "react";
import { scaleSqrt } from "d3-scale";
import { describe, expect, it } from "vitest";
import { StackedArea } from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// A stacked area adds its layers' values: the top of a layer is the y
// scale at the sum of the values up to that layer, on any y scale.

const LOW = "#000001";
const HIGH = "#000002";

const top = (rects: number[][] | undefined) => rects?.[0]?.[1];

describe("StackedArea on chart points", () => {
  it.each([
    ["a linear", undefined],
    ["a square-root", () => scaleSqrt()],
  ] as const)(
    "puts the top of two layers of 1 at 2 on %s y scale",
    async (_, scale) => {
      let topOf2 = NaN;
      const scene = await recordSceneGraph(
        verticalChart({
          data: [0, 1, 2].map((x) => ({ x, a: 1, b: 1 })),
          xKey: "x",
          yKeys: ["a", "b"],
          domain: { y: [0, 4] },
          yAxis: [{ scale }],
          explicitSize: { width: 320, height: 240 },
          headless: true,
          children: ({ points, yScale }) => {
            topOf2 = yScale(2);
            return createElement(StackedArea, {
              points: [points.a, points.b],
              y0: yScale(0),
              colors: [LOW, HIGH],
            });
          },
        }),
      );

      expect(top(scene.rects[HIGH])).toBeCloseTo(topOf2, 3);
    },
  );

  it.each([false, true])(
    "draws every layer through the positive rows of a log x axis (connectMissingData: %s)",
    async (connectMissingData) => {
      const scene = await recordSceneGraph(
        verticalChart({
          data: [0, 1, 10, 100].map((x) => ({ x, a: 1, b: 2 })),
          xKey: "x",
          yKeys: ["a", "b"],
          xAxis: { scale: "log" },
          domain: { y: [0, 4] },
          explicitSize: { width: 320, height: 240 },
          headless: true,
          children: ({ points, yScale }) =>
            createElement(StackedArea, {
              points: [points.a, points.b],
              y0: yScale(0),
              colors: [LOW, HIGH],
              connectMissingData,
            }),
        }),
      );

      for (const color of [LOW, HIGH]) {
        const [, , width = 0] = scene.rects[color]?.[0] ?? [];
        expect(width).toBeGreaterThan(0);
      }
    },
  );
});
