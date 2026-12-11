import type * as React from "react";
import { type Color, type SkPath } from "react-native-skia";
import { type RoundedCorners } from "../../utils/createRoundedRectPath";
import type {
  ChartBounds,
  CustomizablePathProps,
  PointsArray,
} from "../../types";
import {
  getHorizontalStackedBarOptionsContext,
  type HorizontalStackedBarOptionsContext,
} from "../utils/bars/getStackedBarSegments";
import { useStackedBarPathsCore } from "./bars/useStackedBarPathsCore";

export type HorizontalStackedBarOptions = CustomizablePathProps & {
  roundedCorners?: RoundedCorners;
  children?: React.ReactNode;
};

export type { HorizontalStackedBarOptionsContext };

export type HorizontalStackedBarOptionsFn = (
  options: HorizontalStackedBarOptionsContext,
) => HorizontalStackedBarOptions;

export type HorizontalStackedBarPath = {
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
  barOptions?: HorizontalStackedBarOptionsFn;
};

export const useHorizontalStackedBarPaths = (
  props: Props,
): HorizontalStackedBarPath[] =>
  useStackedBarPathsCore({
    ...props,
    valueAxis: "x",
    getOptionsContext: getHorizontalStackedBarOptionsContext,
  }).paths;
