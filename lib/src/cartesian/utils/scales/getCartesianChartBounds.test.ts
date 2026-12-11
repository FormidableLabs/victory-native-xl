import { describe, expect, it } from "vitest";
import type {
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { getCartesianChartBounds } from "./getCartesianChartBounds";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

const xAxis = {
  lineColor: "#000000",
  lineWidth: 1,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "bottom",
  yAxisSide: "left",
  labelPosition: "outset",
  formatXLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
} satisfies XAxisPropsWithDefaults<never, never>;

const yAxis = {
  lineColor: "#000000",
  lineWidth: 1,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "left",
  labelPosition: "outset",
  formatYLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
  yKeys: ["y"],
  domain: null,
} satisfies YAxisPropsWithDefaults<{ x: number; y: number }, "y">;

const outputWindow = { xMin: 20, xMax: 220, yMin: 10, yMax: 210 };
const domainPadding = { left: 10, right: 15, top: 8, bottom: 12 };
const plot = { left: 20, right: 220, top: 10, bottom: 210 };

describe("getCartesianChartBounds", () => {
  it("is the plot ranges", () => {
    expect(
      getCartesianChartBounds({ xRange: [20, 220], yRange: [10, 210] }),
    ).toEqual(plot);
  });

  it.each([
    ["no viewport", undefined],
    ["a viewport", { x: [0.5, 1.5], y: [4, 8] } as const],
  ])("keeps domainPadding inside the bounds with %s", (_, viewport) => {
    const { xRange, yRange } = transformInputData({
      data: [
        { x: 0, y: 3 },
        { x: 2, y: 9 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow,
      xAxis,
      yAxes: [yAxis],
      domainPadding,
      viewport: viewport && {
        x: [...viewport.x],
        y: [...viewport.y],
      },
    });

    expect(getCartesianChartBounds({ xRange, yRange })).toEqual(plot);
  });

  it("keeps padding wider than the plot inside the bounds", () => {
    const { xRange, yRange } = transformInputData({
      data: [
        { x: 0, y: 3 },
        { x: 2, y: 9 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow,
      xAxis,
      yAxes: [yAxis],
      domainPadding: 400,
      viewport: { x: [0.5, 1.5] },
    });

    expect(getCartesianChartBounds({ xRange, yRange })).toEqual(plot);
  });

  it("uses the category range top to bottom in a horizontal chart", () => {
    const { xRange, yRange } = transformHorizontalInputData({
      data: [
        { category: "a", value: 1 },
        { category: "b", value: 4 },
        { category: "c", value: 2 },
      ],
      xKey: "category",
      yKeys: ["value"],
      outputWindow,
      xAxis,
      yAxes: [{ ...yAxis, yKeys: ["value"] }],
      domainPadding,
      viewport: { x: [1, 3], y: [0.5, 1.5] },
    });

    expect(getCartesianChartBounds({ xRange, yRange })).toEqual(plot);
  });
});
