import { describe, expect, it } from "vitest";
import { scaleLog } from "d3-scale";
import type {
  ChartScaleFactory,
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

// The log fallback rule: a log axis whose domain or viewport has a 0 bound
// or crosses 0 replaces only the bound that is not positive, falls back to
// [1, 10] when no bound is positive, and warns. A domain whose bounds are
// both negative is kept.

type Datum = { x: number; y: number | null };
type HDatum = { cat: string; v: number | null };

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
} satisfies YAxisPropsWithDefaults<Datum, "y">;

const OUTPUT_WINDOW = { xMin: 0, xMax: 300, yMin: 0, yMax: 300 };
const LOG_WARNING = /log scale cannot place 0 or a domain that crosses it/;

const SCALES: [string, "log" | ChartScaleFactory][] = [
  ["the log preset", "log"],
  ["a log factory", () => scaleLog()],
];

const horizontal = (
  scale: "log" | ChartScaleFactory,
  values: (number | null)[],
  options: Partial<
    Parameters<typeof transformHorizontalInputData<HDatum, "cat", "v">>[0]
  > = {},
) =>
  transformHorizontalInputData<HDatum, "cat", "v">({
    data: values.map((v, i) => ({ cat: `c${i}`, v })),
    xKey: "cat",
    yKeys: ["v"],
    outputWindow: OUTPUT_WINDOW,
    yAxes: [{ ...yAxis, yKeys: ["v"] }],
    ...options,
    xAxis: { ...xAxis, scale },
  });

const vertical = (
  scales: { x?: "log" | ChartScaleFactory; y?: "log" | ChartScaleFactory },
  data: Datum[],
  options: Partial<
    Parameters<typeof transformInputData<Datum, "x", "y">>[0]
  > = {},
) =>
  transformInputData<Datum, "x", "y">({
    data,
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    ...options,
    xAxis: { ...xAxis, scale: scales.x },
    yAxes: [{ ...yAxis, scale: scales.y }],
  });

const isInside = (value: unknown, [a, b]: number[]) =>
  typeof value === "number" &&
  value >= Math.min(a!, b!) - 1e-9 &&
  value <= Math.max(a!, b!) + 1e-9;

