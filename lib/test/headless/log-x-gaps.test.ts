import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Area, Line } from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// On a log x axis, a row at or below zero has no x position. The chart omits
// that row; the rows around it still draw.

const LINE = "#000001";
const AREA = "#000002";
const DATA = [0, 1, 10, 100].map((x) => ({ x, y: 1 + x / 10 }));

const render = (connectMissingData: boolean) =>
  recordSceneGraph(
    verticalChart({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      xAxis: { scale: "log" },
      explicitSize: { width: 320, height: 240 },
      headless: true,
      children: ({ points, chartBounds }) => [
        createElement(Line, {
          key: "line",
          points: points.y,
          color: LINE,
          strokeWidth: 2,
          connectMissingData,
        }),
        createElement(Area, {
          key: "area",
          points: points.y,
          y0: chartBounds.bottom,
          color: AREA,
          connectMissingData,
        }),
      ],
    }),
  );

const vertexCount = (svg: string) => (svg.match(/[ML]/g) ?? []).length;

describe("a log x axis with a row at zero", () => {
  it.each([false, true])(
    "draws the line and area through the positive rows (connectMissingData: %s)",
    async (connectMissingData) => {
      const scene = await render(connectMissingData);
      const [line] = scene.paths[LINE] ?? [];
      expect(vertexCount(line ?? "")).toBe(3);
      const [, , lineWidth] = scene.rects[LINE]?.[0] ?? [];
      const [, , areaWidth] = scene.rects[AREA]?.[0] ?? [];
      expect(lineWidth).toBeGreaterThan(0);
      expect(areaWidth).toBe(lineWidth);
    },
  );
});
