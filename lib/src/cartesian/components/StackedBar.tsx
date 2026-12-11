import * as React from "react";
import { type StackedBarOptionsFn } from "../hooks/useStackedBarPaths";
import { getVerticalStackedBarOptionsContext } from "../utils/bars/getStackedBarSegments";
import { StackedBarCore, type StackedBarProps } from "./bars/StackedBarCore";

export const StackedBar = (props: StackedBarProps<StackedBarOptionsFn>) => (
  <StackedBarCore
    {...props}
    valueAxis="y"
    getOptionsContext={getVerticalStackedBarOptionsContext}
  />
);
