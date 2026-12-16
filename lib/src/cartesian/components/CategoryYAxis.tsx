import React from "react";
import {
  Group,
  Line,
  Text,
  vec,
  type Color,
  type SkFont,
} from "react-native-skia";
import { boundsToClip } from "../../utils/boundsToClip";
import type {
  AxisLabelPosition,
  AxisLabelRenderer,
  AxisLabelValue,
  AxisTickPosition,
  AxisTitle,
  ChartBounds,
  InputFieldType,
  ChartScale,
  YAxisSide,
} from "../../types";
import { getCategoryYAxisLabelPosition } from "../utils/axis/getCategoryYAxisLabelPosition";
import { DEFAULT_TICK_COUNT } from "../../utils/tickHelpers";
import {
  getAnchoredCategoryTicks,
  getPlotWindow,
} from "../utils/axis/plotWindow";
import { baseAxisPosition } from "../utils/axis/axisTransform";
import { getCollidingEdgeTicks } from "../utils/axis/fitCategoryTicks";
import { useCartesianAxisTransform } from "../contexts/CartesianAxisTransformContext";
import { AxisTickGroup, useCollidingEdgeTicks } from "./AxisTickGroup";
import { AxisTickMark } from "./AxisTickMark";
import {
  getAxisTitleLayout,
  getRotatedYAxisTitleBaselineY,
} from "../utils/axis/getAxisTitleLayout";
import { getAxisLabelLayout } from "../utils/axis/getAxisLabelLayout";
import { toLabelValue } from "../utils/data/dateColumn";
import {
  type AxisLabelFitRange,
  getAxisLength,
  getAxisTitleOutset,
  getYAxisGeometry,
  getYAxisLabelFitRange,
  getYAxisTickSpan,
  getYAxisTitleX,
} from "../utils/axis/getCartesianAxisLayout";
import { formatLabelAsString } from "../../utils/formatLabelAsString";

type CategoryYAxisProps = {
  axisSide: YAxisSide;
  font?: SkFont | null;
  formatYLabel?: (label: AxisLabelValue) => string;
  labelRenderer?: AxisLabelRenderer<AxisLabelValue>;
  title?: AxisTitle;
  labelColor: string;
  labelOffset: number;
  labelPosition: AxisLabelPosition;
  lineColor: Color;
  lineWidth: number;
  linePathEffect?: React.ReactNode;
  yScale: ChartScale;
  yTicksNormalized: readonly number[];
  /** The tick count `yTicksNormalized` was chosen with. */
  tickCount?: number;
  ix: InputFieldType[];
  /** `ix` holds the epoch ms of a `Date` column; labels get `Date`s back. */
  isDateColumn?: boolean;
  chartBounds: ChartBounds;
  tickLength?: number;
  tickPosition?: AxisTickPosition;
  tickWidth?: number;
  tickColor?: Color;
  labelWidth?: number;
  /** Where the axis starts, outward from the plot edge on its side. */
  edge?: number;
  /**
   * The window a static `viewport.y` shows, when `yTicksNormalized` is its
   * window list: under a live transform the list is extended at its stride
   * to every category, so a pan finds labels.
   */
  categoryWindow?: readonly [number, number];
};

