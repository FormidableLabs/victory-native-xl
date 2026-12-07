import * as React from "react";
import type {
  CustomizablePathProps,
  MaybeNumber,
  PointsArray,
} from "../../types";
import { type AreaPathOptions, useAreaPath } from "../hooks/useAreaPath";
import { MarkPath } from "./MarkPath";
import { type PathAnimationConfig } from "../../shared/animation/useAnimatedPath";

// Extend PointsArray but make y represent upper bound and y0 lower bound
export type AreaRangePointsArray = {
  x: number;
  xValue: PointsArray[number]["xValue"];
  y: MaybeNumber;
  y0: MaybeNumber;
  yValue: PointsArray[number]["yValue"];
}[];

export type AreaRangeProps = (
  | {
      points: AreaRangePointsArray;
      upperPoints?: never;
      lowerPoints?: never;
    }
  | {
      points?: never;
      upperPoints: PointsArray;
      lowerPoints: PointsArray;
    }
) & {
  animate?: PathAnimationConfig;
} & AreaPathOptions &
  CustomizablePathProps;

export function AreaRange({
  upperPoints,
  lowerPoints,
  points,
  animate,
  curveType,
  connectMissingData,
  ...ops
}: React.PropsWithChildren<AreaRangeProps>) {
  const areaRangePoints = React.useMemo(() => {
    if (points) {
      // Create upper bound points going forward
      const upperPoints = points.map((point) => ({
        ...point,
        y: point.y,
      }));

      // Create lower bound points going backward
      const lowerPoints = [...points].reverse().map((point) => ({
        ...point,
        y: point.y0,
      }));

      // Combine into single array that traces a complete path
      return [...upperPoints, ...lowerPoints];
    }

    const reverseLowerPoints = [...lowerPoints].reverse();

    return [...upperPoints, ...reverseLowerPoints];
  }, [lowerPoints, points, upperPoints]);

  const { path } = useAreaPath(areaRangePoints, 0, {
    curveType,
    connectMissingData,
  });

  return <MarkPath path={path} style="fill" {...ops} animate={animate} />;
}
