import * as React from "react";
import type {
  CustomizablePathProps,
  MaybeNumber,
  PointsArray,
} from "../../types";
import { type AreaPathOptions } from "../hooks/useAreaPath";
import { buildAreaRangePath } from "../utils/marks/chartPaths";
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
  const path = React.useMemo(() => {
    const upper = points ?? upperPoints;
    const lower = points
      ? points.map((point) => ({ ...point, y: point.y0 }))
      : lowerPoints;
    return buildAreaRangePath(upper, lower, { curveType, connectMissingData });
  }, [connectMissingData, curveType, lowerPoints, points, upperPoints]);

  return <MarkPath path={path} style="fill" {...ops} animate={animate} />;
}
