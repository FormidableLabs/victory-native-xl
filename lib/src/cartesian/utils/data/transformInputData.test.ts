import { describe, it, expect } from "vitest";
import type { SkFont } from "react-native-skia";
import type {
  InputDatum,
  AxisLabelRenderer,
  AxisLabelValue,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { transformInputData } from "./transformInputData";
import { fakeFont as font } from "../../../../test/utils/fakeFont";
import { mapNonEmpty } from "../../../utils/tuples";
import { MAX_CACHED_LINE_WIDTHS } from "../../../utils/textLayout";

const DATA = [
  { x: 0, y: 3, z: 0 },
  { x: 1, y: 7, z: 4 },
  { x: 2, y: 5, z: 10 },
];
const OUTPUT_WINDOW = {
  yMin: 0,
  yMax: 300,
  xMin: 0,
  xMax: 500,
};

const axes = {
  xAxis: {
    lineColor: "hsla(0, 0%, 0%, 0.25)",
    lineWidth: 0.5,
    tickCount: 5,
    labelOffset: 2,
    axisSide: "bottom",
    yAxisSide: "left",
    labelPosition: "outset",
    formatXLabel: (label: ValueOf<InputDatum>) => String(label),
    labelColor: "#000000",
  } satisfies XAxisPropsWithDefaults<never, never>,
  yAxes: [
    {
      lineColor: "hsla(0, 0%, 0%, 0.25)",
      lineWidth: 0.5,
      tickCount: 5,
      labelOffset: 0,
      axisSide: "left",
      labelPosition: "outset",
      formatYLabel: (label: ValueOf<InputDatum>) => String(label),
      labelColor: "#000000",
      yKeys: ["y", "z"],
      domain: null,
    } satisfies YAxisPropsWithDefaults<(typeof DATA)[number], "y" | "z">,
  ] satisfies [unknown],
};

describe("transformInputData", () => {
  it("transforms data into internal data structure based on x/y keys", () => {
    const { ix, ox, y, categoryOrder } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: axes.yAxes,
    });

    expect(ix).toEqual([0, 1, 2]);
    expect(ox).toEqual([0, 250, 500]);
    expect(categoryOrder).toBe("ascending");
    expect(y.y).toEqual({
      i: [3, 7, 5],
      o: [210, 90.00000000000001, 150],
    });
    expect(y.z).toEqual({
      i: [0, 4, 10],
      o: [300, 180, 0],
    });
  });

  it("shares each y key's arrays between the points and its axis", () => {
    const { y, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: axes.yAxes,
    });

    expect(yAxes[0].yData.y!.i).toBe(y.y.i);
    expect(yAxes[0].yData.y!.o).toBe(y.y.o);
  });

  it("fills a key from the axis that lists it, whatever the key's name", () => {
    const data = DATA.map(({ x, y, z }) => ({ x, valueOf: y, z }));
    const axis = axes.yAxes[0]!;
    const { y } = transformInputData({
      data,
      xKey: "x",
      yKeys: ["valueOf", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        { ...axis, yKeys: ["valueOf"] },
        { ...axis, yKeys: ["z"] },
      ],
    });

    expect(y.valueOf.i).toEqual([3, 7, 5]);
    expect(y.z.i).toEqual([0, 4, 10]);
  });

  it("should generate scales based on output window", () => {
    const { xScale, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: axes.yAxes,
    });

    const yScale = yAxes[0].yScale;

    expect(xScale(0)).toEqual(0);
    expect(xScale(2)).toEqual(500);
    expect(yScale(0)).toEqual(300);
    expect(yScale(10)).toEqual(0);
  });

  it("should handle viewport", () => {
    const { xScale, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: axes.yAxes,
      viewport: {
        // Test both x and y viewport handling
        x: [0.5, 1.5],
        y: [2, 8],
      },
    });

    const yScale = yAxes[0].yScale;

    expect(xScale(0.5)).toEqual(0);
    expect(xScale(1.5)).toEqual(500);

    expect(yScale(2)).toEqual(300); // min maps to bottom
    expect(yScale(8)).toEqual(0); // max maps to top
  });

  it("keeps a y viewport filling the plot when the data extent is not round", () => {
    const { yAxes } = transformInputData({
      data: [
        { x: 0, y: 3 },
        { x: 1, y: 97 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      viewport: { y: [20, 80] },
    });

    const yScale = yAxes[0].yScale;
    expect(yScale(80)).toBeCloseTo(0);
    expect(yScale(20)).toBeCloseTo(300);
  });

  it("applies sided domain padding to the x scale", () => {
    const { xScale } = transformInputData<(typeof DATA)[number], "x", "y">({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      domainPadding: { left: 50, right: 100 },
    });

    expect(xScale.domain()[0]).toBeCloseTo(-0.285714, 5);
    expect(xScale.domain()[1]).toBeCloseTo(2.571429, 5);
    expect(xScale(0)).toBeCloseTo(50);
    expect(xScale(2)).toBeCloseTo(400);
  });

  it("keeps the full x scale domain when domain padding is used with a viewport", () => {
    const { xScale } = transformInputData<(typeof DATA)[number], "x", "y">({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      domainPadding: { left: 50, right: 100 },
      viewport: {
        x: [0.5, 1.5],
      },
    });

    expect(xScale.domain()).toEqual([0, 2]);
    expect(xScale(0.5)).toBeCloseTo(50);
    expect(xScale(1)).toBeCloseTo(225);
    expect(xScale(1.5)).toBeCloseTo(400);
    expect(xScale(0)).toBeCloseTo(-125);
    expect(xScale(2)).toBeCloseTo(575);
  });

  it("applies sided domain padding to the y scale", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: axes.yAxes,
      domainPadding: { top: 30, bottom: 60 },
    });

    const yScale = yAxes[0].yScale;
    expect(yScale.domain()[0]).toBeCloseTo(11.428571, 5);
    expect(yScale.domain()[1]).toBeCloseTo(-2.857143, 5);
    expect(yScale(10)).toBeCloseTo(30);
    expect(yScale(0)).toBeCloseTo(240);
  });

  it("uses explicit x and y domains for scales", () => {
    const { xScale, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      domain: { x: [-1, 3], y: [0, 10] },
    });

    expect(xScale.domain()).toEqual([-1, 3]);
    expect(xScale(0)).toBe(125);
    expect(xScale(2)).toBe(375);

    const yScale = yAxes[0].yScale;
    expect(yScale.domain()).toEqual([10, 0]);
    expect(yScale(10)).toBe(0);
    expect(yScale(0)).toBe(300);
  });

  it("uses explicit tick values to derive x and y domains", () => {
    const { xScale, yAxes, xTicksNormalized } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickValues: [-2, 4],
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        yKeys: ["y"],
        tickValues: [0, 12],
      })),
    });

    expect(xScale.domain()).toEqual([-2, 4]);
    expect(xScale(0)).toBeCloseTo(166.6667);
    expect(xTicksNormalized).toEqual([-2, 4]);

    const yScale = yAxes[0].yScale;
    expect(yScale.domain()).toEqual([12, 0]);
    expect(yScale(12)).toBe(0);
    expect(yAxes[0].yTicksNormalized).toEqual([0, 12]);
  });

  it("sorts data by xKey", () => {
    const { ix, y } = transformInputData({
      data: [
        { x: 2, y: 3 },
        { x: 0, y: 7 },
        { x: 1, y: 5 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(ix).toEqual([0, 1, 2]);
    expect(y.y.i).toEqual([7, 5, 3]);
  });

  it("preserves input order for ordinal x values", () => {
    const { ix, ox, xTicksNormalized, isNumericalData } = transformInputData({
      data: [
        { x: "beta", y: 3 },
        { x: "alpha", y: 7 },
        { x: "gamma", y: 5 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(isNumericalData).toBe(false);
    expect(ix).toEqual(["beta", "alpha", "gamma"]);
    expect(ox).toEqual([0, 250, 500]);
    expect(xTicksNormalized).toEqual([0, 1, 2]);
  });

  it("downsamples ordinal x ticks to tickCount", () => {
    const { xTicksNormalized } = transformInputData({
      data: [
        { x: "alpha", y: 3 },
        { x: "beta", y: 7 },
        { x: "gamma", y: 5 },
        { x: "delta", y: 4 },
        { x: "epsilon", y: 9 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickCount: 3,
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(xTicksNormalized).toEqual([0, 2, 4]);
  });

  it("centers a single datum by expanding equal x and y domains", () => {
    const { ox, y } = transformInputData({
      data: [{ x: 5, y: 10 }],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(ox).toEqual([250]);
    expect(y.y.o[0]).toBeCloseTo(150);
  });

  it("keeps missing y values in the transformed output without using them for scale bounds", () => {
    const { y, yAxes } = transformInputData({
      data: [
        { x: 0, y: 3 },
        { x: 1, y: null },
        { x: 2, y: 7 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(y.y.i).toEqual([3, null, 7]);
    expect(y.y.o[1]).toBeNull();
    expect(yAxes[0].yScale.domain()).toEqual([7, 3]);
  });

  it("reads an x value of another type in untyped data as its label text", () => {
    // Data from an API: typed by the caller, but one x is null.
    const data: { x: string; y: number }[] = JSON.parse(
      '[{ "x": "a", "y": 3 }, { "x": null, "y": 5 }, { "x": "c", "y": 7 }]',
    );
    const { ix } = transformInputData({
      data,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(ix).toEqual(["a", "null", "c"]);
  });

  it("reads a y value of another type in untyped data as a gap", () => {
    // Data from an API: typed by the caller, but one y is a string.
    const data: { x: number; y: number }[] = JSON.parse(
      '[{ "x": 0, "y": 3 }, { "x": 1, "y": "5" }, { "x": 2, "y": 7 }]',
    );
    const { y } = transformInputData({
      data,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(y.y.i).toEqual([3, null, 7]);
    expect(y.y.o[1]).toBeNull();
  });

  it("keeps y scales finite when every y value is missing", () => {
    const { ox, y, yAxes } = transformInputData({
      data: [
        { x: 0, y: null },
        { x: 1, y: null },
        { x: 2, y: null },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(y.y.i).toEqual([null, null, null]);
    expect(y.y.o).toEqual([null, null, null]);
    expect(ox.every(Number.isFinite)).toBe(true);
    expect(yAxes[0].yScale.domain()).toEqual([1, -1]);
    expect(yAxes[0].yScale.range().every(Number.isFinite)).toBe(true);
  });

  it("keeps log y scales finite when y values cannot define a positive domain", () => {
    const { y, yAxes } = transformInputData({
      data: [
        { x: 0, y: null },
        { x: 1, y: 0 },
        { x: 2, y: -2 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      axisScales: { yAxisScale: "log" },
    });

    const yScale = yAxes[0].yScale;
    expect(yScale.domain()).toEqual([10, 1]);
    expect(yScale(10)).toBeCloseTo(0);
    expect(yScale(1)).toBeCloseTo(300);
    expect(y.y.o).toEqual([null, null, null]);
    expect(yAxes[0].yData.y!.o).toEqual([null, null, null]);
  });

  it("treats non-positive log y values as missing points", () => {
    const { y, yAxes } = transformInputData({
      data: [
        { x: 0, y: 10 },
        { x: 1, y: 0 },
        { x: 2, y: -2 },
        { x: 3, y: null },
        { x: 4, y: 1 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      axisScales: { yAxisScale: "log" },
    });

    expect(y.y.i).toEqual([10, 0, -2, null, 1]);
    expect(Number.isFinite(y.y.o[0])).toBe(true);
    expect(y.y.o.slice(1, 4)).toEqual([null, null, null]);
    expect(Number.isFinite(y.y.o[4])).toBe(true);
    expect(yAxes[0].yData.y!.o).toEqual(y.y.o);
  });

  it("keeps single-value log y scales positive and finite", () => {
    const { y, yAxes } = transformInputData({
      data: [{ x: 0, y: 1 }],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      axisScales: { yAxisScale: "log" },
    });

    const yScale = yAxes[0].yScale;
    expect(yScale.domain()).toEqual([10, 0.1]);
    expect(Number.isFinite(y.y.o[0])).toBe(true);
  });

  it("builds separate y scales for multiple y-axis configurations", () => {
    const baseYAxis = axes.yAxes[0]!;
    const { yAxes, y } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        { ...baseYAxis, yKeys: ["y"], domain: [0, 10] },
        { ...baseYAxis, yKeys: ["z"], domain: [0, 100] },
      ],
    });

    expect(yAxes[0].yScale(10)).toBeCloseTo(0);
    expect(yAxes[1]!.yScale(100)).toBeCloseTo(0);
    expect(y.y.o).toEqual([210, 90.00000000000001, 150]);
    expect(y.z.o).toEqual([300, 288, 270]);
  });

  it("stacks y axes on the same side outward from the plot", () => {
    const baseYAxis = axes.yAxes[0]!;
    const { yAxes, xScale } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        // "10" is the widest label: 8 px.
        { ...baseYAxis, font, yKeys: ["y"], domain: [0, 10] },
        { ...baseYAxis, font, yKeys: ["z"], axisSide: "right" },
        // "100" is the widest label: 12 px, plus a 2 px offset. Its own
        // tickValues, since a secondary axis otherwise draws the first
        // axis's ticks.
        {
          ...baseYAxis,
          font,
          labelOffset: 2,
          yKeys: ["z"],
          domain: [0, 100],
          tickValues: [0, 50, 100],
        },
      ],
    });

    expect(yAxes.map(({ edge }) => edge)).toEqual([0, 0, 8]);
    expect(xScale.range()[0]).toBe(8 + 14);
  });

  it("keeps rotated x label layout finite when no x ticks are rendered", () => {
    const { ox, y, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickCount: 0,
        tickValues: [],
        labelRotate: 45,
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      labelRotate: 45,
    });

    expect(ox.every(Number.isFinite)).toBe(true);
    expect(y.y.o.every((value) => Number.isFinite(value))).toBe(true);
    expect(yAxes[0].yScale.range().every(Number.isFinite)).toBe(true);
  });

  it("maps y values with the final y scale when x labels are rotated", () => {
    const { y, yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        tickValues: [0, 1, 2],
        labelRotate: 45,
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      labelRotate: 45,
    });

    const yScale = yAxes[0].yScale;
    expect(y.y.o).toEqual(DATA.map((datum) => yScale(datum.y)));
  });

  it("renders no x ticks when tickCount is zero with explicit tick values", () => {
    const { xTicksNormalized } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickCount: 0,
        tickValues: [0, 1, 2],
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(xTicksNormalized).toEqual([]);
  });

  it("renders no y ticks when tickCount is zero with explicit tick values", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        yKeys: ["y"],
        tickCount: 0,
        tickValues: [3, 5, 7],
      })),
    });

    expect(yAxes[0].yTicksNormalized).toEqual([]);
  });

  it("downsamples explicit x tick values to tickCount", () => {
    const { xTicksNormalized } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickCount: 3,
        tickValues: [0, 1, 2, 3, 4],
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(xTicksNormalized).toEqual([0, 2, 4]);
  });

  it("reserves vertical space for multiline x labels", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        formatXLabel: () => "Day\n1",
        tickValues: [0, 1, 2],
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(276);
  });

  it("measures ordinal x labels using their formatted x values", () => {
    const { yAxes } = transformInputData({
      data: [
        { x: "first", y: 3 },
        { x: "second", y: 7 },
        { x: "third", y: 5 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        formatXLabel: (label) => (label === "second" ? "Day\nTwo\nPeak" : ""),
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(266);
  });

  it("measures ordinal x label layout from rendered ticks only", () => {
    const { yAxes } = transformInputData({
      data: [
        { x: "first", y: 3 },
        { x: "middle", y: 7 },
        { x: "last", y: 5 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        tickCount: 2,
        formatXLabel: (label) =>
          label === "middle" ? "Long\nMiddle\nLabel" : String(label),
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(286);
  });

  it("uses x-axis labelOffset when reserving x label space", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        labelOffset: 6,
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        font,
        yKeys: ["y"],
        labelOffset: 20,
      })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(278);
  });

  it("does not reserve x label space when x ticks are disabled", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        tickCount: 0,
        tickValues: [],
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        font,
        yKeys: ["y"],
        tickCount: 3,
      })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(300);
  });

  it("does not reserve x label space for empty formatted labels", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        font,
        formatXLabel: () => "",
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        font,
        yKeys: ["y"],
        tickCount: 3,
      })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(300);
  });

  it("reserves x label space using custom renderer measurement", () => {
    const measured: { value: AxisLabelValue; text: string; index: number }[] =
      [];
    const labelRenderer = {
      measure: ({ value, text, index }) => {
        measured.push({ value, text, index });
        return { width: 12, height: 24 };
      },
      render: () => null,
    } satisfies AxisLabelRenderer<AxisLabelValue>;

    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickValues: [0, 1],
        labelRenderer,
        formatXLabel: (value) => `Day ${value}`,
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(272);
    expect(measured).toEqual([
      { value: 0, text: "Day 0", index: 0 },
      { value: 1, text: "Day 1", index: 1 },
    ]);
  });

  it("reserves vertical space for an x-axis title", () => {
    const { yAxes } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: {
        ...axes.xAxis,
        tickCount: 0,
        title: {
          text: "Months",
          font,
          offset: 4,
        },
      },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
    });

    expect(yAxes[0].yScale.range()[1]).toBe(286);
  });

  it("reserves horizontal space by the widest line of multiline y labels", () => {
    const { xScale } = transformInputData<(typeof DATA)[number], "x", "y">({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        font,
        yKeys: ["y"],
        formatYLabel: () => "Long\nY",
      })),
    });

    expect(xScale(0)).toBe(16);
  });

  it("does not reserve y label space for empty formatted labels", () => {
    const { xScale } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        font,
        yKeys: ["y"],
        labelOffset: 10,
        tickCount: 3,
        tickValues: [3, 5, 7],
        formatYLabel: () => "",
      })),
    });

    expect(xScale(0)).toBe(0);
  });

  it("reserves y label space using custom renderer measurement", () => {
    const measured: { value: AxisLabelValue; text: string; index: number }[] =
      [];
    const labelRenderer = {
      measure: ({ value, text, index }) => {
        measured.push({ value, text, index });
        return { width: 30, height: 12 };
      },
      render: () => null,
    } satisfies AxisLabelRenderer<AxisLabelValue>;

    const { xScale } = transformInputData<(typeof DATA)[number], "x", "y">({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        yKeys: ["y"],
        tickValues: [3, 7],
        labelOffset: 5,
        labelRenderer,
        formatYLabel: (value) => `$${value}`,
      })),
    });

    expect(xScale(0)).toBe(35);
    expect(measured).toEqual([
      { value: 3, text: "$3", index: 0 },
      { value: 7, text: "$7", index: 1 },
    ]);
  });

  it("reserves horizontal space for a y-axis title", () => {
    const { xScale } = transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({
        ...axis,
        yKeys: ["y"],
        tickCount: 0,
        title: {
          text: "Revenue",
          font,
          offset: 6,
        },
      })),
    });

    expect(xScale(0)).toBe(16);
  });

  // TODO: Some day, test the gridOptions code.
});

