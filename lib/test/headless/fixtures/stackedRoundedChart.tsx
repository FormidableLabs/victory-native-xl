import React from "react";
import {
  CartesianChart,
  HorizontalStackedBar,
  StackedBar,
  type RoundedCorners,
} from "victory-native";
import { type BarDatum, SERIES_COLORS } from "./barFeaturesGrid";

// A StackedBar or HorizontalStackedBar of two series (y, z) on an explicit
// value domain, every segment rounded with the same corners.

export function renderStackedRoundedChart({
  data,
  horizontal,
  valueDomain,
  roundedCorners,
  capture,
}: {
  data: BarDatum[];
  horizontal: boolean;
  valueDomain: [number, number];
  roundedCorners: RoundedCorners;
  capture: { valueScale?: (value: number) => number };
}) {
  const Mark = horizontal ? HorizontalStackedBar : StackedBar;
  return (
    <CartesianChart
      data={data}
      xKey="x"
      yKeys={["y", "z"]}
      orientation={horizontal ? "horizontal" : "vertical"}
      explicitSize={{ width: 300, height: 200 }}
      headless
      domain={horizontal ? { x: valueDomain } : { y: valueDomain }}
    >
      {({ points, chartBounds, xScale, yScale }) => {
        capture.valueScale = horizontal ? xScale : yScale;
        return (
          <Mark
            points={[points.y, points.z]}
            chartBounds={chartBounds}
            colors={SERIES_COLORS}
            barOptions={() => ({ roundedCorners })}
          />
        );
      }}
    </CartesianChart>
  );
}
