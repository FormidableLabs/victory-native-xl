import React from "react";
import {
  Bar,
  BarGroup,
  Candlestick,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
  HorizontalStackedBar,
  StackedBar,
  useBarWidth,
} from "victory-native";
import type { ChartBounds, PointsArray } from "victory-native";

// The bar grid: every bar-like mark over fixed data, with its paths and
// the useBarWidth thickness. In point mode (the default) these never
// change.

export const BAR_GRID_SIZE = { width: 300, height: 200 };
export const BAR_COLORS = ["#ff0000", "#0000ff"];
export const CANDLE_COLORS = {
  positive: "#00ff01",
  negative: "#ff0001",
  neutral: "#555555",
};

export const MARKS = [
  "Bar",
  "HorizontalBar",
  "StackedBar",
  "HorizontalStackedBar",
  "BarGroup",
  "HorizontalBarGroup",
  "Candlestick",
] as const;
export type Mark = (typeof MARKS)[number];

export type BarGridCapture = {
  chartBounds?: ChartBounds;
  xDomain?: number[];
  yDomain?: number[];
  /** `[x, y]` of each point of the first key. */
  points?: number[][];
  barWidth?: number;
  barSize?: { barWidth: number; groupWidth: number; gapWidth: number };
};

export type Datum = {
  x: string | number;
  y: number;
  z: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

const VALUES = [5, 8, 3, 9, 6, 7, 4, 10, 2, 8, 6, 9];
export const datum = (x: string | number, i: number): Datum => {
  const value = VALUES[i % VALUES.length]!;
  const next = VALUES[(i + 1) % VALUES.length]!;
  return {
    x,
    y: value,
    z: next,
    open: value,
    close: next,
    high: Math.max(value, next) + 2,
    low: Math.min(value, next) - 1,
  };
};
export const categorical = (n: number) =>
  Array.from({ length: n }, (_, i) => datum(String.fromCharCode(97 + i), i));
export const uniform = (n: number) =>
  Array.from({ length: n }, (_, i) => datum(10 + 10 * i, i));
const NON_UNIFORM = [0, 1, 3, 7].map(datum);

/** The keys a mark draws: every key but `x`. */
type BarGridYKey = Exclude<keyof Datum, "x">;

export type BarGridData = { id: string; data: Datum[] };
export const BAR_GRID_DATA: BarGridData[] = [
  ...[1, 2, 3, 12].map((n) => ({
    id: `categorical n=${n}`,
    data: categorical(n),
  })),
  ...[1, 2, 3, 12].map((n) => ({ id: `uniform n=${n}`, data: uniform(n) })),
  { id: "non-uniform n=4", data: NON_UNIFORM },
];

export type BarGridOptions = {
  barWidth?: number;
  barCount?: number;
  viewport?: boolean;
  /** Padding inside the band or point slot; the mark's default if unset. */
  innerPadding?: number;
  categoryLayout?: "point" | "band";
  /** An explicit `domain.x`. */
  domainX?: [number, number];
  /** `xAxis.scale`; no `xAxis` prop if unset. */
  xScale?: "log";
};

/** The middle half of the category axis, in its domain units. */
export const getViewport = (
  data: Datum[],
  horizontal: boolean,
): [number, number] => {
  const values = data.map(({ x }, i) =>
    horizontal || typeof x !== "number" ? i : x,
  );
  const first = values[0]!;
  const span = values[values.length - 1]! - first;
  return [first + span * 0.25, first + span * 0.75];
};

const isHorizontal = (mark: Mark) => mark.startsWith("Horizontal");

function BarWidthProbe({
  points,
  chartBounds,
  options,
  capture,
}: {
  points: PointsArray;
  chartBounds: ChartBounds;
  options: BarGridOptions;
  capture: BarGridCapture;
}) {
  capture.barWidth = useBarWidth({
    points,
    chartBounds,
    innerPadding: options.innerPadding ?? 0.25,
    customBarWidth: options.barWidth,
    barCount: options.barCount,
  });
  return null;
}

function MarkUnderTest({
  mark,
  points,
  chartBounds,
  options,
  capture,
}: {
  mark: Mark;
  points: Record<BarGridYKey, PointsArray>;
  chartBounds: ChartBounds;
  options: BarGridOptions;
  capture: BarGridCapture;
}) {
  const sizing = {
    barWidth: options.barWidth,
    barCount: options.barCount,
    ...(options.innerPadding === undefined
      ? {}
      : { innerPadding: options.innerPadding }),
  };
  const onBarSizeChange = (size: BarGridCapture["barSize"]) => {
    capture.barSize = size;
  };
  switch (mark) {
    case "Bar":
      return (
        <Bar
          points={points.y}
          chartBounds={chartBounds}
          color={BAR_COLORS[0]}
          {...sizing}
        />
      );
    case "HorizontalBar":
      return (
        <HorizontalBar
          points={points.y}
          chartBounds={chartBounds}
          color={BAR_COLORS[0]}
          {...sizing}
        />
      );
    case "StackedBar":
      return (
        <StackedBar
          points={[points.y, points.z]}
          chartBounds={chartBounds}
          colors={BAR_COLORS}
          {...sizing}
        />
      );
    case "HorizontalStackedBar":
      return (
        <HorizontalStackedBar
          points={[points.y, points.z]}
          chartBounds={chartBounds}
          colors={BAR_COLORS}
          {...sizing}
        />
      );
    case "BarGroup":
      return (
        <BarGroup
          chartBounds={chartBounds}
          barWidth={options.barWidth}
          barCount={options.barCount}
          onBarSizeChange={onBarSizeChange}
        >
          <BarGroup.Bar points={points.y} color={BAR_COLORS[0]} />
          <BarGroup.Bar points={points.z} color={BAR_COLORS[1]} />
        </BarGroup>
      );
    case "HorizontalBarGroup":
      return (
        <HorizontalBarGroup
          chartBounds={chartBounds}
          barWidth={options.barWidth}
          barCount={options.barCount}
          onBarSizeChange={onBarSizeChange}
        >
          <HorizontalBarGroup.Bar points={points.y} color={BAR_COLORS[0]} />
          <HorizontalBarGroup.Bar points={points.z} color={BAR_COLORS[1]} />
        </HorizontalBarGroup>
      );
    case "Candlestick":
      return (
        <Candlestick
          openPoints={points.open}
          highPoints={points.high}
          lowPoints={points.low}
          closePoints={points.close}
          chartBounds={chartBounds}
          candleWidth={options.barWidth}
          candleCount={options.barCount}
          candleColors={CANDLE_COLORS}
        />
      );
  }
}

export const renderBarGridChart = (
  mark: Mark,
  data: Datum[],
  options: BarGridOptions,
  capture: BarGridCapture,
) => {
  const horizontal = isHorizontal(mark);
  const viewport = options.viewport
    ? horizontal
      ? { y: getViewport(data, true) }
      : { x: getViewport(data, false) }
    : undefined;
  const yKeys =
    mark === "Candlestick"
      ? (["open", "high", "low", "close"] as const)
      : (["y", "z"] as const);
  return (
    <CartesianChart
      data={data}
      xKey="x"
      yKeys={[...yKeys]}
      orientation={horizontal ? "horizontal" : "vertical"}
      explicitSize={BAR_GRID_SIZE}
      headless
      viewport={viewport}
      categoryLayout={options.categoryLayout}
      {...(options.domainX && { domain: { x: options.domainX } })}
      {...(options.xScale && { xAxis: { scale: options.xScale } })}
    >
      {({ points, chartBounds, xScale, yScale }) => {
        const all: Record<BarGridYKey, PointsArray> = points;
        capture.chartBounds = chartBounds;
        capture.xDomain = xScale.domain();
        capture.yDomain = yScale.domain();
        capture.points = all[yKeys[0]].map(({ x, y }) => [x, y ?? NaN]);
        return (
          <>
            <BarWidthProbe
              points={all[yKeys[0]]}
              chartBounds={chartBounds}
              options={options}
              capture={capture}
            />
            <MarkUnderTest
              mark={mark}
              points={all}
              chartBounds={chartBounds}
              options={options}
              capture={capture}
            />
          </>
        );
      }}
    </CartesianChart>
  );
};
