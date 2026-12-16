import { createElement, useEffect } from "react";
import { Skia, type SkPath } from "react-native-skia";
import { afterEach, describe, expect, it } from "vitest";
import {
  type ChartBounds,
  type PointsArray,
  useAnimatedPath,
  useBarGroupPaths,
  useHorizontalBarGroupPaths,
  useHorizontalStackedBarPaths,
  useStackedAreaPaths,
  useStackedBarPaths,
} from "victory-native";
import { horizontalChart, verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// A component that calls a path hook itself and builds the hook's input
// while it renders: a slice of the chart's points, an inline empty layer, a
// copied point, or new Skia colors. No compiler memoizes it, so every render
// passes new arrays. Each render must commit, and the paths must follow the
// current input.

const DATA = Array.from({ length: 40 }, (_, x) => ({
  x,
  a: 1 + (x % 5),
  b: 2 + (x % 3),
}));
const Y_KEYS: ("a" | "b")[] = ["a", "b"];
const SIZE = { width: 400, height: 200 };

type Probe = {
  points: { a: PointsArray; b: PointsArray };
  chartBounds: ChartBounds;
  count: number;
};

// The x (or, on a horizontal chart, y) of the first vertex of each commit.
let committed: (number | undefined)[] = [];

afterEach(() => {
  committed = [];
});

const firstVertex = (path: SkPath | undefined, axis: "x" | "y" = "x") =>
  path && path.countPoints() > 0 ? path.getPoint(0)[axis] : undefined;

const useCommit = (value: number | undefined) => {
  useEffect(() => {
    committed.push(value);
  });
};

const RecentAreas = ({ points, chartBounds, count }: Probe) => {
  const layers = useStackedAreaPaths({
    pointsArray: [points.a.slice(-count), points.b.slice(-count)],
    colors: ["#159ab0", "#d97706"],
    y0: chartBounds.bottom,
  });
  useCommit(firstVertex(layers[0]?.path));
  return null;
};

const AreasOverAnEmptyLayer = ({ points, chartBounds, count }: Probe) => {
  const layers = useStackedAreaPaths({
    pointsArray: [[], points.b.slice(-count)],
    colors: ["#159ab0", "#d97706"],
    y0: chartBounds.bottom,
  });
  useCommit(firstVertex(layers[1]?.path));
  return null;
};

const AreasWithACopiedPoint = ({ points, chartBounds, count }: Probe) => {
  const layers = useStackedAreaPaths({
    pointsArray: [
      points.a.slice(-count),
      points.b
        .slice(-count)
        .map((point, i) => (i === 0 ? { ...point } : point)),
    ],
    colors: ["#159ab0", "#d97706"],
    y0: chartBounds.bottom,
  });
  useCommit(firstVertex(layers[1]?.path));
  return null;
};

const RecentStackedBars = ({ points, chartBounds, count }: Probe) => {
  const segments = useStackedBarPaths({
    points: [points.a.slice(-count), points.b.slice(-count)],
    chartBounds,
  });
  useCommit(firstVertex(segments[0]?.path));
  return null;
};

const RecentHorizontalStackedBars = ({ points, chartBounds, count }: Probe) => {
  const segments = useHorizontalStackedBarPaths({
    points: [points.a.slice(-count), points.b.slice(-count)],
    chartBounds,
  });
  useCommit(firstVertex(segments[0]?.path, "y"));
  return null;
};

const RecentBarGroups = ({ points, chartBounds, count }: Probe) => {
  const { paths } = useBarGroupPaths(
    [points.a.slice(-count), points.b.slice(-count)],
    chartBounds,
  );
  useCommit(firstVertex(paths[0]));
  return null;
};

const RecentHorizontalBarGroups = ({ points, chartBounds, count }: Probe) => {
  const { paths } = useHorizontalBarGroupPaths(
    [points.a.slice(-count), points.b.slice(-count)],
    chartBounds,
  );
  useCommit(firstVertex(paths[0], "y"));
  return null;
};

const verticalWith = (component: (props: Probe) => null) => (count: number) =>
  verticalChart({
    data: DATA,
    xKey: "x",
    yKeys: Y_KEYS,
    explicitSize: SIZE,
    headless: true,
    children: ({ points, chartBounds }) =>
      createElement(component, { points, chartBounds, count }),
  });

const horizontalWith = (component: (props: Probe) => null) => (count: number) =>
  horizontalChart({
    orientation: "horizontal",
    data: DATA,
    xKey: "x",
    yKeys: Y_KEYS,
    explicitSize: SIZE,
    headless: true,
    children: ({ points, chartBounds }) =>
      createElement(component, { points, chartBounds, count }),
  });

describe.each([
  { name: "useStackedAreaPaths", chart: verticalWith(RecentAreas) },
  {
    name: "useStackedAreaPaths over an inline empty layer",
    chart: verticalWith(AreasOverAnEmptyLayer),
  },
  {
    name: "useStackedAreaPaths with a copied point",
    chart: verticalWith(AreasWithACopiedPoint),
  },
  { name: "useStackedBarPaths", chart: verticalWith(RecentStackedBars) },
  {
    name: "useHorizontalStackedBarPaths",
    chart: horizontalWith(RecentHorizontalStackedBars),
  },
  { name: "useBarGroupPaths", chart: verticalWith(RecentBarGroups) },
  {
    name: "useHorizontalBarGroupPaths",
    chart: horizontalWith(RecentHorizontalBarGroups),
  },
])("$name with layers sliced while rendering", ({ chart }) => {
  it("commits every render and draws the current slice", async () => {
    const mounted = await mountHeadless(chart(30));
    const atMount = committed.at(-1);
    expect(atMount).toEqual(expect.any(Number));

    committed = [];
    await mounted.rerender(chart(30));
    expect(committed).not.toHaveLength(0);
    expect(committed.at(-1)).toBe(atMount);

    committed = [];
    await mounted.rerender(chart(20));
    expect(committed).not.toHaveLength(0);
    expect(committed.at(-1)).toEqual(expect.any(Number));
    expect(committed.at(-1)).not.toBe(atMount);

    await mounted.unmount();
  });
});

// Skia colors are new `Float32Array`s each time they are made.
const AreasInSkiaColors = ({ points, chartBounds }: Probe) => {
  const layers = useStackedAreaPaths({
    pointsArray: [points.a, points.b],
    colors: [Skia.Color("#159ab0"), Skia.Color("#d97706")],
    y0: chartBounds.bottom,
  });
  useCommit(firstVertex(layers[0]?.path));
  return null;
};

const StackedBarsInSkiaColors = ({ points, chartBounds }: Probe) => {
  const segments = useStackedBarPaths({
    points: [points.a, points.b],
    chartBounds,
    colors: [Skia.Color("#159ab0"), Skia.Color("#d97706")],
  });
  useCommit(firstVertex(segments[0]?.path));
  return null;
};

describe.each([
  { name: "useStackedAreaPaths", chart: verticalWith(AreasInSkiaColors) },
  { name: "useStackedBarPaths", chart: verticalWith(StackedBarsInSkiaColors) },
])("$name with Skia colors made while rendering", ({ chart }) => {
  it("commits every render", async () => {
    const mounted = await mountHeadless(chart(40));
    committed = [];
    await mounted.rerender(chart(40));
    expect(committed).not.toHaveLength(0);
    await mounted.unmount();
  });
});

const line = (y: number) =>
  Skia.PathBuilder.Make().moveTo(0, y).lineTo(10, y).detach();

// An easing made inline (`Easing.out(Easing.cubic)`, or an arrow) is a new
// function on every render.
const EasedPath = ({ path }: { path: SkPath; tick: number }) => {
  const animated = useAnimatedPath(path, {
    type: "timing",
    duration: 300,
    easing: (t: number) => t * t,
  });
  useCommit(firstVertex(animated.value, "y"));
  return null;
};

describe("useAnimatedPath with an easing made while rendering", () => {
  it("commits every render", async () => {
    const path = line(5);
    const mounted = await mountHeadless(
      createElement(EasedPath, { path, tick: 0 }),
    );
    committed = [];
    await mounted.rerender(createElement(EasedPath, { path, tick: 1 }));
    expect(committed).toEqual([5]);
    await mounted.unmount();
  });
});
