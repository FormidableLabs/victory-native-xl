import { describe, expect, it } from "vitest";
import { type ChartOverrides, verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

const GRID = "hsla(0, 0%, 0%, 0.25)";
const DATA = Array.from({ length: 6 }, (_, i) => ({ x: i, y: i * 7 + 3 }));
type Datum = (typeof DATA)[number];

const chart = (props: ChartOverrides<Datum, "x", "y">) =>
  verticalChart({
    data: DATA,
    xKey: "x",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    children: () => null,
    ...props,
  });

/** Horizontal lines (the y grid) and vertical lines (the x grid). */
const gridLines = (lines: number[][] | undefined) => ({
  horizontal: (lines ?? []).filter(([, y1, , y2]) => y1 === y2).length,
  vertical: (lines ?? []).filter(([x1, , x2]) => x1 === x2).length,
});

describe("axes without axis props", () => {
  it("draws no axis or grid when no axis prop is given", async () => {
    const scene = await recordSceneGraph(chart({}));
    expect(gridLines(scene.lines[GRID])).toEqual({
      horizontal: 0,
      vertical: 0,
    });
  });

  it("draws only the x axis for an xAxis prop alone", async () => {
    const scene = await recordSceneGraph(
      chart({ xAxis: { font: loadTestFont() } }),
    );
    const lines = gridLines(scene.lines[GRID]);
    expect(lines.vertical).toBeGreaterThan(0);
    expect(lines.horizontal).toBe(0);
  });

  it("draws an empty yAxis list as no yAxis", async () => {
    const xAxis = { font: loadTestFont() };
    const withoutYAxis = await recordSceneGraph(chart({ xAxis }));
    const emptyYAxis = await recordSceneGraph(chart({ xAxis, yAxis: [] }));
    expect(gridLines(withoutYAxis.lines[GRID]).vertical).toBeGreaterThan(0);
    expect(emptyYAxis).toEqual(withoutYAxis);
  });
});

describe("explicit tickValues", () => {
  const X_TICKS = Array.from({ length: 11 }, (_, i) => i / 2);
  const Y_TICKS = Array.from({ length: 8 }, (_, i) => 3 + i * 5);

  it("draws every value when no tickCount is given", async () => {
    const scene = await recordSceneGraph(
      chart({
        xAxis: { tickValues: X_TICKS },
        yAxis: [{ tickValues: Y_TICKS }],
      }),
    );
    expect(gridLines(scene.lines[GRID])).toEqual({
      horizontal: Y_TICKS.length,
      vertical: X_TICKS.length,
    });
  });

  it("draws every value from axisOptions when no tickCount is given", async () => {
    const scene = await recordSceneGraph(
      chart({ axisOptions: { tickValues: { x: X_TICKS, y: Y_TICKS } } }),
    );
    expect(gridLines(scene.lines[GRID])).toEqual({
      horizontal: Y_TICKS.length,
      vertical: X_TICKS.length,
    });
  });
});
