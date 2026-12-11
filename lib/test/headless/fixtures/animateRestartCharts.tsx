import React from "react";
import { Bar, CartesianChart, Line } from "victory-native";
import { fixedGeometryState } from "./fixedGeometryCharts";

const SIZE = { width: 300, height: 200 };

const toData = (ys: number[]) => ys.map((y, x) => ({ x, y }));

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
