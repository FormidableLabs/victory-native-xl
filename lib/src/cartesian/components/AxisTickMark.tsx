import React from "react";
import { Line, vec, type Color } from "react-native-skia";
import { useCartesianAxisTransform } from "../contexts/CartesianAxisTransformContext";
import { AxisTickGroup } from "./AxisTickGroup";

type AxisTickMarkProps = {
  axis: "x" | "y";
  /** The tick's position along the axis as rendered. */
  position: number;
  /** Where the tick runs across the axis line. */
  span: { start: number; end: number };
  /** The plot's extent along the axis; the tick shows only inside it. */
  plot: { min: number; max: number };
  color: Color;
  strokeWidth: number;
};

/**
 * One tick mark, drawn outside the plot clip so it can stand past the axis
 * line. A static chart skips a tick outside the plot; under a live transform
 * the tick follows pan and zoom and hides while it is outside the plot.
 */
export function AxisTickMark({
  axis,
  position,
  span,
  plot,
  color,
  strokeWidth,
}: AxisTickMarkProps) {
  const { matrix } = useCartesianAxisTransform();
  if (!matrix && (position < plot.min || position > plot.max)) return null;
  const [p1, p2] =
    axis === "x"
      ? [vec(position, span.start), vec(position, span.end)]
      : [vec(span.start, position), vec(span.end, position)];
  return (
    <AxisTickGroup
      axis={axis}
      position={position}
      visible={{ ...plot, inclusive: true }}
    >
      <Line
        p1={p1}
        p2={p2}
        color={color}
        strokeWidth={strokeWidth}
        strokeCap="butt"
      />
    </AxisTickGroup>
  );
}
