import { describe, expect, it, vi } from "vitest";
import { scaleLinear, scaleLog, scaleSymlog } from "d3-scale";
import type {
  AxisLabelValue,
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import {
  downsampleTicks,
  getDomainFromTicks,
} from "../../../utils/tickHelpers";
import { getTouchDomainEndpoints } from "../press/getTouchDomainValue";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

const OUTPUT_WINDOW = { xMin: 0, xMax: 500, yMin: 0, yMax: 300 };

const xAxis = {
  lineColor: "hsla(0, 0%, 0%, 0.25)",
  lineWidth: 0.5,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "bottom",
  yAxisSide: "left",
  labelPosition: "outset",
  formatXLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
} satisfies XAxisPropsWithDefaults<never, never>;

const yAxis = {
  lineColor: "hsla(0, 0%, 0%, 0.25)",
  lineWidth: 0.5,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "left",
  labelPosition: "outset",
  formatYLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
  yKeys: [],
  domain: null,
} satisfies YAxisPropsWithDefaults<never, never>;

const yAxisFor = <YK extends string>(
  yKeys: YK[],
  extra: Partial<YAxisPropsWithDefaults<never, never>> = {},
) => ({ ...yAxis, yKeys, ...extra });

const JAN_1 = new Date(Date.UTC(2026, 0, 1));
const JAN_2 = new Date(Date.UTC(2026, 0, 2));
const JAN_11 = new Date(Date.UTC(2026, 0, 11));
const DATE_DATA = [
  { x: JAN_1, y: 1 },
  { x: JAN_2, y: 2 },
  { x: JAN_11, y: 3 },
];

const transformDates = (
  data: { x: Date; y: number }[] = DATE_DATA,
  formatXLabel: (label: AxisLabelValue) => string = xAxis.formatXLabel,
) =>
  transformInputData({
    data,
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    xAxis: { ...xAxis, formatXLabel },
    yAxes: [yAxisFor(["y"])],
  });

describe("a Date x column without a time scale (characterization)", () => {
  it("is categorical with index spacing", () => {
    const { isNumericalData, ox } = transformDates();

    expect(isNumericalData).toBe(false);
    // Jan 1, 2 and 11 sit at equal steps, not at their times.
    expect(ox).toEqual([0, 250, 500]);
  });

  it("keeps input order", () => {
    const { ix } = transformDates([
      { x: JAN_11, y: 3 },
      { x: JAN_1, y: 1 },
    ]);

    expect(ix).toEqual([JAN_11.getTime(), JAN_1.getTime()]);
  });

  it("holds epoch ms in tData.ix (was the Dates themselves)", () => {
    const { ix } = transformDates();

    // PointsArray.xValue is read from ix (CartesianChart's points memo), and
    // press state x from ix too, so both hold ms.
    expect(ix).toEqual(DATE_DATA.map(({ x }) => x.getTime()));
  });

  it("passes the Date to formatXLabel", () => {
    const formatXLabel = vi.fn((label: unknown) => String(label));
    transformDates(DATE_DATA, formatXLabel);

    expect(formatXLabel).toHaveBeenCalled();
    formatXLabel.mock.calls.forEach(([label]) => {
      expect(label).toBeInstanceOf(Date);
    });
  });
});

describe("axisOptions.axisScales (characterization)", () => {
  const NUMERIC = [
    { x: 1, y: 1, z: 10 },
    { x: 10, y: 10, z: 100 },
    { x: 100, y: 100, z: 1000 },
  ];

  it("makes x log on a vertical chart", () => {
    const { xScale, ox } = transformInputData({
      data: NUMERIC,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["y"])],
      axisScales: { xAxisScale: "log" },
    });

    expect("base" in xScale).toBe(true);
    expect(ox).toEqual([0, 250, 500]);
  });

  it("makes every y axis log on a vertical chart", () => {
    const { yAxes } = transformInputData({
      data: NUMERIC,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["y"]), yAxisFor(["z"], { axisSide: "right" })],
      axisScales: { yAxisScale: "log" },
    });

    expect(yAxes).toHaveLength(2);
    yAxes.forEach(({ yScale }) => expect("base" in yScale).toBe(true));
  });

  it("keeps both axes linear by default", () => {
    const { xScale, yAxes } = transformInputData({
      data: NUMERIC,
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["y"])],
    });

    expect("base" in xScale).toBe(false);
    expect("base" in yAxes[0].yScale).toBe(false);
  });

  it("makes the value axis (x) log on a horizontal chart", () => {
    const { xScale } = transformHorizontalInputData({
      data: [
        { c: "a", v: 1 },
        { c: "b", v: 100 },
      ],
      xKey: "c",
      yKeys: ["v"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["v"])],
      axisScales: { xAxisScale: "log" },
    });

    expect("base" in xScale).toBe(true);
  });

  it("ignores yAxisScale on a horizontal chart (the category axis)", () => {
    const { yAxes } = transformHorizontalInputData({
      data: [
        { c: "a", v: 1 },
        { c: "b", v: 100 },
      ],
      xKey: "c",
      yKeys: ["v"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["v"])],
      axisScales: { yAxisScale: "log" },
    });

    expect("base" in yAxes[0].yScale).toBe(false);
  });
});

