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

type HorizontalBarGroupProps = BarGroupBaseProps & {
  children: React.ReactNode;
};

export function HorizontalBarGroup(props: HorizontalBarGroupProps) {
  return (
    <BarGroupCore {...props} valueAxis="x" barType={HorizontalBarGroupBar} />
  );
}
HorizontalBarGroup.Bar = HorizontalBarGroupBar;

type HorizontalBarGroupBarProps = {
  points: PointsArray;
  animate?: PathAnimationConfig;
  /** Value labels on this child's bars; `HorizontalBarGroup` draws them. */
  labels?: BarLabelConfig;
} & CustomizablePathProps;

function HorizontalBarGroupBar({
  animate,
  // `labels` is drawn by `HorizontalBarGroup`, not passed to the path.
  labels: _labels,
  ...rest
}: React.PropsWithChildren<HorizontalBarGroupBarProps>) {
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
