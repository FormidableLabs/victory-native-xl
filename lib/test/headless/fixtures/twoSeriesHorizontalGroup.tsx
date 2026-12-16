import React from "react";
import {
  type ChartBounds,
  HorizontalBarGroup,
  type PointsArray,
} from "victory-native";

/** Two series drawn as one `HorizontalBarGroup`. */
export function TwoSeriesHorizontalGroup({
  a,
  b,
  chartBounds,
}: {
  a: PointsArray;
  b: PointsArray;
  chartBounds: ChartBounds;
}) {
  return (
    <HorizontalBarGroup
      chartBounds={chartBounds}
      betweenGroupPadding={0.3}
      withinGroupPadding={0.1}
    >
      <HorizontalBarGroup.Bar points={a} color="red" />
      <HorizontalBarGroup.Bar points={b} color="blue" />
    </HorizontalBarGroup>
  );
}
