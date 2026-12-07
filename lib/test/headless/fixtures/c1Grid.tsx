import React from "react";
import { scaleLog, scaleSqrt } from "d3-scale";
import type { SkFont } from "react-native-skia";
import { CartesianChart } from "victory-native";
import type {
  CartesianChartRenderArg,
  ChartScaleFactory,
} from "victory-native";
import type { CartesianChartDynamicOrientationProps } from "../../../src/cartesian/CartesianChart.types";

// The axis characterization grid: fixed charts whose drawn frame, grid
// lines, labels and measured label lists are recorded. Rows without a
// viewport keep their output, except log rows, whose ticks are thinned.
// Rows with a viewport tick their visible window.

export const AXIS_GRID_SIZE = { width: 300, height: 200 };
export const FRAME_COLOR = "#ff00ff";
export const X_LINE = "#00ff00";
export const X_LABEL = "#00aa00";
export const Y_LINES = ["#0000ff", "#0000fe"];
export const Y_LABELS = ["#aa0000", "#aa0001"];

/** Why a row's output may differ from the unchanged layout. */
export type AxisGridFlip =
  | "viewport"
  | "log"
  // No viewport, but the old frame was not the plot rect.
  | "degenerate";

type AnyArg = Pick<
  CartesianChartRenderArg<{ y: number }, "y">,
  "chartBounds" | "xTicks" | "yTicks"
>;
export type AxisGridCapture = (arg: AnyArg) => void;

export type AxisGridRow = {
  id: string;
  flips: AxisGridFlip[];
  orientation: "vertical" | "horizontal";
  yAxisCount: number;
  /** The x axis has explicit `tickValues`. */
  xTickValues: boolean;
  /**
   * A vertical category x axis with neither `tickCount` nor `tickValues`:
   * it measures every label and draws as many as fit.
   */
  xFitsLabels: boolean;
  chart: (font: SkFont, capture: AxisGridCapture) => React.ReactElement;
};

const DAY = 86_400_000;
const START = Date.UTC(2026, 0, 1);
const Y = [3, 7, 4, 9, 12, 8, 15, 11, 14, 18, 16];
const Z = [120, 340, 260, 410, 380, 520, 470, 610, 580, 700, 650];

const LINEAR = Y.map((y, x) => ({ x, y, z: Z[x]! }));
const LOG_X = Y.map((y, k) => ({ x: 2 ** k, y }));
const LOG_Y = Y.map((_, x) => ({ x, y: 2 ** x }));
const MONTH = Array.from({ length: 30 }, (_, i) => ({
  x: new Date(START + i * DAY),
  y: Y[i % Y.length]!,
}));
const YEAR = Array.from({ length: 365 }, (_, i) => ({
  x: new Date(START + i * DAY),
  y: Y[i % Y.length]!,
}));
const YEAR_MS = YEAR.map(({ x, y }) => ({ x: x.getTime(), y }));
const LETTERS = "abcdefghijkl".split("");
const CATEGORIES = LETTERS.map((x, i) => ({ x, y: Y[i % Y.length]! }));
const BARS = ["a", "b", "c", "d", "e", "f"].map((x, i) => ({
  x,
  s1: [12, 30, 7, 22, 15, 26][i]!,
}));

const WEEK: [number, number] = [START + 100 * DAY, START + 107 * DAY];
const sqrt: ChartScaleFactory = () => scaleSqrt();
const log2: ChartScaleFactory = () => scaleLog().base(2);

/** A row of any grid chart: x is a number, a string or a `Date`. */
type AxisGridDatum = {
  x: number | string | Date;
  y?: number;
  z?: number;
  s1?: number;
};
type AxisGridYKey = "y" | "z" | "s1";
type AxisGridChartProps = CartesianChartDynamicOrientationProps<
  AxisGridDatum,
  "x",
  AxisGridYKey
>;

type Config = {
  data: AxisGridDatum[];
  yKeys?: AxisGridYKey[];
  orientation?: "vertical" | "horizontal";
  xAxis?: AxisGridChartProps["xAxis"];
  yAxis?: NonNullable<AxisGridChartProps["yAxis"]>;
  domain?: { x?: [number, number]; y?: [number, number] };
  domainPadding?:
    | number
    | { left?: number; right?: number; top?: number; bottom?: number };
  viewport?: { x?: [number, number]; y?: [number, number] };
};