export const CategoryYAxis = ({
  yScale,
  yTicksNormalized,
  tickCount = DEFAULT_TICK_COUNT,
  axisSide,
  labelPosition,
  labelOffset,
  labelColor,
  lineWidth,
  lineColor,
  font,
  title,
  labelRenderer,
  formatYLabel = formatLabelAsString,
  linePathEffect,
  chartBounds,
  ix,
  isDateColumn = false,
  tickLength,
  tickPosition: tickMarkPosition,
  tickWidth,
  tickColor,
  labelWidth: fixedLabelWidth,
  edge,
  categoryWindow,
}: CategoryYAxisProps) => {
  const fontSize = font?.getSize() ?? 0;
  // Under a live transform the ticks follow pan and zoom on the UI thread.
  const { matrix, generated } = useCartesianAxisTransform();
  const live = matrix !== undefined;
  // On a static viewport.y the window list's lattice is extended across
  // the covered window: the window `yScale` shows now, plus half a span
  // each side. A pan keeps the lattice's phase; a zoom re-strides it.
  const visibleWindow =
    live && categoryWindow
      ? getPlotWindow(yScale, [chartBounds.top, chartBounds.bottom])
      : undefined;
  const anchored =
    live && categoryWindow
      ? getAnchoredCategoryTicks({
          categoryCount: ix.length,
          tickCount,
          staticTicks: yTicksNormalized,
          staticWindow: categoryWindow,
          window: visibleWindow ?? categoryWindow,
        })
      : undefined;
  const renderedTicks = anchored?.ticks ?? yTicksNormalized;

  const labelLayoutFor = (tick: number, index: number) => {
    const categoryValue = toLabelValue(ix[tick], isDateColumn);
    return getAxisLabelLayout({
      axis: "y",
      orientation: "horizontal",
      value: categoryValue,
      text:
        categoryValue === undefined
          ? String(tick)
          : String(formatYLabel(categoryValue)),
      index,
      font,
      labelRenderer,
    });
  };
  const yTickLabels = renderedTicks.map((tick, index) => ({
    tick,
    labelLayout: labelLayoutFor(tick, index),
  }));
  // A built-in label kept inside the plot at either end hides when that
  // puts it too close to its neighbour, as fitted x labels do.
  const edgeLabelHeight =
    font && !labelRenderer
      ? yTickLabels.reduce(
          (max, { labelLayout }) =>
            Math.max(max, labelLayout.lines.length * labelLayout.lineHeight),
          0,
        )
      : 0;
  const plotExtent: readonly [number, number] = [
    chartBounds.top,
    chartBounds.bottom,
  ];
  const edgeLabelFit =
    edgeLabelHeight > 0
      ? {
          plot: plotExtent,
          labelWidth: edgeLabelHeight,
          footprint: edgeLabelHeight,
        }
      : undefined;
  const staticEdgeTicks =
    !live && edgeLabelFit
      ? getCollidingEdgeTicks(
          renderedTicks,
          renderedTicks.map((tick) => yScale(tick)),
          edgeLabelFit,
        )
      : [];
  const liveEdgeTicks = useCollidingEdgeTicks(
    matrix && edgeLabelFit
      ? {
          axis: "y",
          matrix,
          ticks: renderedTicks,
          bases: renderedTicks.map((tick) =>
            baseAxisPosition(yScale(tick), "y", generated),
          ),
          ...edgeLabelFit,
        }
      : null,
  );
  // The layout reserved the label column from the measured list. A live
  // transform can render none of it, and the axis must keep that space.
  const measuredList = anchored?.measured ?? yTicksNormalized;
  const renderedLayouts = new Map(
    yTickLabels.map(({ tick, labelLayout }) => [tick, labelLayout]),
  );
  const maxYLabelWidth = measuredList.reduce(
    (max, tick, index) =>
      Math.max(
        max,
        (renderedLayouts.get(tick) ?? labelLayoutFor(tick, index)).width,
      ),
    0,
  );
  const titleLayout = getAxisTitleLayout({ title, font });
  const geometry = getYAxisGeometry({
    side: axisSide,
    labelPosition,
    labelOffset,
    hasTicks: measuredList.length > 0,
    labelWidth: maxYLabelWidth,
    titleOutset: getAxisTitleOutset(titleLayout),
    tickLength,
    tickPosition: tickMarkPosition,
    fixedLabelWidth,
    edge,
  });
  const tickSpan = getYAxisTickSpan({ geometry, chartBounds });
  const tickStrokeWidth = getAxisLength(tickWidth) ?? 1;
  const hasTickMarks = tickSpan.end > tickSpan.start && tickStrokeWidth > 0;
  const titleFont = titleLayout.font;
  const titleBaselineY = getRotatedYAxisTitleBaselineY(titleLayout);
  const titleX = getYAxisTitleX({
    geometry,
    chartBounds,
    titleOffset: titleLayout.offset,
  });
  const titleCenterY = (() => {
    if (titleLayout.position === "start") {
      return chartBounds.top + titleLayout.width / 2;
    }
    if (titleLayout.position === "end") {
      return chartBounds.bottom - titleLayout.width / 2;
    }
    return chartBounds.top + (chartBounds.bottom - chartBounds.top) / 2;
  })();
  const titleNodes =
    titleLayout.hasContent && titleFont
      ? titleLayout.lines.map((line, index) => (
          <Text
            key={`category-y-axis-title-line-${index}`}
            color={titleLayout.color ?? labelColor}
            text={line}
            font={titleFont}
            y={titleBaselineY + index * titleLayout.lineHeight}
            x={-titleLayout.width / 2}
          />
        ))
      : null;

  const yAxisNodes = yTickLabels.map(({ tick, labelLayout }) => {
    const labelWidth = labelLayout.width;
    const tickPosition = yScale(tick);
    const {
      x: labelX,
      y: labelY,
      top: labelTop,
      height: labelHeight,
      visible: tickInPlot,
      fitsPlot,
      canFitContent,
    } = getCategoryYAxisLabelPosition({
      geometry,
      labelWidth,
      lineCount: labelLayout.lines.length,
      lineHeight: labelLayout.lineHeight,
      fontSize,
      tickPosition,
      chartBounds,
    });
    const customLabelTopY = tickPosition - labelLayout.height / 2;
    const canFitCustomLabel =
      customLabelTopY >= chartBounds.top &&
      customLabelTopY + labelLayout.height <= chartBounds.bottom;

    const customVisible = getYAxisLabelFitRange({
      kind: "custom",
      height: labelLayout.height,
      fits: canFitCustomLabel,
      chartBounds,
    });
    const followTick = (
      label: React.ReactNode,
      visible: AxisLabelFitRange,
      edge?: Pick<
        React.ComponentProps<typeof AxisTickGroup>,
        "clamp" | "hiddenBy"
      >,
    ) =>
      live ? (
        <AxisTickGroup
          axis="y"
          position={tickPosition}
          visible={visible}
          clamp={edge?.clamp}
          hiddenBy={edge?.hiddenBy}
        >
          {label}
        </AxisTickGroup>
      ) : (
        label
      );

    return (
      <React.Fragment key={`category-y-tick-${tick}`}>
        {lineWidth > 0 ? (
          <Group clip={boundsToClip(chartBounds)}>
            <AxisTickGroup axis="y" position={tickPosition}>
              <Line
                p1={vec(chartBounds.left, tickPosition)}
                p2={vec(chartBounds.right, tickPosition)}
                color={lineColor}
                strokeWidth={lineWidth}
              >
                {linePathEffect ? linePathEffect : null}
              </Line>
            </AxisTickGroup>
          </Group>
        ) : null}
        {hasTickMarks ? (
          <AxisTickMark
            axis="y"
            position={tickPosition}
            span={tickSpan}
            plot={{ min: chartBounds.top, max: chartBounds.bottom }}
            color={tickColor ?? lineColor}
            strokeWidth={tickStrokeWidth}
          />
        ) : null}
        {labelRenderer
          ? labelWidth > 0 && labelLayout.height > 0
            ? followTick(
                labelRenderer.render({
                  axis: "y",
                  orientation: "horizontal",
                  value: labelLayout.value,
                  text: labelLayout.text,
                  index: labelLayout.index,
                  x: labelX,
                  y: customLabelTopY,
                  width: labelLayout.width,
                  height: labelLayout.height,
                  fontSize: labelLayout.fontSize,
                  lineHeight: labelLayout.lineHeight,
                  color: labelColor,
                  canFitContent: canFitCustomLabel,
                  chartBounds,
                }),
                customVisible,
              )
            : null
          : font
            ? // Under a live transform the label is clamped and shown as
              // the static chart would draw it for the current frame.
              (live
                ? fitsPlot
                : canFitContent && !staticEdgeTicks.includes(tick)) &&
              followTick(
                <>
                  {labelLayout.lines.map((line, index) => (
                    <Text
                      key={`category-y-tick-${tick}-label-line-${index}`}
                      color={labelColor}
                      text={line}
                      font={font}
                      y={labelY + index * labelLayout.lineHeight}
                      x={labelX}
                    />
                  ))}
                </>,
                { ...tickInPlot, inclusive: true },
                {
                  clamp: {
                    start: labelTop,
                    offset: labelHeight / 2,
                    min: chartBounds.top,
                    max: chartBounds.bottom - labelHeight,
                  },
                  hiddenBy: { ticks: liveEdgeTicks, tick },
                },
              )
            : null}
      </React.Fragment>
    );
  });

  return (
    <>
      {yAxisNodes}
      {titleNodes ? (
        <Group
          transform={[
            { translateX: titleX },
            { translateY: titleCenterY },
            { rotate: axisSide === "right" ? Math.PI / 2 : -Math.PI / 2 },
          ]}
        >
          {titleNodes}
        </Group>
      ) : null}
    </>
  );
};
