import React from "react";
import { CartesianChart, Line, Scatter } from "victory-native";

const DAY = 86_400_000;
const START = Date.UTC(2026, 2, 1);

// Irregular days on a utc scale: points sit at their dates, and the grid
// lines and tick marks fall on UTC calendar days.
const DATA = [0, 1, 2, 4, 5, 8, 9, 10, 14, 15, 16, 20].map((offset, i) => ({
  date: new Date(START + offset * DAY),
  value: [12, 15, 14, 18, 21, 19, 24, 22, 27, 25, 29, 31][i]!,
}));

const WIDTH = 400;
const HEIGHT = 250;

export const utcCartesianChart = (
  <CartesianChart
    data={DATA}
    xKey="date"
    yKeys={["value"]}
    domain={{ y: [0, 40] }}
    explicitSize={{ width: WIDTH, height: HEIGHT }}
    headless
    frame={{
      lineWidth: 1,
      lineColor: "#000000",
    }}
    xAxis={{
      scale: "utc",
      tickCount: 4,
      tickLength: 6,
      lineWidth: 1,
      lineColor: "#333333",
    }}
    yAxis={[
      {
        yKeys: ["value"],
        tickCount: 2,
        lineWidth: 1,
        lineColor: "#333333",
      },
    ]}
  >
    {({ points }) => (
      <>
        <Line points={points.value} color="#4C78A8" strokeWidth={2} />
        <Scatter points={points.value} radius={4} color="#F58518" />
      </>
    )}
  </CartesianChart>
);

export const utcCartesianSize = { width: WIDTH, height: HEIGHT };
