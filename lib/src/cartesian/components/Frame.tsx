import React from "react";
import { StyleSheet } from "react-native";
import { Group, Line, Path, Skia, vec } from "react-native-skia";
import type { FrameProps } from "../../types";
export { FrameDefaults } from "../utils/axis/axisDefaults";

// The frame is the plot rect, chartBounds, with or without a viewport.
export const Frame = ({
  chartBounds,
  lineColor,
  lineWidth,
  linePathEffect,
}: FrameProps) => {
  const { left, top, right, bottom } = chartBounds;

  const boundingFrame = React.useMemo(() => {
    if (typeof lineWidth === "number") {
      const framePath = Skia.Path.Rect(
        Skia.XYWHRect(left, top, right - left, bottom - top),
      );

      return <Path key="full-frame" path={framePath} strokeWidth={lineWidth} />;
    } else {
      const lines = [];
      const _lineWidth = {
        top: StyleSheet.hairlineWidth,
        right: StyleSheet.hairlineWidth,
        bottom: StyleSheet.hairlineWidth,
        left: StyleSheet.hairlineWidth,
        ...lineWidth,
      };

      if (_lineWidth.top > 0) {
        lines.push(
          <Line
            key="frame-top"
            p1={vec(left, top)}
            p2={vec(right, top)}
            strokeWidth={lineWidth.top}
          />,
        );
      }
      if (_lineWidth.right > 0) {
        lines.push(
          <Line
            key="frame-right"
            p1={vec(right, top)}
            p2={vec(right, bottom)}
            strokeWidth={lineWidth.right}
          />,
        );
      }
      if (_lineWidth.bottom > 0) {
        lines.push(
          <Line
            key="frame-bottom"
            p1={vec(right, bottom)}
            p2={vec(left, bottom)}
            strokeWidth={lineWidth.bottom}
          />,
        );
      }
      if (_lineWidth.left > 0) {
        lines.push(
          <Line
            key="frame-left"
            p1={vec(left, bottom)}
            p2={vec(left, top)}
            strokeWidth={lineWidth.left}
          />,
        );
      }
      return lines;
    }
  }, [left, top, right, bottom, lineWidth]);

  if (typeof lineWidth === "number" && lineWidth <= 0) {
    return null;
  }

  return (
    <Group color={lineColor} style="stroke">
      {linePathEffect}
      {boundingFrame}
    </Group>
  );
};
