import React from "react";
import type { SkFont } from "react-native-skia";
import { Bar, CartesianChart, HorizontalBar } from "victory-native";

// The label context chart: one series with labels and a formatter, on any x column.

export type BarDatum = { x: string | number | Date; y: number | null };

export function renderLabelContextChart(
  mark: "Bar" | "HorizontalBar",
  data: BarDatum[],
  font: SkFont,
  formatLabel: (...args: unknown[]) => string,
) {
  const horizontal = mark === "HorizontalBar";
  const labels = {
    position: horizontal ? "right" : "top",
    font,
    formatLabel,
  } as const;
  return (
    <CartesianChart
      data={data}
      xKey="x"
      yKeys={["y"]}
      orientation={horizontal ? "horizontal" : "vertical"}
      explicitSize={{ width: 300, height: 200 }}
      headless
    >
      {({ points, chartBounds }) =>
        horizontal ? (
          <HorizontalBar
            points={points.y}
            chartBounds={chartBounds}
            labels={labels}
          />
        ) : (
          <Bar points={points.y} chartBounds={chartBounds} labels={labels} />
        )
      }
    </CartesianChart>
  );
}
