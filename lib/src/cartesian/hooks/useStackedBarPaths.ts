import type * as React from "react";
import { type Color, type SkPath } from "react-native-skia";
import { type RoundedCorners } from "../../utils/createRoundedRectPath";
import type {
  ChartBounds,
  CustomizablePathProps,
  PointsArray,
} from "../../types";
import {
  getVerticalStackedBarOptionsContext,
  type VerticalStackedBarOptionsContext,
} from "../utils/bars/getStackedBarSegments";
import { useStackedBarPathsCore } from "./bars/useStackedBarPathsCore";

export type StackedBarOptionsContext = VerticalStackedBarOptionsContext;

export type StackedBarOptions = CustomizablePathProps & {
  roundedCorners?: RoundedCorners;
  children?: React.ReactNode;
};

export type StackedBarOptionsFn = (
  options: StackedBarOptionsContext,
) => StackedBarOptions;

export type StackedBarPath = {
  path: SkPath;
  key: string;
  color?: Color;
} & CustomizablePathProps & {
    children?: React.ReactNode;
  };

type Props = {
  points: PointsArray[];
  chartBounds: ChartBounds;
  innerPadding?: number;
  barWidth?: number;
  barCount?: number;
  colors?: Color[];
  barOptions?: StackedBarOptionsFn;
};

export const useStackedBarPaths = (props: Props): StackedBarPath[] =>
  useStackedBarPathsCore({
    ...props,
    valueAxis: "y",
    getOptionsContext: getVerticalStackedBarOptionsContext,
  }).paths;
