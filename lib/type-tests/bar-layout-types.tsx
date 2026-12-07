import * as React from "react";
import {
  CartesianChart,
  getBarWidth,
  useBarWidth,
  type ChartBounds,
  type GetBarWidthArgs,
  type PointsArray,
  type UseBarWidthOptions,
} from "victory-native";

// `categoryLayout` is the only new public API of band layout. The step stays
// internal.

const DATA = [
  { day: 1, sales: 10 },
  { day: 2, sales: 12 },
];

export function AcceptsCategoryLayout() {
  return (
    <>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["sales"]}
        categoryLayout="band"
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["sales"]}
        orientation="horizontal"
        categoryLayout="point"
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

export function RejectsOtherCategoryLayouts() {
  return (
    <>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["sales"]}
        // @ts-expect-error The layouts are "point" and "band".
        categoryLayout="bands"
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["sales"]}
        // @ts-expect-error The layout is a string, not a flag.
        categoryLayout
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

declare const points: PointsArray;
declare const chartBounds: ChartBounds;

export function BarWidthOptionsAreUnchanged() {
  const options: UseBarWidthOptions = {
    points,
    chartBounds,
    innerPadding: 0.25,
    roundedCorners: { topLeft: 2 },
    customBarWidth: 10,
    barCount: 4,
  };
  const args: GetBarWidthArgs = {
    points: [points],
    chartBounds,
    innerPadding: 0.25,
    customBarWidth: 10,
    barCount: 4,
  };
  const width: number = useBarWidth(options) + getBarWidth(args);
  // @ts-expect-error The band step is internal.
  useBarWidth({ points, chartBounds, innerPadding: 0.25, step: 20 });
  // @ts-expect-error The band step is internal.
  getBarWidth({ points, chartBounds, innerPadding: 0.25, step: 20 });
  return width;
}
