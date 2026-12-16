import React from "react";
import { StyleSheet } from "react-native";
import { Group, Line, Text, vec } from "react-native-skia";
import { boundsToClip } from "../../utils/boundsToClip";
import { DEFAULT_TICK_COUNT } from "../../utils/tickHelpers";
import { getXAxisLabelPosition } from "../utils/axis/getXAxisLabelPosition";
import type { InputFields, XAxisProps } from "../../types";
import { getSpacedCategoryStride } from "../utils/axis/fitCategoryTicks";
import { getXAxisTicks } from "../utils/axis/getXAxisTicks";
import { getAxisTitleLayout } from "../utils/axis/getAxisTitleLayout";
import { getAxisLabelLayout } from "../utils/axis/getAxisLabelLayout";
import {
  getAxisLength,
  getAxisTitleOutset,
  getXAxisGeometry,
  getXAxisLabelRotation,
  getXAxisLabelY,
  getXAxisTickSpan,
  getXAxisTitleY,
} from "../utils/axis/getCartesianAxisLayout";
import { formatLabelAsString } from "../../utils/formatLabelAsString";
import { useCartesianAxisTransform } from "../contexts/CartesianAxisTransformContext";
import { baseAxisPosition, getCoveredTicks } from "../utils/axis/axisTransform";
import {
  getAnchoredCategoryTicks,
  getPlotWindow,
} from "../utils/axis/plotWindow";
import { toLabelValue } from "../utils/data/dateColumn";
import { AxisTickGroup, useCollidingEdgeTicks } from "./AxisTickGroup";
import { AxisTickMark } from "./AxisTickMark";
export { XAxisDefaults } from "../utils/axis/axisDefaults";

