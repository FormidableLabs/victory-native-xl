import { getPositionOrder } from "./getPositionOrder";
import { getDataOrder, sortByX } from "./dataOrder";
import {
  downsampleTicks,
  getDomainFromTicks,
} from "../../../utils/tickHelpers";
import type {
  AxisScales,
  InputFields,
  MaybeNumber,
  NumericalFields,
  PrimitiveViewWindow,
  SidedNumber,
  TransformedSeries,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import type { ChartTransformResult, TransformedYAxis } from "./transformResult";
import {
  getAxisLabelLayout,
  getMaxAxisLabelLayout,
} from "../axis/getAxisLabelLayout";
import { getAxisTitleLayout } from "../axis/getAxisTitleLayout";
import {
  getAxisTitleOutset,
  getCartesianAxisLayout,
  getXAxisGeometry,
  getYAxisGeometry,
} from "../axis/getCartesianAxisLayout";
import { getXAxisTicks } from "../axis/getXAxisTicks";
import { getCategoryWindowTicks, getPlotWindow } from "../axis/plotWindow";
import { getYScaleInputBounds } from "../scales/getYScaleInputBounds";
import { isDateColumn, toBoundaryX, toLabelValue } from "./dateColumn";
import { makeEmptySeries, toXValue, toYValue } from "../../../utils/readField";
import {
  getSingleValueLogDomain,
  getUsableDomain,
  makeScale,
} from "../scales/makeScale";
import { widenByOne } from "../scales/getXScaleInputBounds";
import { isTimeScaleType } from "../scales/timeScale";
import {
  getBandDomain,
  getBandStepPx,
  type CategoryLayout,
} from "../scales/bandLayout";
import {
  getAxisScaleFamily,
  getIgnoredFactoryWarning,
  getScaleFallbackWarning,
  getScalePaddingWarning,
  resolveAxisScale,
  toDomainFallback,
  type ResolvedAxisScale,
} from "../scales/resolveAxisScale";
import { getYScaleDomain } from "../scales/getYScaleDomain";
import { applyLogFallback, getLogFallbackWarning } from "../scales/logDomain";
import { mapNonEmpty, reverseSpan } from "../../../utils/tuples";

export const transformHorizontalInputData = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  data: _data,
  xKey,
  yKeys,
  outputWindow,
  domain,
  domainPadding,
  xAxis,
  yAxes,
  viewport,
  labelRotate,
  axisScales,
  categoryLayout = "point",
}: {
  data: readonly RawData[];
  xKey: XK;
  yKeys: readonly YK[];
  outputWindow: PrimitiveViewWindow;
  domain?: { x?: [number] | [number, number]; y?: [number] | [number, number] };
  domainPadding?: SidedNumber;
  xAxis: XAxisPropsWithDefaults<RawData, XK>;
  yAxes: readonly [
    YAxisPropsWithDefaults<RawData, YK>,
    ...YAxisPropsWithDefaults<RawData, YK>[],
  ];
  viewport?: {
    x?: [number, number];
    y?: [number, number];
  };
  labelRotate?: number;
  axisScales?: AxisScales;
  categoryLayout?: CategoryLayout;
}): ChartTransformResult<YK, TransformedYAxis & { maxYLabel: number }> => {
  let data = [..._data];
  const scaleWarnings: string[] = [];
  // The value axis runs along x. The category axis ignores yAxis[i].scale
  // and yAxisScale (with a warning for a factory); time scales are ignored
  // (CartesianChart warns).
  yAxes.forEach((yAxis, index) => {
    if (typeof yAxis.scale === "function") {
      scaleWarnings.push(
        getIgnoredFactoryWarning(`yAxis[${index}]`, "horizontal"),
      );
    }
  });
  let xScaleType = resolveAxisScale(
    isTimeScaleType(xAxis.scale) ? undefined : xAxis.scale,
    axisScales?.xAxisScale,
  );

  const isNumericalData = data.every(
    (datum) => typeof datum[xKey] === "number",
  );

  let toData: number[] | undefined;
  if (isNumericalData) {
    ({ sorted: data, toData } = sortByX(data, (datum) => +datum[xKey]));
  }

  const y: Record<YK, TransformedSeries> = makeEmptySeries(yKeys);

  const dateColumn = isDateColumn(data.map((datum) => datum[xKey]));
  // Dates cross to the UI thread as epoch ms (dateColumn.ts).
  const ix = data.map((datum) => toBoundaryX(toXValue(datum[xKey])));
  const categoryIndexes = ix.map((_, index) => index);
  // Band layout: the category axis is always categorical here.
  const band =
    categoryLayout === "band"
      ? getBandDomain({
          categorical: true,
          inputs: categoryIndexes,
          widen: widenByOne,
        })
      : undefined;
  const categoryInputBounds =
    band?.domain ?? getCategoryInputBounds(categoryIndexes);
  const categoryPadStart =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.top;
  const categoryPadEnd =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.bottom;
  // The category ticks: under a static viewport on y, the indexes inside
  // the window `plot` (a pixel range) shows on `scale`.
  const getCategoryTicks = (
    yAxis: (typeof yAxes)[number],
    window?: readonly [number, number],
  ) =>
    yAxis.tickValues
      ? downsampleTicks(yAxis.tickValues, yAxis.tickCount)
      : window
        ? getCategoryWindowTicks(ix.length, yAxis.tickCount, window)
        : downsampleTicks(categoryIndexes, yAxis.tickCount);
  // Measured over the window at the height before the x axis takes its
  // own (the final window differs only by how far padding reaches).
  const rawChartHeight = outputWindow.yMax - outputWindow.yMin;
  const measureWindow = viewport?.y
    ? getPlotWindow(
        makeScale({
          inputBounds: categoryInputBounds,
          outputBounds: [0, rawChartHeight],
          viewport: viewport.y,
          padStart: categoryPadStart,
          padEnd: categoryPadEnd,
        }),
        [0, rawChartHeight],
      )
    : undefined;
  const categoryAxisLayouts = yAxes.map((yAxis) => {
    const ticks = getCategoryTicks(yAxis, measureWindow);

    const labelLayouts = ticks.map((tick, index) => {
      const categoryValue = toLabelValue(ix[tick], dateColumn);
      const labelValue = yAxis.formatYLabel
        ? yAxis.formatYLabel(categoryValue)
        : String(categoryValue ?? tick);
      return getAxisLabelLayout({
        axis: "y",
        orientation: "horizontal",
        value: categoryValue,
        text: String(labelValue),
        index,
        font: yAxis.font,
        labelRenderer: yAxis.labelRenderer,
      });
    });
    const maxLabelLayout = getMaxAxisLabelLayout(labelLayouts);
    const geometry = getYAxisGeometry({
      side: yAxis.axisSide,
      labelPosition: yAxis.labelPosition,
      labelOffset: yAxis.labelOffset,
      hasTicks: ticks.length > 0,
      labelWidth: maxLabelLayout.width,
      titleOutset: getAxisTitleOutset(
        getAxisTitleLayout({ title: yAxis.title, font: yAxis.font }),
      ),
      tickLength: yAxis.tickLength,
      tickPosition: yAxis.tickPosition,
      fixedLabelWidth: yAxis.labelWidth,
    });

    return {
      ticks,
      maxLabelLayout,
      geometry,
    };
  });

  const valueTickValues = xAxis.tickValues;
  const valueTickCount = xAxis.tickCount;
  const tickDomainsX = getDomainFromTicks(valueTickValues);
  let singleValue = NaN;
  // A scale that cannot place 0 (the log preset, or such a factory) keeps
  // the data extent, and takes the log fallback rule.
  const isLogFamily = getAxisScaleFamily(xScaleType) === "log";
  const values = () => data.flatMap((datum) => yKeys.map((key) => datum[key]));
  let valueInputBounds = getHorizontalValueInputBounds({
    data,
    yKeys,
    domain: domain?.x,
    tickDomain: tickDomainsX,
    includeZero: !domain?.x && !tickDomainsX && !isLogFamily,
    empty: isLogFamily ? [1, 10] : [-1, 1],
    widen: (value) => {
      singleValue = value;
      return (
        (isLogFamily && getSingleValueLogDomain(value)) || widenByOne(value)
      );
    },
  });
  if (isLogFamily) {
    valueInputBounds = applyLogFallback(valueInputBounds, values(), () =>
      scaleWarnings.push(getLogFallbackWarning("xAxis", "domain")),
    );
  }
  if (xScaleType.kind === "factory") {
    // The resembling preset's default (log if it cannot place 0, a decade
    // either side of a single value), then a domain the scale can place,
    // else linear.
    const fallback = reverseSpan(
      getYScaleDomain({
        yMin: NaN,
        yMax: NaN,
        yAxisScale: getAxisScaleFamily(xScaleType),
      }),
    );
    const single = xScaleType.zeroPlaceable
      ? null
      : getSingleValueLogDomain(singleValue);
    const usable = getUsableDomain(
      xScaleType,
      single ? [single, fallback] : [valueInputBounds, fallback],
    );
    if (usable) valueInputBounds = usable;
    else xScaleType = toDomainFallback();
  }
  const xFallbackWarning = getScaleFallbackWarning("xAxis", xScaleType);
  if (xFallbackWarning) scaleWarnings.push(xFallbackWarning);
  const viewportX =
    viewport?.x && getAxisScaleFamily(xScaleType) === "log"
      ? applyLogFallback(viewport.x, values(), () =>
          scaleWarnings.push(getLogFallbackWarning("xAxis", "viewport")),
        )
      : viewport?.x;
  // A value the scale cannot place (a log axis at 0) is a gap, for a factory
  // and a preset alike, as every vertical y output is.
  const toValueOutput = (value: MaybeNumber): MaybeNumber => {
    if (typeof value !== "number") return value;
    const output = xScale(value);
    return Number.isFinite(output) ? output : null;
  };

  const rawChartWidth = outputWindow.xMax - outputWindow.xMin;
  const xPadStart =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.left;
  const xPadEnd =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.right;
  // As for the categories: the window at the width before the category
  // axes take theirs.
  const xTempScale = makeScale({
    inputBounds: valueInputBounds,
    outputBounds: [0, rawChartWidth],
    axisScale: xScaleType,
    ...(viewportX && {
      viewport: viewportX,
      padStart: xPadStart,
      padEnd: xPadEnd,
    }),
  });

  const xTicksForLabelLayout = getXAxisTicks({
    isNumericalData: true,
    ix: [],
    tickCount: valueTickCount,
    tickValues: valueTickValues,
    xScale: xTempScale,
    window: viewportX
      ? getPlotWindow(xTempScale, [0, rawChartWidth])
      : undefined,
  });
  const xAxisLabelLayouts = xTicksForLabelLayout.map((xTick, index) => {
    const labelValue = xAxis.formatXLabel
      ? xAxis.formatXLabel(xTick)
      : String(xTick);
    return getAxisLabelLayout({
      axis: "x",
      orientation: "horizontal",
      value: xTick,
      text: String(labelValue),
      index,
      font: xAxis.font,
      labelRenderer: xAxis.labelRenderer,
    });
  });
  const maxXLabelLayout = getMaxAxisLabelLayout(xAxisLabelLayouts);
  const {
    xRange,
    yRange: categoryRange,
    y: categoryAxesGeometry,
  } = getCartesianAxisLayout({
    outputWindow,
    x: getXAxisGeometry({
      side: xAxis.axisSide,
      labelPosition: xAxis.labelPosition,
      labelOffset: xAxis.labelOffset ?? 0,
      hasTicks: xTicksForLabelLayout.length > 0,
      labelWidth: maxXLabelLayout.width,
      labelHeight: maxXLabelLayout.height,
      labelRotate,
      titleOutset: getAxisTitleOutset(
        getAxisTitleLayout({ title: xAxis.title, font: xAxis.font }),
      ),
      tickLength: xAxis.tickLength,
      tickPosition: xAxis.tickPosition,
    }),
    y: categoryAxisLayouts.map(({ geometry }) => geometry),
  });

  const xScale = makeScale({
    inputBounds: valueInputBounds,
    outputBounds: xRange,
    viewport: viewportX,
    padStart: xPadStart,
    padEnd: xPadEnd,
    axisScale: xScaleType,
    onPaddingFallback: () =>
      scaleWarnings.push(getScalePaddingWarning("xAxis")),
  });

  const yScale = makeScale({
    inputBounds: categoryInputBounds,
    outputBounds: categoryRange,
    viewport: viewport?.y,
    padStart: categoryPadStart,
    padEnd: categoryPadEnd,
  });
  const categoryWindow = viewport?.y
    ? getPlotWindow(yScale, categoryRange)
    : undefined;

  const yData: Record<YK, TransformedSeries> = makeEmptySeries(yKeys);
  for (const key of yKeys) {
    yData[key] = {
      i: data.map((datum) => toYValue(datum[key])),
      o: data.map((datum) => toValueOutput(toYValue(datum[key]))),
    };
  }

  yKeys.forEach((yKey) => {
    y[yKey].i = yData[yKey].i;
    y[yKey].o = yData[yKey].o;
  });

  const ox = categoryIndexes.map((index) => yScale(index));
  const xTicksNormalized = getXAxisTicks({
    isNumericalData: true,
    ix: [],
    tickCount: valueTickCount,
    tickValues: valueTickValues,
    xScale,
    window: viewportX ? getPlotWindow(xScale, xRange) : undefined,
  });

  const yAxesTransformed = mapNonEmpty(yAxes, (yAxis, index) => ({
    yScale,
    scaleType: { kind: "linear" } satisfies ResolvedAxisScale,
    yTicksNormalized: viewport?.y
      ? getCategoryTicks(yAxis, categoryWindow)
      : categoryAxisLayouts[index]?.ticks ?? [],
    yData,
    maxYLabel: categoryAxisLayouts[index]?.maxLabelLayout.width ?? 0,
    edge: categoryAxesGeometry[index]?.edge ?? 0,
  }));

  return {
    ix,
    y,
    isNumericalData,
    isDateColumn: dateColumn,
    xScaleType,
    nonTemporalIndex: -1,
    ox,
    categoryOrder: getPositionOrder(ox),
    dataOrder: toData && getDataOrder(toData, ix),
    xScale,
    xRange,
    yRange: categoryRange,
    xTicksNormalized,
    yAxes: yAxesTransformed,
    scaleWarnings,
    bandStep: band && getBandStepPx(yScale, band),
  };
};

const getCategoryInputBounds = (indexes: number[]): [number, number] => {
  const first = indexes.at(0) ?? 0;
  const last = indexes.at(-1) ?? 0;
  return first === last ? [first - 1, last + 1] : [first, last];
};

const getHorizontalValueInputBounds = ({
  data,
  yKeys,
  domain,
  tickDomain,
  includeZero,
  empty,
  widen,
}: {
  data: readonly Record<string, unknown>[];
  yKeys: readonly string[];
  domain?: [number] | [number, number];
  tickDomain?: [number, number];
  includeZero: boolean;
  /** The domain when no value is finite. */
  empty: [number, number];
  /** Spreads a one-value domain. */
  widen: (value: number) => [number, number];
}): [number, number] => {
  const { yMin, yMax } = getYScaleInputBounds({
    data,
    yKeys,
    domain,
    tickDomain,
  });

  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    return empty;
  }

  const valueMin = includeZero ? Math.min(0, yMin) : yMin;
  const valueMax = includeZero ? Math.max(0, yMax) : yMax;

  return valueMin === valueMax ? widen(valueMin) : [valueMin, valueMax];
};
