import React from "react";
import { BarGroup, CartesianChart } from "victory-native";

// A `BarGroup.Bar` rendered straight in the chart, with no group around it.

export const GROUP_BAR_ALONE_COLOR = "#123456";

export function renderGroupBarAlone() {
  return (
    <CartesianChart
      data={[
        { x: 0, y: 2 },
        { x: 1, y: 5 },
      ]}
      xKey="x"
      yKeys={["y"]}
      explicitSize={{ width: 300, height: 200 }}
      headless
    >
      {({ points }) => (
        <BarGroup.Bar points={points.y} color={GROUP_BAR_ALONE_COLOR} />
      )}
    </CartesianChart>
  );
}