describe("yAxis labelWidth", () => {
  const plotLeft = (values: number[], labelWidth?: number) =>
    transformInputData({
      data: values.map((y, x) => ({ x, y, z: 0 })),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        {
          ...axes.yAxes[0]!,
          yKeys: ["y"],
          font,
          labelWidth,
          tickLength: 6,
        },
      ],
    }).xScale.range()[0];

  it("aligns the plot left edge across label widths", () => {
    expect(plotLeft([3, 7])).not.toBe(plotLeft([3_000_000, 7_000_000]));
    expect(plotLeft([3, 7], 60)).toBe(6 + 60);
    expect(plotLeft([3_000_000, 7_000_000], 60)).toBe(6 + 60);
  });
});

// Each y axis reserves space from the ticks it draws: a secondary
// axis without tickValues draws the first axis's ticks moved onto its own
// scale, and `tickCount: 0` draws none.
describe("y axis tick lists", () => {
  const baseYAxis = axes.yAxes[0]!;
  // Labels are 4 px per character.
  const formatYLabel = (value: ValueOf<InputDatum>) =>
    String(Math.round(Number(value) * 10) / 10);
  const labelWidth = (ticks: readonly number[]) =>
    Math.max(0, ...ticks.map((tick) => formatYLabel(tick).length * 4));

  const transform = (
    secondary: Partial<
      YAxisPropsWithDefaults<(typeof DATA)[number], "y" | "z">
    >,
  ) =>
    transformInputData({
      data: DATA,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        { ...baseYAxis, font, formatYLabel, yKeys: ["y"], domain: [0, 10] },
        {
          ...baseYAxis,
          font,
          formatYLabel,
          yKeys: ["z"],
          axisSide: "right",
          domain: [0, 7],
          ...secondary,
        },
      ],
    });

  it("reserves a secondary axis's column from the ticks it draws", () => {
    const { yAxes, xScale } = transform({});
    const primary = yAxes[0];
    const secondary = yAxes[1]!;

    // The first axis's ticks, on the secondary's scale.
    primary.yTicksNormalized.forEach((tick, index) => {
      expect(secondary.yTicksNormalized[index]).toBeCloseTo(
        secondary.yScale.invert(primary.yScale(tick)),
        12,
      );
    });
    // "1.4" is wider than any of the secondary's own ticks (0..7).
    expect(labelWidth(secondary.yTicksNormalized)).toBe(12);
    expect(labelWidth(secondary.yScale.ticks(5))).toBe(4);
    expect(OUTPUT_WINDOW.xMax - xScale.range()[1]!).toBe(12);
  });

  it("gives a secondary axis's labels its ticks without float noise", () => {
    const { yAxes } = transform({});

    expect(yAxes[1]!.yTicksNormalized.map(String)).toEqual([
      "7",
      "5.6",
      "4.2",
      "2.8",
      "1.4",
      "0",
    ]);
  });

  it("draws and reserves nothing for a secondary axis with tickCount 0", () => {
    const { yAxes, xScale } = transform({ tickCount: 0, tickLength: 8 });

    expect(yAxes[1]!.yTicksNormalized).toEqual([]);
    expect(xScale.range()[1]).toBe(OUTPUT_WINDOW.xMax);
  });

  it("keeps a secondary axis's own tickValues", () => {
    const { yAxes } = transform({ tickValues: [0, 3.5, 7] });

    expect(yAxes[1]!.yTicksNormalized).toEqual([0, 3.5, 7]);
  });

  it("reserves no tick space with empty tickValues", () => {
    const plotLeft = (tickLength: number) =>
      transformInputData({
        data: DATA,
        xKey: "x",
        yKeys: ["y"],
        outputWindow: OUTPUT_WINDOW,
        xAxis: axes.xAxis,
        yAxes: [
          {
            ...baseYAxis,
            font,
            yKeys: ["y"],
            tickCount: 5,
            tickValues: [],
            tickLength,
            title: { text: "Y", font },
          },
        ],
      }).xScale.range()[0];

    expect(plotLeft(8)).toBe(plotLeft(0));
  });

  it("reserves no x tick space with empty tickValues", () => {
    const plotBottom = (tickLength: number) =>
      transformInputData({
        data: DATA,
        xKey: "x",
        yKeys: ["y"],
        outputWindow: OUTPUT_WINDOW,
        xAxis: {
          ...axes.xAxis,
          font,
          tickCount: 5,
          tickValues: [],
          tickLength,
          title: { text: "X", font },
        },
        yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      }).yAxes[0].yScale.range()[1];

    expect(plotBottom(8)).toBe(plotBottom(0));
  });
});

