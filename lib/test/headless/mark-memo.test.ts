import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PointsArray } from "victory-native";
import { Candlestick, StackedArea, StackedBar } from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// A mark's path memo must survive a render with no prop change: two renders
// draw the same path objects. The cases: a default that is a new function
// on every render, an inline `candleColors`, an inline `areaOptions`, and
// new `colors`.

const drawn = vi.hoisted(
  (): { paths: unknown[]; opacities: unknown[]; colors: unknown[] } => ({
    paths: [],
    opacities: [],
    colors: [],
  }),
);

vi.mock("../../src/cartesian/components/MarkPath", () => ({
  MarkPath: (props: { path: unknown; opacity?: unknown; color?: unknown }) => {
    drawn.paths.push(props.path);
    drawn.opacities.push(props.opacity);
    drawn.colors.push(props.color);
    return null;
  },
}));

const DATA = [
  { x: 0, a: 10, b: 20 },
  { x: 1, a: 30, b: 10 },
];

// Module constant: the chart's transform memo compares yKeys by identity.
const Y_KEYS: ("a" | "b")[] = ["a", "b"];

const layer = (ys: number[]): PointsArray =>
  ys.map((y, index) => ({ x: 50 + index * 100, xValue: index, y, yValue: y }));
const POINTS = [layer([150, 100]), layer([100, 80])];
const BOUNDS = { left: 0, right: 200, top: 0, bottom: 200 };

type Mark =
  | "StackedBar"
  | "StackedArea"
  | "InlineStackedArea"
  | "InlineAreaOptions"
  | "Candlestick";

const mark = (name: Mark, topOpacity = 0.5) => {
  if (name === "StackedBar") {
    return createElement(StackedBar, { points: POINTS, chartBounds: BOUNDS });
  }
  if (name === "StackedArea") {
    return createElement(StackedArea, { points: POINTS, y0: 200 });
  }
  if (name === "InlineStackedArea") {
    // New arrays on every render, as the docs write them.
    return createElement(StackedArea, {
      points: [POINTS[0]!, POINTS[1]!],
      colors: ["#ff0000", "#0000ff"],
      y0: 200,
    });
  }
  if (name === "InlineAreaOptions") {
    // A new function on every render, as the docs write it.
    return createElement(StackedArea, {
      points: POINTS,
      y0: 200,
      areaOptions: ({ rowIndex }: { rowIndex: number }) => ({
        opacity: rowIndex === 0 ? 1 : topOpacity,
      }),
    });
  }
  return createElement(Candlestick, {
    openPoints: POINTS[0]!,
    highPoints: POINTS[1]!,
    lowPoints: POINTS[0]!,
    closePoints: POINTS[1]!,
    chartBounds: BOUNDS,
    candleColors: { positive: "#00aa00", negative: "#aa0000" },
  });
};

const chartWith = (children: () => ReactNode) =>
  verticalChart({
    data: DATA,
    xKey: "x",
    yKeys: Y_KEYS,
    explicitSize: { width: 200, height: 200 },
    headless: true,
    children,
  });

const chart = (name: Mark, topOpacity?: number) =>
  chartWith(() => mark(name, topOpacity));

afterEach(() => {
  drawn.paths = [];
  drawn.opacities = [];
  drawn.colors = [];
});

describe.each<{ name: Mark; options: string }>([
  { name: "StackedBar", options: "default options" },
  { name: "StackedArea", options: "default options" },
  { name: "InlineStackedArea", options: "inline points and colors" },
  { name: "InlineAreaOptions", options: "an inline areaOptions" },
  { name: "Candlestick", options: "an inline candleColors" },
])("$name with $options", ({ name }) => {
  it("keeps its paths over a render with no prop change", async () => {
    const mounted = await mountHeadless(chart(name));
    const first = [...drawn.paths];
    drawn.paths = [];
    await mounted.rerender(chart(name));

    expect(first.length).toBeGreaterThan(0);
    expect(drawn.paths).toHaveLength(first.length);
    drawn.paths.forEach((path, index) => expect(path).toBe(first[index]));
    await mounted.unmount();
  });
});

describe("StackedArea with an inline areaOptions", () => {
  it("applies new options without rebuilding its paths", async () => {
    const mounted = await mountHeadless(chart("InlineAreaOptions", 0.5));
    const first = [...drawn.paths];
    expect(drawn.opacities).toEqual([1, 0.5]);
    drawn.paths = [];
    drawn.opacities = [];
    await mounted.rerender(chart("InlineAreaOptions", 0.25));

    expect(drawn.opacities).toEqual([1, 0.25]);
    drawn.paths.forEach((path, index) => expect(path).toBe(first[index]));
    await mounted.unmount();
  });
});

describe("StackedArea with new colors", () => {
  const colored = (colors: string[]) =>
    chartWith(() =>
      createElement(StackedArea, { points: POINTS, y0: 200, colors }),
    );

  it("applies the colors without rebuilding its paths", async () => {
    const mounted = await mountHeadless(colored(["#ff0000", "#0000ff"]));
    const first = [...drawn.paths];
    expect(drawn.colors).toEqual(["#ff0000", "#0000ff"]);
    drawn.paths = [];
    drawn.colors = [];
    await mounted.rerender(colored(["#00ff00", "#0000ff"]));

    expect(drawn.colors).toEqual(["#00ff00", "#0000ff"]);
    expect(drawn.paths).toHaveLength(first.length);
    drawn.paths.forEach((path, index) => expect(path).toBe(first[index]));
    await mounted.unmount();
  });
});
