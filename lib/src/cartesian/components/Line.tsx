import * as React from "react";
import { type PathProps, type SkiaDefaultProps } from "react-native-skia";
import type { PointsArray } from "../../types";
import { type LinePathOptions, useLinePath } from "../hooks/useLinePath";
import { MarkPath } from "./MarkPath";
import type { PathAnimationConfig } from "../../shared/animation/useAnimatedPath";

export type CartesianLinePathProps = {
  points: PointsArray;
  animate?: PathAnimationConfig;
} & LinePathOptions &
  SkiaDefaultProps<
    Pick<
      PathProps,
      | "color"
      | "strokeWidth"
      | "strokeJoin"
      | "strokeCap"
      | "blendMode"
      | "strokeMiter"
      | "opacity"
      | "antiAlias"
      | "start"
      | "end"
    >,
    "start" | "end"
  >;

export function Line({
  points,
  animate,
  curveType,
  connectMissingData,
  ...ops
}: React.PropsWithChildren<CartesianLinePathProps>) {
  const { path } = useLinePath(points, {
    curveType,
    connectMissingData,
  });

  return <MarkPath path={path} style="stroke" {...ops} animate={animate} />;
}
