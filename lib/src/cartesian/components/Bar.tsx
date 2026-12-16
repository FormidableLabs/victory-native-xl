import * as React from "react";
import type { PropsWithChildren } from "react";
import { BarCore, type BarProps } from "./bars/BarCore";

export const Bar = (props: PropsWithChildren<BarProps>) => (
  <BarCore {...props} valueAxis="y" />
);
