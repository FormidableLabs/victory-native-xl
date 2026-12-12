import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ChartBounds, PointsArray } from "../../types";
import type { RoundedCorners } from "../../utils/createRoundedRectPath";
import { useBarPath } from "./useBarPath";
import { useBarGroupPaths } from "./useBarGroupPaths";
import { useStackedBarPaths } from "./useStackedBarPaths";

const builds = vi.hoisted(() => ({ count: 0 }));

vi.mock("react-native-skia", () => ({
  Skia: {
    PathBuilder: {
      Make: () => {
        builds.count += 1;
        return {
          addRect: () => {},
          moveTo: () => {},
          lineTo: () => {},
          conicTo: () => {},
          close: () => {},
          build: () => ({ built: builds.count }),
        };
      },
    },
    XYWHRect: (x: number, y: number, width: number, height: number) => ({
      x,
      y,
      width,
      height,
    }),
  },
}));

vi.mock("../contexts/CartesianChartContext", () => {
  const yScale = (value: number) => 100 - value;
  const yScales = [yScale];
  return {
    useCartesianChartContext: () => ({ yScale }),
    useCartesianYScales: () => yScales,
  };
});

const chartBounds: ChartBounds = { left: 0, right: 100, top: 0, bottom: 100 };
const points: PointsArray = [1, 2, 3].map((x) => ({
  x: x * 25,
  xValue: x,
  y: 100 - x * 10,
  yValue: x * 10,
}));
const otherPoints: PointsArray = points.map((point) => ({ ...point }));
const series = [points, otherPoints];

/** Render the hook twice, the second time from a render-phase update. */
const renderTwice = <T>(useHook: (render: number) => T) => {
  const seen: T[] = [];
  const Host = () => {
    const [render, setRender] = useState(0);
    seen.push(useHook(render));
    if (render === 0) setRender(1);
    return null;
  };
  builds.count = 0;
  renderToStaticMarkup(createElement(Host));
  return seen;
};

describe("bar path memoization by value", () => {
  it("does not rebuild a bar path for an equal inline roundedCorners", () => {
    const [first, second] = renderTwice(
      () =>
        useBarPath(points, chartBounds, 0.2, {
          topLeft: 5,
          topRight: 5,
        }).path,
    );
    expect(builds.count).toBe(1);
    expect(second).toBe(first);
  });

  it("rebuilds when a corner radius changes", () => {
    const corners: RoundedCorners[] = [{ topLeft: 5 }, { topLeft: 6 }];
    const [first, second] = renderTwice(
      (render) => useBarPath(points, chartBounds, 0.2, corners[render]).path,
    );
    expect(builds.count).toBe(2);
    expect(second).not.toBe(first);
  });

  it("does not rebuild group paths for the same points array and inline corners", () => {
    renderTwice(() =>
      useBarGroupPaths(series, chartBounds, 0, 0, { topLeft: 4 }),
    );
    // One builder per group series, built once.
    expect(builds.count).toBe(2);
  });

  it("does not rebuild stacked paths for the same points array and inline colors", () => {
    renderTwice(() =>
      useStackedBarPaths({
        points: series,
        chartBounds,
        colors: ["red", "blue"],
      }),
    );
    // One builder per segment, built once.
    expect(builds.count).toBe(6);
  });
});