function renderChart(
  {
    data,
    yKeys = ["y"],
    orientation = "vertical",
    xAxis,
    yAxis = [{}],
    domain,
    domainPadding,
    viewport,
  }: Config,
  font: SkFont,
  capture: AxisGridCapture,
) {
  return (
    <CartesianChart
      data={data}
      xKey="x"
      yKeys={yKeys}
      orientation={orientation}
      explicitSize={AXIS_GRID_SIZE}
      headless
      domain={domain}
      domainPadding={domainPadding}
      viewport={viewport}
      frame={{ lineWidth: 1, lineColor: FRAME_COLOR }}
      xAxis={{
        font,
        lineColor: X_LINE,
        labelColor: X_LABEL,
        ...xAxis,
      }}
      yAxis={yAxis.map((axis, index) => ({
        font,
        lineColor: Y_LINES[index]!,
        labelColor: Y_LABELS[index]!,
        ...axis,
      }))}
    >
      {(arg) => {
        capture(arg);
        return null;
      }}
    </CartesianChart>
  );
}

const row = (
  id: string,
  flips: AxisGridFlip[],
  config: Config,
): AxisGridRow => ({
  id,
  flips,
  orientation: config.orientation ?? "vertical",
  yAxisCount: config.yAxis?.length ?? 1,
  xTickValues: config.xAxis?.tickValues !== undefined,
  xFitsLabels:
    (config.orientation ?? "vertical") === "vertical" &&
    typeof config.data[0]?.x === "string" &&
    config.xAxis?.tickValues === undefined &&
    config.xAxis?.tickCount === undefined,
  chart: (font, capture) => renderChart(config, font, capture),
});

const TWO_AXES: Config = {
  data: LINEAR,
  yKeys: ["y", "z"],
  yAxis: [{ yKeys: ["y"] }, { yKeys: ["z"], axisSide: "right" }],
};

