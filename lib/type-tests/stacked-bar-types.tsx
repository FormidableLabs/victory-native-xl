import * as React from "react";
import { Group } from "react-native-skia";
import {
  HorizontalStackedBar,
  StackedBar,
  type ChartBounds,
  type PointsArray,
} from "victory-native";

const POINTS: PointsArray[] = [];
const CHART_BOUNDS: ChartBounds = { left: 0, right: 100, top: 0, bottom: 100 };

// Per-segment children go through `barOptions`; children of a stacked bar
// never drew.
export function StackedBarRejectsChildren() {
  return (
    // @ts-expect-error StackedBar takes no children.
    <StackedBar points={POINTS} chartBounds={CHART_BOUNDS}>
      <Group />
    </StackedBar>
  );
}

export function HorizontalStackedBarRejectsChildren() {
  return (
    // @ts-expect-error HorizontalStackedBar takes no children.
    <HorizontalStackedBar points={POINTS} chartBounds={CHART_BOUNDS}>
      <Group />
    </HorizontalStackedBar>
  );
}

export function StackedBarSegmentChildren() {
  return (
    <>
      <StackedBar
        points={POINTS}
        chartBounds={CHART_BOUNDS}
        barOptions={() => ({ children: <Group /> })}
      />
      <HorizontalStackedBar
        points={POINTS}
        chartBounds={CHART_BOUNDS}
        barOptions={() => ({ children: <Group /> })}
      />
    </>
  );
}
