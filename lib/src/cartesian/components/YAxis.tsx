import React from "react";
import { Group, Line, Text, vec } from "react-native-skia";
import { boundsToClip } from "../../utils/boundsToClip";
import type { NumericalFields, YAxisProps } from "../../types";
import {
  getAxisTitleLayout,
  getRotatedYAxisTitleBaselineY,
} from "../utils/axis/getAxisTitleLayout";
import { getAxisLabelLayout } from "../utils/axis/getAxisLabelLayout";
import { PLOT_WINDOW_TOLERANCE } from "../utils/axis/plotWindow";
import {
  type AxisLabelFitRange,
  clipAxisLabelFitRange,
  getAxisLength,
  getAxisTitleOutset,
  getYAxisGeometry,
  getYAxisLabelFitRange,
  getYAxisTextFitMax,
  getYAxisLabelX,
  getYAxisTickSpan,
  getYAxisTitleX,
} from "../utils/axis/getCartesianAxisLayout";
import { formatLabelAsString } from "../../utils/formatLabelAsString";
import { useCartesianAxisTransform } from "../contexts/CartesianAxisTransformContext";
import { AxisTickGroup } from "./AxisTickGroup";
import { AxisTickMark } from "./AxisTickMark";
export { YAxisDefaults } from "../utils/axis/axisDefaults";

export const YAxis = <
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
>({
  yScale,
  yTicksNormalized,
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
  orientation,
  enableRescaling,
  tickLength,
  tickPosition: tickMarkPosition,
  tickWidth,
  tickColor,
  labelWidth: fixedLabelWidth,
  edge,
  staticViewport = false,
}: YAxisProps<RawData, YK> & {
  /** Where the axis starts, outward from the plot edge on its side. */
  edge?: number;
  /** Whether a static `viewport.y` sets the window the plot shows. */
  staticViewport?: boolean;
}) => {
  const [_ = 0, y2 = 0] = yScale.domain();
  const fontSize = font?.getSize() ?? 0;
  // Under a live transform the ticks follow pan and zoom on the UI thread.
  // Rescaled ticks are then rendered past the visible domain too (see
  // axisTransform.ts): only those inside the plot are shown or measured.
  const { matrix } = useCartesianAxisTransform();
  const live = matrix !== undefined;
  const clipToPlot = live && Boolean(enableRescaling);
  const isMeasured = (tick: number) => {
    if (!clipToPlot) return true;
    const position = yScale(tick);
    return position >= chartBounds.top && position <= chartBounds.bottom;
  };
  const yTickLabels = yTicksNormalized.map((tick, index) => {
    const contentY = String(formatYLabel(tick));
    const labelLayout = getAxisLabelLayout({
      axis: "y",
      orientation,
      value: tick,
      text: contentY,
      index,
      font,
      labelRenderer,
    });
    return {
      tick,
      labelLayout,
    };
  });
  const maxYLabelWidth = Math.max(
    0,
    ...yTickLabels
      .filter(({ tick }) => isMeasured(tick))
      .map(({ labelLayout }) => labelLayout.width),
  );
  const titleLayout = getAxisTitleLayout({ title, font });
  const geometry = getYAxisGeometry({
    side: axisSide,
    labelPosition,
    labelOffset,
    hasTicks: yTickLabels.length > 0,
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
            key={`y-axis-title-line-${index}`}
            color={titleLayout.color ?? labelColor}
            text={line}
            font={titleFont}
            y={titleBaselineY + index * titleLayout.lineHeight}
            x={-titleLayout.width / 2}
          />
        ))
      : null;

  // A tick this close past a plot edge is on it: the window ticks reach
  // as far (plotWindow.ts), and `yScale` can put an edge tick a few 1e-15
  // px outside.
  const edgeTolerance =
    PLOT_WINDOW_TOLERANCE * (chartBounds.bottom - chartBounds.top);
  const yAxisNodes = yTickLabels.map(({ tick, labelLayout }) => {
    const labelWidth = labelLayout.width;
    const labelY =
      yScale(tick) +
      fontSize / 3 -
      Math.max(0, labelLayout.height - fontSize) / 2;
    const labelX = getYAxisLabelX({ geometry, chartBounds, labelWidth });
    const labelTopY = yScale(tick) - labelLayout.height / 2;

    const tickPosition = yScale(tick);
    const lastLabelY =
      labelY + (labelLayout.lines.length - 1) * labelLayout.lineHeight;
    // Without a transform the label needs its tick inside the plot (a
    // viewport can place it outside) and its text above the plot bottom.
    // A tick exactly at the bottom hides its label: the baseline falls
    // below it.
    const canFitLabelContent =
      labelY > fontSize &&
      lastLabelY < chartBounds.bottom &&
      tickPosition >= chartBounds.top - edgeTolerance &&
      tickPosition <= chartBounds.bottom + edgeTolerance;
    const canFitCustomLabel =
      labelTopY >= chartBounds.top &&
      labelTopY + labelLayout.height <= chartBounds.bottom;

    // The label shows where it fits (and, for rescaled ticks, while the tick
    // is inside the plot), as it would if rendered for the current frame.
    // A custom label's range is already inside the plot.
    const textFit = getYAxisLabelFitRange({
      kind: "text",
      baselineOffset: labelY - tickPosition,
      lineCount: labelLayout.lines.length,
      lineHeight: labelLayout.lineHeight,
      min: fontSize,
      max: getYAxisTextFitMax({
        domainBottom: yScale(y2),
        plotBottom: chartBounds.bottom,
        staticViewport,
      }),
    });
    // Under a static `viewport.y` the window ticks reach the plot edges, so
    // the clip and a custom label's range allow the static rule's
    // tolerance.
    const clipTolerance = staticViewport ? edgeTolerance : 0;
    const textVisible = clipToPlot
      ? clipAxisLabelFitRange(textFit, {
          min: chartBounds.top - clipTolerance,
          max: chartBounds.bottom + clipTolerance,
        })
      : textFit;
    const customVisible = getYAxisLabelFitRange({
      kind: "custom",
      height: labelLayout.height,
      fits: canFitCustomLabel,
      chartBounds,
      tolerance: clipTolerance,
    });
    const followTick = (label: React.ReactNode, visible: AxisLabelFitRange) =>
      live ? (
        <AxisTickGroup axis="y" position={tickPosition} visible={visible}>
          {label}
        </AxisTickGroup>
      ) : (
        label
      );

    return (
      <React.Fragment key={`y-tick-${tick}`}>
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
                  orientation,
                  value: labelLayout.value,
                  text: labelLayout.text,
                  index: labelLayout.index,
                  x: labelX,
                  y: labelTopY,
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
            ? (live || canFitLabelContent) &&
              followTick(
                <>
                  {labelLayout.lines.map((line, index) => (
                    <Text
                      key={`y-tick-${tick}-label-line-${index}`}
                      color={labelColor}
                      text={line}
                      font={font}
                      y={labelY + index * labelLayout.lineHeight}
                      x={labelX}
                    />
                  ))}
                </>,
                textVisible,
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
