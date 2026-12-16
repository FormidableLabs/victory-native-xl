import React from "react";
import type { SkFont } from "react-native-skia";
import {
  Bar,
  BarGroup,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
} from "victory-native";
import type {
  ChartBounds,
  ChartScaleFactory,
  PointsArray,
} from "victory-native";

// The bar features characterization grid: Bar, HorizontalBar, BarGroup
// and HorizontalBarGroup over fixed data with positive, negative, zero and
// null values, with and without rounded corners and labels, in point and
// band layout, and on a log value axis. With none of the baseline, label
// context, range or minBarLength props set these never change, except the
// log rows, which draw from the plot edge.

export const BAR_FEATURES_SIZE = { width: 300, height: 200 };
export const SERIES_COLORS = ["#ff0000", "#0000ff"];
export const LABEL_COLORS = ["#aa0000", "#0000aa"];

export const BAR_MARKS = [
  "Bar",
  "HorizontalBar",
  "BarGroup",
  "HorizontalBarGroup",
] as const;
export type BarMark = (typeof BAR_MARKS)[number];

export type BarDatum = { x: string; y: number | null; z: number | null };

export const rows = (y: (number | null)[], z: (number | null)[]): BarDatum[] =>
  y.map((value, i) => ({
    x: String.fromCharCode(97 + i),
    y: value,
    z: z[i] ?? null,
  }));

export const BAR_DATA = {
  positive: rows([5, 8, 3, 9], [6, 2, 7, 4]),
  mixed: rows([12, -7, 0, null, 25, -18], [5, 9, -3, 14, null, 0]),
  // Values for a log value axis (all positive).
  log: rows([3, 40, 700, 12], [8, 150, 90, 2000]),
  // On a log value axis, the first row's upper end cannot be placed.
  logUnplacedUpper: rows([-1, 40], [2, 8]),
} as const;
export type BarDataId = keyof typeof BAR_DATA;

export const ROUNDED = {
  topLeft: 4,
  topRight: 4,
  bottomLeft: 2,
  bottomRight: 2,
};

export type BarLabelPositionOption = "top" | "bottom" | "left" | "right";

export type BarFeaturesOptions = {
  categoryLayout?: "point" | "band";
  rounded?: boolean;
  /** Labels on Bar/HorizontalBar, at this position. */
  labels?: BarLabelPositionOption;
  /** Label formatter (one argument). */
  formatLabel?: (value: unknown, context?: unknown) => string;
  /** A log value axis (y on vertical charts, x on horizontal ones). */
  logValueAxis?: boolean;
  /** Extra props for the mark. */
  markProps?: Record<string, unknown>;
  /** Extra props for each group child, by child index. */
  childProps?: Record<string, unknown>[];
  /** Passes this series as `lowerPoints` (Bar/HorizontalBar). */
  lowerKey?: "z";
  /** Passes only the first this-many `lowerPoints`. */
  lowerSlice?: number;
  /** The value axis's `domain` (y on vertical charts, x on horizontal ones). */
  valueDomain?: [number, number];
  /** A scale factory for the value axis (instead of `logValueAxis`). */
  valueScaleFactory?: ChartScaleFactory;
};

export type BarFeaturesCapture = {
  chartBounds?: ChartBounds;
  /** Value-axis pixel of each datum of the first series. */
  valuePx?: (number | null)[];
  /** Category-axis pixel of each datum of the first series. */
  categoryPx?: number[];
  /** The value scale at 0, and at the value-axis domain ends. */
  valueScale?: { zero: number; domain: number[]; range: number[] };
};

const isHorizontalMark = (mark: BarMark) => mark.startsWith("Horizontal");