export const XAxis = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
>({
  xScale: xScaleProp,
  axisSide = "bottom",
  labelPosition = "outset",
  labelRotate,
  tickCount = DEFAULT_TICK_COUNT,
  labelFit,
  tickValues,
  labelOffset = 2,
  labelColor = "#000000",
  lineWidth = StyleSheet.hairlineWidth,
  lineColor = "hsla(0, 0%, 0%, 0.25)",
  font,
  title,
  labelRenderer,
  formatXLabel = formatLabelAsString,
  ix = [],
  isNumericalData,
  isDateColumn = false,
  tickGenerator,
  windowTicks = false,
  linePathEffect,
  chartBounds,
  orientation,
  enableRescaling,
  tickLength,
  tickPosition: tickMarkPosition,
  tickWidth,
  tickColor,
  zoom,
}: XAxisProps<RawData, XK>) => {
  const xScale = zoom ? zoom.rescaleX(xScaleProp) : xScaleProp;
  const fontSize = font?.getSize() ?? 0;
  // Under a live transform the ticks follow pan and zoom on the UI thread,
  // so rescaled ticks are rendered past the visible domain too (see
  // axisTransform.ts); layout still measures only the visible ticks.
  // Under a static viewport the ticks come from the window the plot shows
  // (the covered ticks from windows around it), not the full domain.
  const { matrix, generated } = useCartesianAxisTransform();
  const live = matrix !== undefined;
  const tickScale = enableRescaling ? xScale : xScaleProp;
  const plotExtent = [chartBounds.left, chartBounds.right] as const;
  const plotWindow = windowTicks
    ? getPlotWindow(tickScale, plotExtent)
    : undefined;
  const xTicksNormalized = getXAxisTicks({
    isNumericalData,
    ix,
    tickCount,
    labelFit,
    tickValues,
    xScale: tickScale,
    generateTicks: tickGenerator,
    window: plotWindow,
    plot: plotExtent,
  });
  // Under a live transform a categorical axis renders its full list; under
  // a static viewport, the static window list's lattice across the covered
  // window, so a pan finds labels at the window's density and a whole-band
  // pan keeps their phase.
  const staticWindow =
    live && enableRescaling && !tickValues && !isNumericalData && plotWindow
      ? getPlotWindow(xScaleProp, plotExtent)
      : undefined;
  const anchored =
    plotWindow && staticWindow
      ? getAnchoredCategoryTicks({
          categoryCount: ix.length,
          tickCount,
          staticTicks: getXAxisTicks({
            isNumericalData,
            ix,
            tickCount,
            labelFit,
            xScale: xScaleProp,
            window: staticWindow,
            plot: plotExtent,
          }),
          stride: labelFit?.stride,
          zoomedStride: labelFit
            ? labelFit.stride *
              Math.ceil(
                getSpacedCategoryStride({
                  step:
                    (chartBounds.right - chartBounds.left) /
                    Math.abs(plotWindow[1] - plotWindow[0]),
                  footprint: labelFit.footprint,
                  count: ix.length,
                }) / labelFit.stride,
              )
            : undefined,
          staticWindow,
          window: plotWindow,
        })
      : undefined;
  const renderedTicks =
    live && enableRescaling && !tickValues
      ? isNumericalData
        ? getCoveredTicks(
            xScale,
            tickCount,
            tickGenerator,
            windowTicks ? plotExtent : undefined,
          )
        : anchored?.ticks ?? xTicksNormalized
      : xTicksNormalized;
  const labelLayoutFor = (tick: number, index: number) => {
    const val = toLabelValue(isNumericalData ? tick : ix[tick], isDateColumn);
    return getAxisLabelLayout({
      axis: "x",
      orientation,
      value: val,
      text: String(formatXLabel(val)),
      index,
      font,
      labelRenderer,
    });
  };
  const xTickLabels = renderedTicks.map((tick, index) => ({
    tick,
    tickPosition: xScale(tick),
    labelLayout: labelLayoutFor(tick, index),
  }));
  // A live pan or zoom moves fitted labels on the UI thread, so the labels
  // kept inside the plot at its ends are dropped there too.
  const edgeTicks = useCollidingEdgeTicks(
    matrix && labelFit
      ? {
          axis: "x",
          matrix,
          ticks: renderedTicks,
          bases: xTickLabels.map(({ tickPosition }) =>
            baseAxisPosition(tickPosition, "x", generated),
          ),
          plot: plotExtent,
          labelWidth: labelFit.labelWidth,
          footprint: labelFit.footprint,
        }
      : null,
  );
  // The layout reserved tick and label space from the measured list. A live
  // transform can render none of it, and the axis must keep that space.
  const measuredList = anchored?.measured ?? xTicksNormalized;
  const renderedLayouts = new Map(
    xTickLabels.map(({ tick, labelLayout }) => [tick, labelLayout]),
  );
  const maxXLabelLayout = measuredList.reduce(
    (max, tick, index) => {
      const labelLayout =
        renderedLayouts.get(tick) ?? labelLayoutFor(tick, index);
      return {
        width: Math.max(max.width, labelLayout.width),
        height: Math.max(max.height, labelLayout.height),
      };
    },
    { width: 0, height: 0 },
  );
  const titleLayout = getAxisTitleLayout({ title, font });
  const geometry = getXAxisGeometry({
    side: axisSide,
    labelPosition,
    labelOffset,
    hasTicks: measuredList.length > 0,
    labelWidth: maxXLabelLayout.width,
    labelHeight: maxXLabelLayout.height,
    labelRotate,
    titleOutset: getAxisTitleOutset(titleLayout),
    tickLength,
    tickPosition: tickMarkPosition,
  });
  const tickSpan = getXAxisTickSpan({ geometry, chartBounds });
  const tickStrokeWidth = getAxisLength(tickWidth) ?? 1;
  const hasTickMarks = tickSpan.end > tickSpan.start && tickStrokeWidth > 0;

  const titleX = (() => {
    if (titleLayout.position === "start") {
      return chartBounds.left;
    }
    if (titleLayout.position === "end") {
      return chartBounds.right - titleLayout.width;
    }
    return (
      chartBounds.left +
      (chartBounds.right - chartBounds.left) / 2 -
      titleLayout.width / 2
    );
  })();
  const titleY = getXAxisTitleY({ geometry, chartBounds, titleLayout });
  const titleFont = titleLayout.font;
  const titleNodes =
    titleLayout.hasContent && titleFont
      ? titleLayout.lines.map((line, index) => (
          <Text
            key={`x-axis-title-line-${index}`}
            color={titleLayout.color ?? labelColor}
            text={line}
            font={titleFont}
            y={titleY + index * titleLayout.lineHeight}
            x={titleX}
          />
        ))
      : null;

  const xAxisNodes = xTickLabels.map(({ tick, tickPosition, labelLayout }) => {
    const p1 = vec(tickPosition, chartBounds.bottom);
    const p2 = vec(tickPosition, chartBounds.top);

    const labelWidth = labelLayout.width;
    const { canRenderLabel, labelX, labelCenterX } = getXAxisLabelPosition({
      tickPosition,
      labelWidth,
      chartBounds,
    });

    const { baselineY: labelY, topY: labelTopY } = getXAxisLabelY({
      geometry,
      plotTop: chartBounds.top,
      plotBottom: chartBounds.bottom,
      chartBottom: chartBounds.bottom,
      labelHeight: labelLayout.height,
      fontSize,
    });

    const rotation = getXAxisLabelRotation({
      side: axisSide,
      labelPosition,
      labelRotate,
      labelCenterX,
      baselineY: labelY,
      labelWidth,
      fontSize,
    });
    const { rotateOffset } = rotation;
    const origin = rotation.origin
      ? vec(rotation.origin.x, rotation.origin.y)
      : undefined;
    const customOrigin = vec(
      labelX + labelLayout.width / 2,
      labelTopY + labelLayout.height / 2,
    );
    // Under a live transform a label outside the plot is still rendered,
    // hidden until the tick moves into view.
    const canRenderCustomLabel =
      labelWidth > 0 && labelLayout.height > 0 && (live || canRenderLabel);
    const followTick = (label: React.ReactNode) =>
      live ? (
        <AxisTickGroup
          axis="x"
          position={tickPosition}
          clamp={{
            start: labelX,
            offset: labelWidth / 2,
            min: chartBounds.left,
            max: chartBounds.right - labelWidth,
          }}
          visible={{
            min: chartBounds.left,
            max: chartBounds.right,
            inclusive: true,
          }}
          hiddenBy={labelFit ? { ticks: edgeTicks, tick } : undefined}
        >
          {label}
        </AxisTickGroup>
      ) : (
        label
      );

    return (
      <React.Fragment key={`x-tick-${tick}`}>
        {lineWidth > 0 ? (
          <Group clip={boundsToClip(chartBounds)}>
            <AxisTickGroup axis="x" position={tickPosition}>
              <Line p1={p1} p2={p2} color={lineColor} strokeWidth={lineWidth}>
                {linePathEffect ? linePathEffect : null}
              </Line>
            </AxisTickGroup>
          </Group>
        ) : null}
        {hasTickMarks ? (
          <AxisTickMark
            axis="x"
            position={tickPosition}
            span={tickSpan}
            plot={{ min: chartBounds.left, max: chartBounds.right }}
            color={tickColor ?? lineColor}
            strokeWidth={tickStrokeWidth}
          />
        ) : null}
        {labelRenderer
          ? canRenderCustomLabel
            ? followTick(
                labelRenderer.render({
                  axis: "x",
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
                  canFitContent: canRenderLabel,
                  chartBounds,
                  rotation: labelRotate,
                  origin: customOrigin,
                }),
              )
            : null
          : font && labelWidth && (live || canRenderLabel)
            ? followTick(
                <Group transform={[{ translateY: rotateOffset }]}>
                  {labelLayout.lines.map((line, index) => (
                    <Text
                      key={`x-tick-${tick}-label-line-${index}`}
                      transform={[
                        {
                          rotate: (Math.PI / 180) * (labelRotate ?? 0),
                        },
                      ]}
                      origin={origin}
                      color={labelColor}
                      text={line}
                      font={font}
                      y={labelY + index * labelLayout.lineHeight}
                      x={labelX}
                    />
                  ))}
                </Group>,
              )
            : null}
        <></>
      </React.Fragment>
    );
  });

  return (
    <>
      {xAxisNodes}
      {titleNodes}
    </>
  );
};