export const AXIS_GRID_ROWS: AxisGridRow[] = [
  // Linear.
  row("linear", [], { data: LINEAR }),
  row("linear padding 20", [], { data: LINEAR, domainPadding: 20 }),
  row("linear padding per side", [], {
    data: LINEAR,
    domainPadding: { left: 10, right: 30, top: 15, bottom: 5 },
  }),
  // Padding wider than the plot: the scale collapses to one point, and so
  // did the old frame (a 0 x 0 rect at (159, 92)).
  row("linear padding takes the plot", ["degenerate"], {
    data: LINEAR,
    domainPadding: { left: 200, right: 200, top: 120, bottom: 120 },
  }),
  row("linear tickValues", [], {
    data: LINEAR,
    xAxis: { tickValues: [0, 2.5, 5, 7.5, 10] },
    yAxis: [{ tickValues: [0, 5, 10, 15, 20] }],
  }),
  row("linear two y axes", [], TWO_AXES),
  row("linear viewport x", ["viewport"], {
    data: LINEAR,
    viewport: { x: [2, 6] },
  }),
  row("linear viewport y", ["viewport"], {
    data: LINEAR,
    viewport: { y: [5, 12] },
  }),
  row("linear viewport x and y", ["viewport"], {
    data: LINEAR,
    viewport: { x: [2, 6], y: [5, 12] },
  }),
  row("linear viewport x and y, padding 20", ["viewport"], {
    data: LINEAR,
    domainPadding: 20,
    viewport: { x: [2, 6], y: [5, 12] },
  }),
  row("linear viewport x, tickValues", ["viewport"], {
    data: LINEAR,
    xAxis: { tickValues: [0, 2.5, 5, 7.5, 10] },
    viewport: { x: [2, 6] },
  }),
  row("linear two y axes, viewport y", ["viewport"], {
    ...TWO_AXES,
    viewport: { y: [5, 12] },
  }),

  // Log.
  row("log x", ["log"], { data: LOG_X, xAxis: { scale: "log" } }),
  row("log x viewport x", ["viewport", "log"], {
    data: LOG_X,
    xAxis: { scale: "log" },
    viewport: { x: [4, 64] },
  }),
  row("log y [1, 1024]", ["log"], { data: LOG_Y, yAxis: [{ scale: "log" }] }),
  row("log y [1, 1024] tickCount 3", ["log"], {
    data: LOG_Y,
    yAxis: [{ scale: "log", tickCount: 3 }],
  }),
  row("log y [1, 1024] base 2 factory", ["log"], {
    data: LOG_Y,
    yAxis: [{ scale: log2 }],
  }),
  row("log y viewport y", ["viewport", "log"], {
    data: LOG_Y,
    yAxis: [{ scale: "log" }],
    viewport: { y: [4, 256] },
  }),

  // Square root factories.
  row("sqrt y", [], { data: LINEAR, yAxis: [{ scale: sqrt }] }),
  row("sqrt x", [], { data: LINEAR, xAxis: { scale: sqrt } }),
  row("sqrt y viewport y", ["viewport"], {
    data: LINEAR,
    yAxis: [{ scale: sqrt }],
    viewport: { y: [4, 12] },
  }),

  // Time.
  row("utc", [], { data: MONTH, xAxis: { scale: "utc" } }),
  row("time", [], { data: MONTH, xAxis: { scale: "time" } }),
  row("utc padding 20", [], {
    data: MONTH,
    xAxis: { scale: "utc" },
    domainPadding: 20,
  }),
  row("utc viewport x", ["viewport"], {
    data: MONTH,
    xAxis: { scale: "utc" },
    viewport: { x: [START + 5 * DAY, START + 12 * DAY] },
  }),
  row("time viewport x", ["viewport"], {
    data: MONTH,
    xAxis: { scale: "time" },
    viewport: { x: [START + 5 * DAY, START + 12 * DAY] },
  }),
  // A year of daily data on a 7-day viewport.
  row("daily year utc", [], { data: YEAR, xAxis: { scale: "utc" } }),
  row("daily year utc, 7-day viewport", ["viewport"], {
    data: YEAR,
    xAxis: { scale: "utc" },
    viewport: { x: WEEK },
  }),
  row("daily year time, 7-day viewport", ["viewport"], {
    data: YEAR,
    xAxis: { scale: "time" },
    viewport: { x: WEEK },
  }),
  row("daily year linear (epoch ms), 7-day viewport", ["viewport"], {
    data: YEAR_MS,
    xAxis: { formatXLabel: (ms) => String((Number(ms) - START) / DAY) },
    viewport: { x: WEEK },
  }),

  // Categorical.
  row("categorical", [], { data: CATEGORIES }),
  row("categorical padding 20", [], { data: CATEGORIES, domainPadding: 20 }),
  row("categorical tickValues", [], {
    data: CATEGORIES,
    xAxis: { tickValues: [0, 3, 6, 9] },
  }),
  row("categorical viewport x", ["viewport"], {
    data: CATEGORIES,
    viewport: { x: [2.5, 7.5] },
  }),

  // Horizontal: x is the value axis, y the category axis.
  row("horizontal", [], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
  }),
  row("horizontal padding 20", [], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    domainPadding: 20,
  }),
  row("horizontal tickValues", [], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    xAxis: { tickValues: [0, 10, 20, 30] },
  }),
  row("horizontal sqrt value axis", [], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    xAxis: { scale: sqrt },
  }),
  row("horizontal log value axis", ["log"], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    xAxis: { scale: "log" },
    domain: { x: [1, 1000] },
  }),
  row("horizontal viewport x", ["viewport"], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    viewport: { x: [5, 20] },
  }),
  row("horizontal viewport y", ["viewport"], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    viewport: { y: [1.5, 3.5] },
  }),
  row("horizontal viewport x and y", ["viewport"], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    viewport: { x: [5, 20], y: [1.5, 3.5] },
  }),
  row("horizontal log value axis, viewport x", ["viewport", "log"], {
    data: BARS,
    yKeys: ["s1"],
    orientation: "horizontal",
    xAxis: { scale: "log" },
    domain: { x: [1, 1000] },
    viewport: { x: [3, 300] },
  }),
];

// The example's y viewport fixture: a zigzag over [3, 97] under
// `viewport.y` [20, 80], so the 80 tick sits on the plot top. At some
// heights `yScale(80)` lands a few 1e-15 px above the top.
const ZIGZAG = Array.from({ length: 25 }, (_, x) => ({
  x,
  y: 3 + (94 * ((x * 7) % 13)) / 12,
}));

export const edgeTickChart = (
  font: SkFont,
  height: number,
  capture: AxisGridCapture,
) => (
  <CartesianChart
    data={ZIGZAG}
    xKey="x"
    yKeys={["y"]}
    explicitSize={{ width: 340, height }}
    headless
    padding={{ left: 8, right: 16, top: 16, bottom: 16 }}
    viewport={{ y: [20, 80] }}
    xAxis={{ font, tickCount: 0, lineColor: X_LINE, labelColor: X_LABEL }}
    yAxis={[
      { font, tickCount: 6, lineColor: Y_LINES[0], labelColor: Y_LABELS[0] },
    ]}
  >
    {(arg) => {
      capture(arg);
      return null;
    }}
  </CartesianChart>
);
