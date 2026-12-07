import React from "react";
import {
  type Color,
  Path,
  type PathProps,
  type SkPoint,
} from "react-native-skia";
import { useSlicePath } from "./hooks/useSlicePath";
import { usePieSliceContext } from "./contexts/PieSliceContext";
import type { PieLabelProps } from "./PieLabel";
import PieLabel from "./PieLabel";
import { AnimatedSlicePath } from "./AnimatedSlicePath";
import type { PathAnimationConfig } from "../shared/animation/useAnimatedPath";

export type PieSliceData = {
  center: SkPoint;
  color: Color;
  endAngle: number;
  /**
   * The index of the slice's datum in the chart's `data`, as `matchedIndex`
   * counts. `Pie.Chart` sets it on every slice; it is optional so that a
   * slice built by hand (for `useSlicePath`) still type-checks.
   */
  index?: number;
  innerRadius: number;
  /**
   * Requested corner radius in pixels; each corner is clamped to fit the
   * slice. Set by `Pie.Chart`'s `cornerRadius`.
   */
  cornerRadius?: number;
  label: string;
  /**
   * Degrees this slice gives up to the gaps around it, half at each end of
   * its slot (`startAngle` to `endAngle`). Set by `Pie.Chart`'s `padAngle`.
   */
  padAngle?: number;
  radius: number;
  sliceIsEntireCircle: boolean;
  startAngle: number;
  sweepAngle: number;
  value: number;
};

type AdditionalPathProps = Partial<Omit<PathProps, "color" | "path">>;
type PieSliceProps = AdditionalPathProps & {
  /**
   * Draws the slice's label as a `Pie.Label` child with these props would.
   * A `Pie.Label` child replaces it.
   */
  label?: PieLabelProps;
  animate?: PathAnimationConfig;
};

const StaticSlicePath = ({
  slice,
  children,
  ...rest
}: AdditionalPathProps & { slice: PieSliceData }) => {
  const path = useSlicePath({ slice });
  return (
    <Path path={path} style="fill" color={slice.color} {...rest}>
      {children}
    </Path>
  );
};

export const PieSlice = ({
  children,
  animate,
  label: labelProps,
  ...rest
}: PieSliceProps) => {
  const { slice, entering, enterAngle } = usePieSliceContext();

  let label: React.ReactNode = labelProps ? <PieLabel {...labelProps} /> : null;
  const childrenArray = React.Children.toArray(children);

  const labelIndex = childrenArray.findIndex(
    (child) => React.isValidElement(child) && child.type === PieLabel,
  );

  if (labelIndex > -1) {
    label = childrenArray.splice(labelIndex, 1);
  }

  return (
    <>
      {animate ? (
        <AnimatedSlicePath
          slice={slice}
          entering={entering}
          enterAngle={enterAngle}
          animate={animate}
          style="fill"
          color={slice.color}
          {...rest}
        >
          {childrenArray}
        </AnimatedSlicePath>
      ) : (
        <StaticSlicePath slice={slice} {...rest}>
          {childrenArray}
        </StaticSlicePath>
      )}
      {label}
    </>
  );
};
