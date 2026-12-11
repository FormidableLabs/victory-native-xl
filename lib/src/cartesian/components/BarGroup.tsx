import * as React from "react";
import type { CustomizablePathProps, PointsArray } from "../../types";
import type { PathAnimationConfig } from "../../shared/animation/useAnimatedPath";
import { MarkPath } from "./MarkPath";
import type { BarLabelConfig } from "./BarGraphLabels";
import {
  BarGroupCore,
  type BarGroupBaseProps,
  useBarGroupPath,
} from "./bars/BarGroupCore";

type BarGroupProps = BarGroupBaseProps & {
  children: React.ReactNode;
};

export function BarGroup(props: BarGroupProps) {
  return <BarGroupCore {...props} valueAxis="y" barType={BarGroupBar} />;
}
BarGroup.Bar = BarGroupBar;

/**
 * Bar
 */
type BarGroupBarProps = {
  points: PointsArray;
  animate?: PathAnimationConfig;
  /** Value labels on this child's bars; `BarGroup` draws them. */
  labels?: BarLabelConfig;
} & CustomizablePathProps;
function BarGroupBar({
  animate,
  // `labels` is drawn by `BarGroup`, not passed to the path.
  labels: _labels,
  ...rest
}: React.PropsWithChildren<BarGroupBarProps>) {
  const path = useBarGroupPath();
  if (!path) return null;

  return React.createElement(MarkPath, {
    path,
    style: "fill",
    color: "red",
    ...rest,
    animate,
  });
}