function MarkUnderTest({
  mark,
  points,
  chartBounds,
  options,
  font,
}: {
  mark: BarMark;
  points: { y: PointsArray; z: PointsArray };
  chartBounds: ChartBounds;
  options: BarFeaturesOptions;
  font: SkFont;
}) {
  const roundedCorners = options.rounded ? ROUNDED : undefined;
  const labels = options.labels
    ? {
        position: options.labels,
        font,
        color: LABEL_COLORS[0],
        ...(options.formatLabel ? { formatLabel: options.formatLabel } : {}),
      }
    : undefined;
  const extra = options.markProps ?? {};
  const lower: Record<string, unknown> = options.lowerKey
    ? { lowerPoints: points.z.slice(0, options.lowerSlice) }
    : {};
  switch (mark) {
    case "Bar":
      return (
        <Bar
          points={points.y}
          chartBounds={chartBounds}
          color={SERIES_COLORS[0]}
          roundedCorners={roundedCorners}
          labels={labels}
          {...lower}
          {...extra}
        />
      );
    case "HorizontalBar":
      return (
        <HorizontalBar
          points={points.y}
          chartBounds={chartBounds}
          color={SERIES_COLORS[0]}
          roundedCorners={roundedCorners}
          labels={labels}
          {...lower}
          {...extra}
        />
      );
    case "BarGroup":
      return (
        <BarGroup
          chartBounds={chartBounds}
          roundedCorners={roundedCorners}
          {...extra}
        >
          <BarGroup.Bar
            points={points.y}
            color={SERIES_COLORS[0]}
            {...(options.childProps?.[0] ?? {})}
          />
          <BarGroup.Bar
            points={points.z}
            color={SERIES_COLORS[1]}
            {...(options.childProps?.[1] ?? {})}
          />
        </BarGroup>
      );
    case "HorizontalBarGroup":
      return (
        <HorizontalBarGroup
          chartBounds={chartBounds}
          roundedCorners={roundedCorners}
          {...extra}
        >
          <HorizontalBarGroup.Bar
            points={points.y}
            color={SERIES_COLORS[0]}
            {...(options.childProps?.[0] ?? {})}
          />
          <HorizontalBarGroup.Bar
            points={points.z}
            color={SERIES_COLORS[1]}
            {...(options.childProps?.[1] ?? {})}
          />
        </HorizontalBarGroup>
      );
  }
}

export function renderBarFeaturesChart(
  mark: BarMark,
  data: BarDatum[],
  options: BarFeaturesOptions,
  capture: BarFeaturesCapture,
  font: SkFont,
) {
  const horizontal = isHorizontalMark(mark);
  const log = options.logValueAxis === true;
  const valueAxisScale = options.valueScaleFactory ?? (log ? "log" : undefined);
  return (
    <CartesianChart
      data={data}
      xKey="x"
      yKeys={["y", "z"]}
      orientation={horizontal ? "horizontal" : "vertical"}
      explicitSize={BAR_FEATURES_SIZE}
      headless
      categoryLayout={options.categoryLayout}
      xAxis={
        valueAxisScale && horizontal ? { scale: valueAxisScale } : undefined
      }
      yAxis={
        valueAxisScale && !horizontal ? [{ scale: valueAxisScale }] : undefined
      }
      domain={
        options.valueDomain
          ? horizontal
            ? { x: options.valueDomain }
            : { y: options.valueDomain }
          : undefined
      }
    >
      {({ points, chartBounds, xScale, yScale }) => {
        const valueScale = horizontal ? xScale : yScale;
        capture.chartBounds = chartBounds;
        capture.valuePx = points.y.map((p) => {
          const value = horizontal ? p.x : p.y;
          return typeof value === "number" ? value : null;
        });
        capture.categoryPx = points.y.map((p) =>
          Number(horizontal ? p.y : p.x),
        );
        capture.valueScale = {
          zero: valueScale(0),
          domain: valueScale.domain().map(Number),
          range: valueScale.range(),
        };
        return (
          <MarkUnderTest
            mark={mark}
            points={points}
            chartBounds={chartBounds}
            options={options}
            font={font}
          />
        );
      }}
    </CartesianChart>
  );
}
