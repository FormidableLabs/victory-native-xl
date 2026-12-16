import {
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashPathEffect } from "react-native-skia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  liveAxisTransform,
  makeXAxisProps,
  makeYAxisProps,
} from "../../../test/utils/axisProps";
import { CartesianAxisTransformContext } from "../contexts/CartesianAxisTransformContext";
import { makeScale } from "../utils/scales/makeScale";
import { CategoryYAxis } from "./CategoryYAxis";
import { XAxis } from "./XAxis";
import { YAxis } from "./YAxis";

type Point = { x: number; y: number };
type LineProps = {
  p1: Point;
  p2: Point;
  color: string;
  strokeWidth: number;
  strokeCap?: string;
  children?: ReactNode;
};
type TickGroupProps = {
  axis: "x" | "y";
  position: number;
  visible?: { min: number; max: number; inclusive: boolean };
  children?: ReactNode;
};

const lines: LineProps[] = [];
const tickGroups: TickGroupProps[] = [];

vi.mock("./AxisTickGroup", () => ({
  AxisTickGroup: (props: TickGroupProps) => {
    tickGroups.push(props);
    return props.children ?? null;
  },
  useCollidingEdgeTicks: () => ({ value: [] }),
}));
vi.mock("react-native", () => ({
  StyleSheet: { hairlineWidth: 1 },
}));
vi.mock("react-native-skia", async () => {
  const { createElement } = await import("react");
  return {
    rect: (x: number, y: number, width: number, height: number) => ({
      x,
      y,
      width,
      height,
    }),
    // A clipped group renders as <sk-clip> so a test can tell what the plot
    // clip covers.
    Group: ({ clip, children }: { clip?: unknown; children?: ReactNode }) =>
      clip ? createElement("sk-clip", null, children) : children ?? null,
    Line: (props: LineProps) => {
      lines.push(props);
      return createElement("sk-line", { "data-color": props.color });
    },
    Text: () => null,
    DashPathEffect: () => null,
    vec: (x: number, y: number) => ({ x, y }),
  };
});

const BOUNDS = { left: 40, right: 340, top: 30, bottom: 270 };
const TICK = "tick-color";
const GRID = "grid-color";

const yAxisProps = makeYAxisProps({
  yScale: makeScale({ inputBounds: [0, 100], outputBounds: [270, 30] }),
  yTicksNormalized: [0, 50, 100],
  axisSide: "left",
  labelPosition: "outset",
  labelOffset: 4,
  labelColor: "black",
  lineWidth: 0,
  lineColor: GRID,
  chartBounds: BOUNDS,
  orientation: "vertical",
  tickLength: 6,
  tickColor: TICK,
  tickWidth: 2,
});

const xAxisProps = makeXAxisProps({
  xScale: makeScale({ inputBounds: [0, 1], outputBounds: [40, 340] }),
  isNumericalData: true,
  tickValues: [0, 0.5, 1],
  axisSide: "bottom",
  lineWidth: 0,
  lineColor: GRID,
  chartBounds: BOUNDS,
  orientation: "vertical",
  tickLength: 6,
  tickColor: TICK,
});

const render = (element: ReactElement) => renderToStaticMarkup(element);
const renderLive = (element: ReactElement) =>
  render(
    createElement(
      CartesianAxisTransformContext.Provider,
      { value: liveAxisTransform() },
      element,
    ),
  );
const tickLines = () => lines.filter(({ color }) => color === TICK);

