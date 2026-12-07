import * as React from "react";
import type { CustomizablePathProps, PointsArray } from "../../types";
import { type AreaPathOptions, useAreaPath } from "../hooks/useAreaPath";
import { MarkPath } from "./MarkPath";
import { type PathAnimationConfig } from "../../shared/animation/useAnimatedPath";

export type AreaProps = {
  points: PointsArray;
  y0: number;
  animate?: PathAnimationConfig;
} & AreaPathOptions &
  CustomizablePathProps;

export function Area({
  points,
  y0,
  animate,
  curveType,
  connectMissingData,
  ...ops
}: React.PropsWithChildren<AreaProps>) {
  const { path } = useAreaPath(points, y0, {
    curveType,
    connectMissingData,
  });

  return <MarkPath path={path} style="fill" {...ops} animate={animate} />;
}