describe("category x label measurement", () => {
  const countingFont = () => {
    const count = { lines: 0 };
    const counted: SkFont = {
      ...font,
      getGlyphIDs: (text: string) => {
        count.lines++;
        return font.getGlyphIDs(text);
      },
    };
    return { font: counted, count };
  };
  const days = Array.from({ length: 365 }, (_, i) => `D${i + 1}`);
  const measure = (
    labels: string[],
    xFont: SkFont,
    salt: number,
    formatXLabel: (label: ValueOf<InputDatum>) => string = String,
  ) =>
    transformInputData({
      data: labels.map((x, i) => ({ x, y: ((i + salt) % 7) + 1 })),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: { ...axes.xAxis, font: xFont, formatXLabel },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      fitXTickCount: true,
    });

  it("measures a label again only when its font or text changes", () => {
    const first = countingFont();
    const linesAfter = (run: () => void) => {
      const before = first.count.lines;
      run();
      return first.count.lines - before;
    };

    expect(linesAfter(() => measure(days, first.font, 0))).toBeGreaterThan(364);
    expect(linesAfter(() => measure(days, first.font, 1))).toBe(0);
    expect(
      linesAfter(() => measure(["Day 1", ...days.slice(1)], first.font, 2)),
    ).toBe(1);
    expect(
      linesAfter(() =>
        measure(days, first.font, 3, (label) => `Day ${String(label)}`),
      ),
    ).toBeGreaterThan(364);

    const second = countingFont();
    measure(days, second.font, 4);
    expect(second.count.lines).toBeGreaterThan(364);
  });

  it("keeps one label on a long category axis before the chart has a width", () => {
    const labels = Array.from({ length: 10_000 }, (_, i) => `C${i}`);
    const { xTicksNormalized } = transformInputData({
      data: labels.map((x, i) => ({ x, y: (i % 7) + 1 })),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: { xMin: 0, xMax: 0, yMin: 0, yMax: 0 },
      xAxis: { ...axes.xAxis, font },
      yAxes: mapNonEmpty(axes.yAxes, (axis) => ({ ...axis, yKeys: ["y"] })),
      fitXTickCount: true,
    });
    expect(xTicksNormalized).toEqual([0]);
  });

  it("measures a label again once streaming adds more than the cache keeps", () => {
    const { font: xFont, count } = countingFont();
    const streamed = Array.from(
      { length: MAX_CACHED_LINE_WIDTHS + 1 },
      (_, i) => `S${i}`,
    );
    measure(streamed, xFont, 0);
    const before = count.lines;
    measure(streamed.slice(0, 2), xFont, 1);
    expect(count.lines).toBeGreaterThan(before);
  });
});