describe("per-axis scale types (xAxis.scale, yAxis[i].scale)", () => {
  const NUMERIC = [
    { x: 1, y: 1, z: 10 },
    { x: 10, y: 10, z: 100 },
    { x: 100, y: 100, z: 1000 },
  ];
  const transformNumeric = ({
    xScale,
    yScales = [],
    axisScales,
  }: {
    xScale?: "linear" | "log";
    yScales?: ("linear" | "log" | undefined)[];
    axisScales?: {
      xAxisScale?: "linear" | "log";
      yAxisScale?: "linear" | "log";
    };
  }) =>
    transformInputData({
      data: NUMERIC,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      xAxis: { ...xAxis, scale: xScale },
      yAxes: [
        yAxisFor(["y"], { scale: yScales[0] }),
        yAxisFor(["z"], { axisSide: "right", scale: yScales[1] }),
      ],
      axisScales,
    });

  it("makes x log with xAxis.scale", () => {
    const { xScale, xScaleType, ox } = transformNumeric({ xScale: "log" });

    expect("base" in xScale).toBe(true);
    expect(xScaleType).toEqual({ kind: "log" });
    expect(ox).toEqual([0, 250, 500]);
  });

  it("gives each y axis its own type", () => {
    const { yAxes } = transformNumeric({ yScales: [undefined, "log"] });

    expect("base" in yAxes[0].yScale).toBe(false);
    expect("base" in yAxes[1]!.yScale).toBe(true);
    expect(yAxes.map(({ scaleType }) => scaleType)).toEqual([
      { kind: "linear" },
      { kind: "log" },
    ]);
  });

  it("takes precedence over axisOptions.axisScales on x", () => {
    const { xScaleType } = transformNumeric({
      xScale: "linear",
      axisScales: { xAxisScale: "log" },
    });

    expect(xScaleType).toEqual({ kind: "linear" });
  });

  it("takes precedence over yAxisScale per axis; axes without scale keep it", () => {
    const { yAxes } = transformNumeric({
      yScales: ["linear", undefined],
      axisScales: { yAxisScale: "log" },
    });

    expect(yAxes.map(({ scaleType }) => scaleType)).toEqual([
      { kind: "linear" },
      { kind: "log" },
    ]);
    expect("base" in yAxes[1]!.yScale).toBe(true);
  });

  it("drops non-positive values from a log y axis set per axis", () => {
    const { y } = transformInputData({
      data: [
        { x: 1, y: -1 },
        { x: 2, y: 10 },
      ],
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [yAxisFor(["y"], { scale: "log" })],
    });

    expect(y.y.o[0]).toBeNull();
    expect(typeof y.y.o[1]).toBe("number");
  });

  describe("on a horizontal chart", () => {
    const transformCategories = (
      xScale?: "linear" | "log",
      yScale?: "linear" | "log",
    ) =>
      transformHorizontalInputData({
        data: [
          { c: "a", v: 1 },
          { c: "b", v: 100 },
        ],
        xKey: "c",
        yKeys: ["v"],
        outputWindow: OUTPUT_WINDOW,
        xAxis: { ...xAxis, scale: xScale },
        yAxes: [yAxisFor(["v"], { scale: yScale })],
      });

    it("makes the value axis (x) log with xAxis.scale", () => {
      const { xScale, xScaleType } = transformCategories("log");

      expect("base" in xScale).toBe(true);
      expect(xScaleType).toEqual({ kind: "log" });
    });

    it("keeps the category axis linear whatever yAxis[i].scale says", () => {
      const { yAxes } = transformCategories(undefined, "log");

      expect("base" in yAxes[0].yScale).toBe(false);
    });
  });
});

describe("getTouchDomainEndpoints", () => {
  it("takes the resolved scale type instead of detecting a base accessor", () => {
    const log = scaleLog().domain([1, 100]).range([0, 10]);
    const symlog = scaleSymlog().domain([1, 100]).range([0, 10]);

    expect(getTouchDomainEndpoints(log, { kind: "log" }).type).toBe("log");
    expect(getTouchDomainEndpoints(symlog, { kind: "linear" }).type).toBe(
      "linear",
    );
    expect(
      getTouchDomainEndpoints(scaleLinear().domain([1, 100]), {
        kind: "linear",
      }).type,
    ).toBe("linear");
    // The type comes from the descriptor, not from the scale object.
    expect(getTouchDomainEndpoints(log, { kind: "linear" }).type).toBe(
      "linear",
    );
  });
});

describe("Date tickValues (characterization)", () => {
  it("pass downsampleTicks unchanged", () => {
    const ticks = [JAN_1, JAN_2, JAN_11];

    // @ts-expect-error Date ticks, which the type does not allow
    expect(downsampleTicks(ticks, 5)).toBe(ticks);
    // @ts-expect-error Date ticks, which the type does not allow
    expect(downsampleTicks(ticks, 2)).toEqual([JAN_1, JAN_11]);
  });

  it("give a domain in epoch ms", () => {
    // @ts-expect-error Date ticks, which the type does not allow
    expect(getDomainFromTicks([JAN_2, JAN_1, JAN_11])).toEqual([
      JAN_1.getTime(),
      JAN_11.getTime(),
    ]);
  });
});
