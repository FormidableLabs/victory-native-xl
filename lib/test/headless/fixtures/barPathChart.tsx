import React from "react";
import type { SkPath } from "react-native-skia";
import {
  CartesianChart,
  useBarPath,
  type ChartBounds,
  type PointsArray,
  type RoundedCorners,
} from "victory-native";

// One series of bars on a 0–10 value domain; the path `useBarPath` returns
// goes into `capture`.

const Probe = ({
  points,
  chartBounds,
  roundedCorners,
  capture,
}: {
  points: PointsArray;
  chartBounds: ChartBounds;
  roundedCorners: RoundedCorners;
  capture: { path?: SkPath };
}) => {
  capture.path = useBarPath(points, chartBounds, 0.2, roundedCorners).path;
  return null;
};

export function renderBarPathChart({
  values,
  roundedCorners,
  capture,
}: {
  values: number[];
  roundedCorners: RoundedCorners;
  capture: { path?: SkPath };
}) {
  return (
    <CartesianChart
      data={values.map((y, x) => ({ x, y }))}
      xKey="x"
      yKeys={["y"]}
      domain={{ y: [0, 10] }}
      explicitSize={{ width: 300, height: 200 }}
      headless
    >
      {({ points, chartBounds }) => (
        <Probe
          points={points.y}
          chartBounds={chartBounds}
          roundedCorners={roundedCorners}
          capture={capture}
        />
      )}
    </CartesianChart>
  );
}