// A secondary axis whose data no round step fits still draws the first
// axis's tick heights, read through its own scale.
describe("secondary y axis with extreme data", () => {
  const transformExtreme = (zMin: number, zMax: number) => {
    const baseYAxis = axes.yAxes[0]!;
    return transformInputData({
      data: [
        { x: 0, y: 3, z: zMin },
        { x: 1, y: 7, z: zMax },
      ],
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [
        { ...baseYAxis, yKeys: ["y"] },
        { ...baseYAxis, yKeys: ["z"], axisSide: "right" },
      ],
    });
  };

  it.each([
    ["whose span overflows", -1e308, 1e308],
    ["whose step underflows", 0, 5e-324],
  ])("finishes for data %s", (_, zMin, zMax) => {
    const { yAxes } = transformExtreme(zMin, zMax);
    const secondary = yAxes[1]!;
    for (const tick of secondary.yTicksNormalized) {
      expect(Number.isFinite(tick)).toBe(true);
    }
  });
});

// A y value that is not a finite number is a gap; it does not change the
// domain the other values get.
describe("a y value that is not finite", () => {
  const transformY = (ys: number[]) =>
    transformInputData({
      data: ys.map((y, x) => ({ x, y, z: 0 })),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: axes.xAxis,
      yAxes: [{ ...axes.yAxes[0], yKeys: ["y"] }],
    });

  it.each([Number.NaN, Infinity, -Infinity])(
    "leaves the domain to the finite values when one is %s",
    (bad) => {
      const { yAxes } = transformY([100, bad, 200]);
      const { yScale, yData } = yAxes[0];
      const [top = 0, bottom = 0] = yScale.domain();

      expect(bottom).toBeLessThanOrEqual(100);
      expect(top).toBeGreaterThanOrEqual(200);
      const [o0, o1, o2] = yData.y!.o;
      expect(o1).toBeNull();
      for (const o of [o0, o2]) {
        expect(o).toBeGreaterThanOrEqual(OUTPUT_WINDOW.yMin);
        expect(o).toBeLessThanOrEqual(OUTPUT_WINDOW.yMax);
      }
    },
  );

  it("gives a series with no finite value the empty-data domain", () => {
    const { yAxes } = transformY([Number.NaN, Infinity]);

    expect(yAxes[0].yScale.domain()).toEqual([1, -1]);
  });
});
