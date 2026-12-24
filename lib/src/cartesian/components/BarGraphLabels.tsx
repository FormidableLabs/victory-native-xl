import React from "react";
import { Group, Text, vec, type Color, type SkFont } from "react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import { getFontGlyphWidth } from "../../utils/getFontGlyphWidth";
import type { SkiaTransforms } from "../../utils/skiaTypes";
import type {
  ChartBounds,
  InputFieldType,
  MaybeNumber,
  PointsArray,
} from "../../types";
import { useCartesianChartContext } from "../contexts/CartesianChartContext";
import {
  type CartesianGeometry,
  CartesianGeometryContext,
} from "../contexts/CartesianGeometryContext";
import { getBarLabelAnchor } from "../utils/bars/getBarLabelAnchor";
import { getBarLabelPosition } from "../utils/bars/getBarLabelPosition";
import { getBarLabelText } from "../utils/bars/getBarLabelText";
import { getRangeBarBasePx } from "../utils/bars/getRangeBarBasePx";
import { getPointDataIndex } from "../utils/data/pointDatum";

/** What a bar label's formatter knows about the bar it labels. */
export type BarLabelContext = {
  /**
   * The datum's index in `data`, also when the chart sorted it by x; its
   * index in `points` for points you built.
   */
  datumIndex: number;
  /** 0 on `Bar` and `HorizontalBar`; the child's order in a bar group. */
  seriesIndex: number;
  /** The datum's `xKey` value (epoch ms for a `Date` column). */
  xValue: InputFieldType;
  /** Range bars only: the value at the lower end. */
  lowerValue?: MaybeNumber;
};

export type BarLabelConfig = {
  position: "top" | "bottom" | "left" | "right";
  font: SkFont | null;
  color?: Color;
  /**
   * Formats a label. `value` is the bar's value; `context` says which bar
   * it is. A one-argument formatter works as before.
   */
  formatLabel?: (value: MaybeNumber, context: BarLabelContext) => string;
  rotate?: number;
};

type BarGraphLabelProps = {
  points: PointsArray;
  chartBounds: ChartBounds;
  barWidth?: number;
  options: BarLabelConfig;
  /**
   * The resolved baseline pixel on the value axis. Horizontal bars:
   * `xScale(0)` when unset; vertical bars: the plot bottom when unset.
   */
  baselinePx?: number;
  /** The context's `seriesIndex`; 0 when unset. */
  seriesIndex?: number;
  /**
   * Range bars: the lower ends. A datum whose bar is not drawn gets no
   * label; labels measure from the bar's two ends.
   */
  lowerPoints?: PointsArray;
};

export const BarGraphLabels = ({
  points,
  chartBounds,
  barWidth = 0,
  options,
  baselinePx,
  seriesIndex = 0,
  lowerPoints,
}: BarGraphLabelProps) => {
  const { position, font, color, formatLabel, rotate } = options;
  const { orientation, xScale } = useCartesianChartContext();
  const geometry = React.useContext(CartesianGeometryContext);

  // Loop over the data points and position each label
  const labels = points.map((point, pointIndex) => {
    const { x, xValue, y = 0, yValue } = point;
    const lower = lowerPoints?.[pointIndex];
    const horizontal = orientation === "horizontal";
    let labelBaselineX = horizontal ? baselinePx ?? xScale(0) : 0;
    const labelBaselineY = horizontal ? undefined : baselinePx;
    let rangeLowerY: number | undefined;
    // No bar is drawn where its category cannot be placed.
    if (!Number.isFinite(horizontal ? point.y : x)) return null;
    if (lowerPoints) {
      // A range bar draws only when both its ends can be placed.
      const valueAxis = horizontal ? "x" : "y";
      const lowerPx = getRangeBarBasePx(lower, valueAxis);
      if (lowerPx === null || getRangeBarBasePx(point, valueAxis) === null) {
        return null;
      }
      if (horizontal) labelBaselineX = lowerPx;
      else rangeLowerY = lowerPx;
    }
    const yText = getBarLabelText(yValue, formatLabel, {
      datumIndex: getPointDataIndex(point, pointIndex),
      seriesIndex,
      xValue,
      ...(lowerPoints && { lowerValue: lower?.yValue }),
    });
    const labelWidth = getFontGlyphWidth(yText, font);
    const fontSize = font?.getSize() ?? 0;
    const labelRotate = rotate ?? 0;
    const labelPosition = getBarLabelPosition({
      orientation,
      position,
      x,
      y: Number(y),
      labelWidth,
      fontSize,
      labelRotate,
      barWidth,
      chartBounds,
      baselineX: labelBaselineX,
      baselineY: labelBaselineY,
      rangeLowerY,
    });
    const labelOrigin = labelRotate
      ? vec(labelPosition.x + labelWidth / 2, labelPosition.y - fontSize / 2)
      : undefined;
    const labelTransform = labelRotate
      ? [{ rotate: (Math.PI / 180) * labelRotate }]
      : undefined;

    const key = `${labelPosition.x}-${labelPosition.y}-${yText}`;
    const label = (
      <Text
        key={key}
        x={labelPosition.x}
        y={labelPosition.y}
        text={yText}
        font={font}
        color={color}
        origin={labelOrigin}
        transform={labelTransform}
      />
    );
    if (!geometry) return label;
    const anchor = getBarLabelAnchor({
      orientation,
      position,
      x,
      y: Number(y),
      barWidth,
      chartBounds,
      baselineX: labelBaselineX,
      baselineY: labelBaselineY,
      rangeLowerY,
    });
    return (
      <FixedBarLabel
        key={key}
        geometry={geometry}
        anchorX={anchor.x}
        anchorY={anchor.y}
      >
        {label}
      </FixedBarLabel>
    );
  });

  // Under geometry "fixed" the labels are drawn under the inverse of the
  // chart's matrix, so their font keeps its size on screen.
  return geometry ? <Group matrix={geometry.inverse}>{labels}</Group> : labels;
};

/**
 * Moves a label by the distance its anchor moves under the chart's matrix,
 * on the UI thread, so the label keeps its pixel offset from its bar. At the
 * identity the move is exactly zero.
 */
const FixedBarLabel = ({
  geometry,
  anchorX,
  anchorY,
  children,
}: {
  geometry: CartesianGeometry;
  anchorX: number;
  anchorY: number;
  children: React.ReactNode;
}) => {
  const { matrix } = geometry;
  const transform = useDerivedValue<SkiaTransforms>(() => {
    const m = matrix.value;
    return [
      { translateX: (m[0] - 1) * anchorX + m[3] },
      { translateY: (m[5] - 1) * anchorY + m[7] },
    ];
  });
  return <Group transform={transform}>{children}</Group>;
};
