import * as React from "react";
import { type HorizontalStackedBarOptionsFn } from "../hooks/useHorizontalStackedBarPaths";
import { getHorizontalStackedBarOptionsContext } from "../utils/bars/getStackedBarSegments";
import { StackedBarCore, type StackedBarProps } from "./bars/StackedBarCore";

export const HorizontalStackedBar = (
  props: StackedBarProps<HorizontalStackedBarOptionsFn>,
) => (
  <StackedBarCore
    {...props}
    valueAxis="x"
    getOptionsContext={getHorizontalStackedBarOptionsContext}
  />
);
