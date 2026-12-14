import React from "react";
import { Bar, CartesianChart, Line, Pie, PolarChart } from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";
import { fixedGeometryState } from "./fixedGeometryCharts";

const SIZE = { width: 300, height: 200 };

export const toData = (ys: number[]) => ys.map((y, x) => ({ x, y }));

/** A red linear `Line` that animates every change over `duration` ms. */
export const animatedLineChart = (ys: number[], duration: number) => (
  <CartesianChart
    data={toData(ys)}
    xKey="x"
    yKeys={["y"]}
    domain={{ y: [0, 100] }}
    explicitSize={SIZE}
    headless
  >
    {({ points }) => (
      <Line
        points={points.y}
        color="red"
        strokeWidth={2}
        curveType="linear"
        animate={{ type: "timing", duration }}
      />
    )}
  </CartesianChart>
);

/**
 * Blue bars under `geometry: "fixed"`, which animate their numbers
 * (useAnimatedNumbers) instead of their path.
 */
export const animatedFixedBarChart = (ys: number[], duration: number) => (
  <CartesianChart
    data={toData(ys)}
    xKey="x"
    yKeys={["y"]}
    domain={{ y: [0, 100] }}
    domainPadding={{ left: 30, right: 30 }}
    explicitSize={SIZE}
    headless
    transformState={fixedGeometryState()}
    transformConfig={{ geometry: "fixed" }}
  >
    {({ points, chartBounds }) => (
      <Bar
        points={points.y}
        chartBounds={chartBounds}
        color="blue"
        animate={{ type: "timing", duration }}
      />
    )}
  </CartesianChart>
);

/**
 * `animatedFixedBarChart` with its data and transform state passed in, so a
 * re-render can keep them, and a 300 ms timing whose easing is a new function
 * on every render, as `Easing.out(Easing.cubic)` written inline is.
 */
export const easedFixedBarChart = (
  data: { x: number; y: number }[],
  transformState: ChartTransformState,
  easing: (t: number) => number = (t) => t,
) => (
  <CartesianChart
    data={data}
    xKey="x"
    yKeys={["y"]}
    domain={{ y: [0, 100] }}
    domainPadding={{ left: 30, right: 30 }}
    explicitSize={SIZE}
    headless
    transformState={transformState}
    transformConfig={{ geometry: "fixed" }}
  >
    {({ points, chartBounds }) => (
      <Bar
        points={points.y}
        chartBounds={chartBounds}
        color="blue"
        animate={{ type: "timing", duration: 300, easing: (t) => easing(t) }}
      />
    )}
  </CartesianChart>
);

/** Red pie slices, one per value. */
export const toSlices = (values: number[]) =>
  values.map((value, i) => ({ label: `s${i}`, value, color: "red" }));

/**
 * A pie whose slices animate with a 300 ms timing whose easing is a new
 * function on every render, as `Easing.out(Easing.cubic)` written inline is.
 */
export const easedPieChart = (
  data: ReturnType<typeof toSlices>,
  easing: (t: number) => number = (t) => t,
) => (
  <PolarChart
    data={data}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={{ width: 200, height: 200 }}
    headless
  >
    <Pie.Chart>
      {() => (
        <Pie.Slice
          animate={{ type: "timing", duration: 300, easing: (t) => easing(t) }}
        />
      )}
    </Pie.Chart>
  </PolarChart>
);