describe.each(SCALES)("log fallback, %s", (_name, scale) => {
  it("[0, 5, 10] on a horizontal value axis gives finite positions and ticks, and warns", () => {
    const { xScale, xRange, y, xTicksNormalized, scaleWarnings } = horizontal(
      scale,
      [0, 5, 10],
    );

    expect(xScale.domain().every((d) => d > 0)).toBe(true);
    expect(isInside(y.v!.o[1], xRange)).toBe(true);
    expect(isInside(y.v!.o[2], xRange)).toBe(true);
    expect(xTicksNormalized.length).toBeGreaterThan(0);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("[0, 5, 10] on a horizontal value axis makes the 0 datum a gap", () => {
    const { y } = horizontal(scale, [0, 5, 10]);

    expect(y.v!.o[0]).toBeNull();
  });

  it("a horizontal viewport with 0 draws and warns", () => {
    const { xRange, y, xTicksNormalized, scaleWarnings } = horizontal(
      scale,
      [1, 5, 10],
      { viewport: { x: [0, 10] } },
    );

    expect(isInside(y.v!.o[1], xRange)).toBe(true);
    expect(isInside(y.v!.o[2], xRange)).toBe(true);
    expect(xTicksNormalized.length).toBeGreaterThan(0);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a horizontal value axis with no positive bound takes [1, 10] and warns", () => {
    const { xScale, scaleWarnings } = horizontal(scale, [-5, 0]);

    expect(xScale.domain()).toEqual([1, 10]);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("[0, 5, 10] on a vertical x axis gives finite positions and ticks, and warns", () => {
    const { ox, xRange, xTicksNormalized, scaleWarnings } = vertical(
      { x: scale },
      [0, 5, 10].map((x) => ({ x, y: 1 })),
    );

    expect(isInside(ox[1], xRange)).toBe(true);
    expect(isInside(ox[2], xRange)).toBe(true);
    expect(xTicksNormalized.length).toBeGreaterThan(0);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a vertical x viewport with 0 draws and warns", () => {
    const { ox, xRange, scaleWarnings } = vertical(
      { x: scale },
      [1, 5, 10].map((x) => ({ x, y: 1 })),
      { viewport: { x: [0, 10] } },
    );

    expect(isInside(ox[1], xRange)).toBe(true);
    expect(isInside(ox[2], xRange)).toBe(true);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a y axis with 0 in the data keeps every positive value inside the plot, and warns", () => {
    const { yAxes, yRange, scaleWarnings } = vertical(
      { y: scale },
      [0, 1, 10, 100, 1000].map((y, x) => ({ x, y })),
    );
    const o = yAxes[0].yData.y!.o;

    expect(o[0]).toBeNull();
    for (const value of o.slice(1)) expect(isInside(value, yRange)).toBe(true);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a y viewport with 0 draws and warns", () => {
    const { yAxes, yRange, scaleWarnings } = vertical(
      { y: scale },
      [1, 10, 100].map((y, x) => ({ x, y })),
      { viewport: { y: [0, 100] } },
    );
    const o = yAxes[0].yData.y!.o;

    expect(isInside(o[1], yRange)).toBe(true);
    expect(isInside(o[2], yRange)).toBe(true);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a y axis keeps a domain whose bounds are both negative, as a horizontal value axis does", () => {
    const { yAxes, yRange, scaleWarnings } = vertical(
      { y: scale },
      [-900, -40, -2].map((y, x) => ({ x, y })),
      { domain: { y: [-1000, -1] } },
    );

    expect(yAxes[0].yScale.domain()).toEqual([-1, -1000]);
    for (const value of yAxes[0].yData.y!.o) {
      expect(isInside(value, yRange)).toBe(true);
    }
    expect(scaleWarnings).toEqual([]);
  });

  it("a y axis with no positive bound takes [1, 10] and warns", () => {
    const { yAxes, scaleWarnings } = vertical(
      { y: scale },
      [-5, 0].map((y, x) => ({ x, y })),
    );

    expect(yAxes[0].yScale.domain()).toEqual([10, 1]);
    expect(scaleWarnings).toEqual([expect.stringMatching(LOG_WARNING)]);
  });

  it("a single negative x near 0 keeps its sign and draws inside the plot", () => {
    const { xScale, ox, scaleWarnings } = vertical({ x: scale }, [
      { x: -0.5, y: 1 },
    ]);

    expect(xScale.domain()).toEqual([-5, -0.05]);
    expect(ox[0]).toBeCloseTo(150, 9);
    expect(scaleWarnings).toEqual([]);
  });

  it("a single negative value on a horizontal value axis keeps its sign", () => {
    const { xScale, y, scaleWarnings } = horizontal(scale, [-0.5, -0.5]);

    expect(xScale.domain()).toEqual([-5, -0.05]);
    expect(y.v!.o[0]).toBeCloseTo(150, 9);
    expect(scaleWarnings).toEqual([]);
  });

  it.each([-1e-307, 1e-307, -1e308, 1e308])(
    "a single x of %s keeps a domain of its sign and draws inside the plot",
    (value) => {
      const { xScale, ox } = vertical({ x: scale }, [{ x: value, y: 1 }]);
      const domain = xScale.domain();

      expect(domain.every((end) => Number.isFinite(end))).toBe(true);
      expect(domain.every((end) => Math.sign(end) === Math.sign(value))).toBe(
        true,
      );
      expect(isInside(ox[0], [0, 300])).toBe(true);
    },
  );

  it.each([-1e-307, 1e-307, -1e308, 1e308])(
    "a single value of %s on a horizontal value axis draws inside the plot",
    (value) => {
      const { xScale, y } = horizontal(scale, [value]);
      const domain = xScale.domain();

      expect(domain.every((end) => Number.isFinite(end))).toBe(true);
      expect(domain.every((end) => Math.sign(end) === Math.sign(value))).toBe(
        true,
      );
      expect(isInside(y.v!.o[0], [0, 300])).toBe(true);
    },
  );

  it.each([-1e-307, 1e-307, -1e308, 1e308, -1.5e308, 1.7e308])(
    "a constant y of %s keeps a domain of its sign and draws inside the plot",
    (value) => {
      const { yAxes, y } = vertical({ y: scale }, [
        { x: 0, y: value },
        { x: 1, y: value },
      ]);
      const domain = yAxes[0].yScale.domain();

      expect(domain.every((end) => Number.isFinite(end))).toBe(true);
      expect(domain.every((end) => Math.sign(end) === Math.sign(value))).toBe(
        true,
      );
      expect(isInside(y.y!.o[0], [0, 300])).toBe(true);
    },
  );

  it("a constant negative y series runs the same way as a changing one", () => {
    const domainOf = (ys: number[]) =>
      vertical(
        { y: scale },
        ys.map((y, x) => ({ x, y })),
      ).yAxes[0].yScale.domain();
    const [constantTop = 0, constantBottom = 0] = domainOf([-10, -10]);
    const [changingTop = 0, changingBottom = 0] = domainOf([-10, -20]);

    expect([constantTop, constantBottom]).toEqual([-1, -100]);
    expect(Math.sign(constantTop - constantBottom)).toBe(
      Math.sign(changingTop - changingBottom),
    );
  });
});