describe("axis tick marks", () => {
  beforeEach(() => {
    lines.length = 0;
    tickGroups.length = 0;
  });

  it("draws one outset y tick per tick value, even without grid lines", () => {
    render(createElement(YAxis, yAxisProps));

    expect(tickLines().map(({ p1, p2 }) => [p1, p2])).toEqual(
      [270, 150, 30].map((y) => [
        { x: 34, y },
        { x: 40, y },
      ]),
    );
    for (const line of tickLines()) {
      expect(line).toMatchObject({ strokeWidth: 2, strokeCap: "butt" });
      expect(line.children ?? null).toBeNull();
    }
  });

  it("draws ticks outside the plot clip, without the grid path effect", () => {
    const markup = render(
      createElement(YAxis, {
        ...yAxisProps,
        lineWidth: 1,
        linePathEffect: createElement(DashPathEffect, { intervals: [4, 4] }),
      }),
    );

    const unclipped = markup.replace(/<sk-clip>.*?<\/sk-clip>/g, "");
    expect(unclipped.match(new RegExp(TICK, "g"))).toHaveLength(3);
    expect(unclipped).not.toContain(GRID);
  });

  it("defaults the tick color to the line color and the width to 1", () => {
    render(
      createElement(YAxis, {
        ...yAxisProps,
        tickColor: undefined,
        tickWidth: undefined,
      }),
    );

    expect(lines).toHaveLength(3);
    for (const line of lines) {
      expect(line).toMatchObject({ color: GRID, strokeWidth: 1 });
    }
  });

  it.each([undefined, 0, -6, NaN])(
    "draws no ticks for tickLength %s",
    (tickLength) => {
      render(createElement(YAxis, { ...yAxisProps, tickLength }));

      expect(lines).toHaveLength(0);
    },
  );

  it("draws no ticks for tickWidth 0 and the default width when invalid", () => {
    render(createElement(YAxis, { ...yAxisProps, tickWidth: 0 }));
    expect(lines).toHaveLength(0);

    render(createElement(YAxis, { ...yAxisProps, tickWidth: -2 }));
    expect(tickLines().map(({ strokeWidth }) => strokeWidth)).toEqual([
      1, 1, 1,
    ]);
  });

  it("draws no ticks for an axis with no tick values", () => {
    render(createElement(YAxis, { ...yAxisProps, yTicksNormalized: [] }));

    expect(lines).toHaveLength(0);
  });

  it("skips a tick outside the plot when the chart is static", () => {
    render(
      createElement(YAxis, {
        ...yAxisProps,
        yTicksNormalized: [0, 50, 150],
      }),
    );

    expect(tickLines().map(({ p1 }) => p1.y)).toEqual([270, 150]);
  });

  it("hides a tick outside the plot under a live transform", () => {
    renderLive(
      createElement(YAxis, {
        ...yAxisProps,
        yTicksNormalized: [0, 50, 150],
      }),
    );

    const groups = tickGroups.filter(
      ({ children }) =>
        isValidElement<LineProps>(children) && children.props.color === TICK,
    );
    expect(groups.map(({ position }) => position)).toEqual([270, 150, -90]);
    for (const { axis, visible } of groups) {
      expect(axis).toBe("y");
      expect(visible).toEqual({ min: 30, max: 270, inclusive: true });
    }
  });

  it("crosses a bottom x axis", () => {
    render(
      createElement(XAxis, {
        ...xAxisProps,
        tickPosition: "cross",
      }),
    );

    expect(tickLines().map(({ p1, p2 }) => [p1, p2])).toEqual(
      [40, 190, 340].map((x) => [
        { x, y: 267 },
        { x, y: 273 },
      ]),
    );
  });

  it("hides an x tick outside the plot under a live transform", () => {
    renderLive(createElement(XAxis, xAxisProps));

    const groups = tickGroups.filter(
      ({ children }) =>
        isValidElement<LineProps>(children) && children.props.color === TICK,
    );
    expect(groups).toHaveLength(3);
    for (const { axis, visible } of groups) {
      expect(axis).toBe("x");
      expect(visible).toEqual({ min: 40, max: 340, inclusive: true });
    }
  });

  it("draws inset ticks on a right category axis", () => {
    render(
      createElement(CategoryYAxis, {
        ...yAxisProps,
        axisSide: "right",
        tickPosition: "inset",
        yScale: makeScale({ inputBounds: [0, 2], outputBounds: [30, 270] }),
        yTicksNormalized: [0, 1, 2],
        ix: ["a", "b", "c"],
      }),
    );

    expect(tickLines().map(({ p1, p2 }) => [p1, p2])).toEqual(
      [30, 150, 270].map((y) => [
        { x: 334, y },
        { x: 340, y },
      ]),
    );
  });
});
