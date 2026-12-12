import * as React from "react";
import { type Color } from "react-native-skia";
import type { CustomizablePathProps, PointsArray } from "../../types";
import { type AreaPathOptions } from "../hooks/useAreaPath";
import { MarkPath } from "./MarkPath";
import { type PathAnimationConfig } from "../../shared/animation/useAnimatedPath";
import { useStackedAreaPaths } from "../hooks/useStackedAreaPaths";
import { isSameElements, useStableValue } from "../../hooks/useStableValue";

export type StackedAreaProps = {
  points: PointsArray[];
  y0: number;
  animate?: PathAnimationConfig;
  colors?: Color[];
  areaOptions?: ({
    rowIndex,
    lowestY,
    highestY,
  }: {
    rowIndex: number;
    lowestY: number;
    highestY: number;
  }) => CustomizablePathProps & {
    children?: React.ReactNode;
  };
} & AreaPathOptions;

const DEFAULT_COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];

export function StackedArea({
  points,
  y0,
  animate,
  curveType,
  connectMissingData,
  colors = DEFAULT_COLORS,
  areaOptions,
}: StackedAreaProps) {
  // Usually an inline list of the chart's layers: compared layer by layer
  // so the paths are not rebuilt on every render. React retries a render
  // with the same props, so a changed list is stored in one retry.
  const pointsArray = useStableValue(points, isSameElements);
  const paths = useStackedAreaPaths({
    pointsArray,
    colors,
    y0,
    curveType,
    connectMissingData,
    areaOptions,
  });

  return paths.map((p) => {
    return React.createElement(MarkPath, { ...p, animate });
  });
}
