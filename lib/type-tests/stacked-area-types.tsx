import * as React from "react";
import { Group } from "react-native-skia";
import {
  StackedArea,
  useStackedAreaPaths,
  type PointsArray,
} from "victory-native";

const POINTS: PointsArray[] = [];

// Per-layer children go through `areaOptions`; children of `StackedArea`
// never drew.
export function StackedAreaRejectsChildren() {
  return (
    // @ts-expect-error StackedArea takes no children.
    <StackedArea points={POINTS} y0={100}>
      <Group />
    </StackedArea>
  );
}

export function StackedAreaLayerChildren() {
  return (
    <StackedArea
      points={POINTS}
      y0={100}
      areaOptions={() => ({ children: <Group /> })}
    />
  );
}

export function StackedAreaPathsConnectMissingData() {
  useStackedAreaPaths({
    pointsArray: POINTS,
    colors: ["red"],
    y0: 100,
    connectMissingData: true,
  });
  return null;
}
