import { getPositionOrder } from "./getPositionOrder";
import { getDataOrder, sortByX } from "./dataOrder";
import {
  downsampleTicks,
  getDomainFromTicks,
} from "../../../utils/tickHelpers";
import type {
  NumericalFields,
  PrimitiveViewWindow,
  SidedNumber,
  TransformedSeries,
  InputFields,
  MaybeNumber,
  YAxisPropsWithDefaults,
  XAxisPropsWithDefaults,
  AxisScales,
  CategoryLabelFit,
  ChartScale,
} from "../../../types";
import type { ChartTransformResult } from "./transformResult";
import {
  getAxisLabelLayout,
  getMaxAxisLabelLayout,
} from "../axis/getAxisLabelLayout";
import { getAxisTitleLayout } from "../axis/getAxisTitleLayout";
import {
  getAxisTitleOutset,
  getCartesianAxisLayout,
  getPlotYRange,
  getXAxisGeometry,
  getYAxisGeometry,
} from "../axis/getCartesianAxisLayout";
import {
  getXScaleInputBounds,
  widenByOne,
} from "../scales/getXScaleInputBounds";
import { getXAxisTicks } from "../axis/getXAxisTicks";
import { getYScaleInputBounds } from "../scales/getYScaleInputBounds";
import { getYScaleDomain } from "../scales/getYScaleDomain";
import { applyLogFallback, getLogFallbackWarning } from "../scales/logDomain";
import { getYAxisTicks, getYScaleTicks } from "../axis/getYAxisTicks";
import { isDateColumn, toBoundaryX, toLabelValue } from "./dateColumn";
import { makeEmptySeries, toXValue, toYValue } from "../../../utils/readField";
import { getAlignedYDomain } from "../scales/alignYAxisDomain";
import {
  createScale,
  getPaddedRange,
  getSingleValueLogDomain,
  getUsableDomain,
  makeScale,
} from "../scales/makeScale";
import {
  getAxisScaleFamily,
  getIgnoredFactoryWarning,
  getScaleFallbackWarning,
  getScalePaddingWarning,
  isTimeScale,
  resolveAxisScale,
  toDomainFallback,
} from "../scales/resolveAxisScale";
import { getXTickGenerator } from "../axis/tickGenerator";
import { getPlotWindow } from "../axis/plotWindow";
import {
  getFittedCategoryStride,
  getLabelFootprint,
  getSpacedCategoryStride,
} from "../axis/fitCategoryTicks";
import { getNonTemporalIndex, widenTimeDomain } from "../scales/timeScale";
import {
  getBandDomain,
  getBandIgnoredWarning,
  getBandStepPx,
  type CategoryLayout,
} from "../scales/bandLayout";
import { mapNonEmpty, reverseSpan } from "../../../utils/tuples";

// A value the scale cannot place (non-finite output, for example 0 or
// below on a log axis) is a gap.
const getYOutputValue = (
  value: MaybeNumber,
  yScale: ChartScale,
): MaybeNumber => {
  if (typeof value !== "number") return value;

  const output = yScale(value);
  return Number.isFinite(output) ? output : null;
};

/**
 * This is a fatty. Takes raw user input data, and transforms it into a format
 *  that's easier for us to consume. End result looks something like:
 *  {
 *    ix: [1, 2, 3], // input x values
 *    ox: [10, 20, 30], // canvas x values
 *    y: {
 *      high: { i: [3, 4, 5], o: [30, 40, 50] },
 *      low: { ... }
 *    }
 *  }
 *  This form allows us to easily e.g. do a binary search to find closest output x index
 *   and then map that into each of the other value lists.
 */
export const transformInputData = <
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
  fitXTickCount = false,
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
  /**
   * The x `tickCount` is the default (neither it nor `tickValues` was
   * set): a categorical axis draws as many labels as fit instead.
   */
  fitXTickCount?: boolean;
}): ChartTransformResult<YK> & {
  /** The x tick count the axis draws with: fitted for fitting categories. */
  xTickCount: number;
  /** How a category x axis that fits its labels picks them. */
  xLabelFit: CategoryLabelFit | undefined;
} => {
  let data = [..._data];
  const scaleWarnings: string[] = [];
  // A factory applies to a numeric x column only (numbers or epoch ms); on
  // any other column the axis resolves as if it were unset.
  const ignoreXFactory =
    typeof xAxis.scale === "function" &&
    !data.every((datum) => typeof datum[xKey] === "number");
  if (ignoreXFactory) {
    scaleWarnings.push(
      getIgnoredFactoryWarning(
        "xAxis",
        isDateColumn(data.map((datum) => datum[xKey])) ? "date" : "categorical",
      ),
    );
  }
  let xScaleType = resolveAxisScale(
    ignoreXFactory ? undefined : xAxis.scale,
    axisScales?.xAxisScale,
  );
  const timeScale = isTimeScale(xScaleType) ? xScaleType.kind : null;
  const generateXTicks = getXTickGenerator(xScaleType);

  // Under a time scale the column is temporal when every value is a valid
  // Date or a finite number (epoch ms); it is then numeric over ms.
  const nonTemporalIndex = timeScale
    ? getNonTemporalIndex(data.map((datum) => datum[xKey]))
    : -1;
  const isTemporal = timeScale !== null && nonTemporalIndex === -1;

  // Determine if xKey data is numerical. Under a time scale that is only
  // when the column is temporal; otherwise it keeps index spacing.
  const isNumericalData = timeScale
    ? isTemporal
    : data.every((datum) => typeof datum[xKey] === "number");
  // and sort a copy if it is (a Date compares by its ms)
  let toData: number[] | undefined;
  if (isNumericalData) {
    ({ sorted: data, toData } = sortByX(data, (datum) => +datum[xKey]));
  }
  // // Set up our y-output data structure
  const y: Record<YK, TransformedSeries> = makeEmptySeries(yKeys);

  const rawChartWidth = outputWindow.xMax - outputWindow.xMin;
  const xTickValues = xAxis?.tickValues;
  const xTicks = xAxis?.tickCount;

  const tickDomainsX = getDomainFromTicks(xTickValues);
  const dateColumn = isDateColumn(data.map((datum) => datum[xKey]));
  // Dates cross to the UI thread as epoch ms (dateColumn.ts).
  const ix = data.map((datum) => toBoundaryX(toXValue(datum[xKey])));
  const ixNum = ix.map((val, i) =>
    isNumericalData && typeof val === "number" ? val : i,
  );

  const isLogX = getAxisScaleFamily(xScaleType) === "log";
  const widenX = (value: number) =>
    isTemporal && timeScale
      ? widenTimeDomain(timeScale, value)
      : (isLogX && getSingleValueLogDomain(value)) || widenByOne(value);
  let singleX = NaN;
  let xInputBounds = getXScaleInputBounds({
    isNumericalData,
    ixNum,
    domain: domain?.x,
    tickDomain: tickDomainsX,
    widen: (value) => {
      singleX = value;
      return widenX(value);
    },
  });

  // Band layout. A log or factory x has no uniform step, so it keeps point
  // mode.
  const bandUnsupported =
    xScaleType.kind === "log" || xScaleType.kind === "factory";
  if (categoryLayout === "band" && bandUnsupported) {
    scaleWarnings.push(getBandIgnoredWarning());
  }
  const band =
    categoryLayout === "band" && !bandUnsupported
      ? getBandDomain({
          categorical: !isNumericalData,
          inputs: ixNum,
          domain: domain?.x,
          tickDomain: tickDomainsX,
          widen: widenX,
        })
      : undefined;
  if (band) xInputBounds = band.domain;
  if (isNumericalData && getAxisScaleFamily(xScaleType) === "log") {
    xInputBounds = applyLogFallback(xInputBounds, ixNum, () =>
      scaleWarnings.push(getLogFallbackWarning("xAxis", "domain")),
    );
  }

  if (xScaleType.kind === "factory") {
    // A factory takes the defaults of the preset it resembles (log if it
    // cannot place 0, a decade either side of a single value), then needs
    // a domain it can place.
    const fallback = reverseSpan(
      getYScaleDomain({
        yMin: NaN,
        yMax: NaN,
        yAxisScale: getAxisScaleFamily(xScaleType),
      }),
    );
    const single = xScaleType.zeroPlaceable
      ? null
      : getSingleValueLogDomain(singleX);
    const usable = getUsableDomain(
      xScaleType,
      single ? [single, fallback] : [xInputBounds, fallback],
    );
    if (usable) xInputBounds = usable;
    else xScaleType = toDomainFallback();
  }
  const xFallbackWarning = getScaleFallbackWarning("xAxis", xScaleType);
  if (xFallbackWarning) scaleWarnings.push(xFallbackWarning);
  const viewportX =
    viewport?.x && isNumericalData && getAxisScaleFamily(xScaleType) === "log"
      ? applyLogFallback(viewport.x, ixNum, () =>
          scaleWarnings.push(getLogFallbackWarning("xAxis", "viewport")),
        )
      : viewport?.x;

  const xPadStart =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.left;
  const xPadEnd =
    typeof domainPadding === "number" ? domainPadding : domainPadding?.right;
  // Under a static viewport the labels are measured over the window the
  // plot shows, at the width before the y axes take theirs (the final
  // window differs only by how far x padding reaches into the domain).
  const xTempScale = makeScale({
    inputBounds: xInputBounds,
    outputBounds: [0, rawChartWidth],
    axisScale: xScaleType,
    ...(viewportX && {
      viewport: viewportX,
      padStart: xPadStart,
      padEnd: xPadEnd,
    }),
  });

  // Fitting category labels measures them all, since any may be drawn.
  const fitsCategories =
    fitXTickCount &&
    !isNumericalData &&
    !xTickValues &&
    xTicks > 0 &&
    ix.length > 1 &&
    Boolean(xAxis.font || xAxis.labelRenderer);
  const categoryIndexes = ix.map((_, index) => index);
  const xTicksForLabelLayout = fitsCategories
    ? categoryIndexes
    : getXAxisTicks({
        isNumericalData,
        ix,
        tickCount: xTicks,
        tickValues: xTickValues,
        xScale: xTempScale,
        generateTicks: generateXTicks,
        window: viewportX
          ? getPlotWindow(xTempScale, [0, rawChartWidth])
          : undefined,
      });
  const xAxisLabelLayouts = xTicksForLabelLayout.map((xTick, index) => {
    const labelInput = toLabelValue(
      isNumericalData ? xTick : ix[xTick],
      dateColumn,
    );
    const labelValue = xAxis.formatXLabel
      ? xAxis.formatXLabel(labelInput)
      : String(labelInput ?? xTick);
    return getAxisLabelLayout({
      axis: "x",
      orientation: "vertical",
      value: labelInput,
      text: String(labelValue),
      index,
      font: xAxis.font,
      labelRenderer: xAxis.labelRenderer,
    });
  });
  const maxXLabelLayout = getMaxAxisLabelLayout(xAxisLabelLayouts);
  const xAxisGeometry = getXAxisGeometry({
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
  });
  // Every y axis has the same range: the x axis decides it.
  const yScaleRange = getPlotYRange(outputWindow, xAxisGeometry);

  // 1. Set up our y axes first...
  // Transform data for each y-axis configuration
  // A secondary axis without tickValues draws the first axis's ticks.
  let primary:
    | { ticks: readonly number[]; scale: ChartScale; isLinear: boolean }
    | undefined;
  const yAxesTransformed = mapNonEmpty(yAxes, (yAxis, index) => {
    const yTickValues = yAxis.tickValues;
    const yTicks = yAxis.tickCount;
    // Each end on its own: yAxis[i].domain, then the tickValues extent.
    const tickExtent = getDomainFromTicks(yAxis.tickValues);
    const tickDomainsY = [
      yAxis.domain?.[0] ?? tickExtent?.[0],
      yAxis.domain?.[1] ?? tickExtent?.[1],
    ] as const;

    const yKeysForAxis = yAxis.yKeys ?? yKeys;
    let scaleType = resolveAxisScale(yAxis.scale, axisScales?.yAxisScale);
    const { yMin, yMax } = getYScaleInputBounds({
      data,
      yKeys: yKeysForAxis,
      domain: domain?.y,
      tickDomain: tickDomainsY,
    });
    const axisName = `yAxis[${index}]`;
    const isLogFamily = getAxisScaleFamily(scaleType) === "log";
    const values = () =>
      data.flatMap((datum) => yKeysForAxis.map((key) => datum[key]));
    const [logMin, logMax] = isLogFamily
      ? applyLogFallback([yMin, yMax], values(), () =>
          scaleWarnings.push(getLogFallbackWarning(axisName, "domain")),
        )
      : [yMin, yMax];
    let yScaleDomain = getYScaleDomain({
      yMin: logMin,
      yMax: logMax,
      yAxisScale: getAxisScaleFamily(scaleType),
    });
    if (scaleType.kind === "factory") {
      // As for x: the resembling preset's defaults, then a placeable domain.
      const usable = getUsableDomain(scaleType, [
        yScaleDomain,
        getYScaleDomain({
          yMin: NaN,
          yMax: NaN,
          yAxisScale: getAxisScaleFamily(scaleType),
        }),
      ]);
      if (usable) {
        yScaleDomain = usable;
      } else {
        scaleType = toDomainFallback();
        yScaleDomain = getYScaleDomain({ yMin, yMax });
      }
    }
    const fallbackWarning = getScaleFallbackWarning(axisName, scaleType);
    if (fallbackWarning) scaleWarnings.push(fallbackWarning);
    // Only a bound taken from the data is niced. A bound from domain.y,
    // yAxis[i].domain or tickValues is kept as given, unless the domain had
    // to be replaced (a single value, or no valid log domain).
    const isUserMax =
      (domain?.y?.[1] ?? tickDomainsY[1]) !== undefined &&
      yScaleDomain[0] === yMax;
    const isUserMin =
      (domain?.y?.[0] ?? tickDomainsY[0]) !== undefined &&
      yScaleDomain[1] === yMin;

    const viewportY =
      viewport?.y && getAxisScaleFamily(scaleType) === "log"
        ? applyLogFallback(viewport.y, values(), () =>
            scaleWarnings.push(getLogFallbackWarning(axisName, "viewport")),
          )
        : viewport?.y;
    const padStart =
      typeof domainPadding === "number" ? domainPadding : domainPadding?.top;
    const padEnd =
      typeof domainPadding === "number" ? domainPadding : domainPadding?.bottom;
    const ownYScale = makeScale({
      inputBounds: yScaleDomain,
      outputBounds: yScaleRange,
      // Reverse viewport y values since canvas coordinates increase downward
      viewport: viewportY ? [viewportY[1], viewportY[0]] : undefined,
      isNice: [!isUserMax, !isUserMin],
      padEnd,
      padStart,
      axisScale: scaleType,
      onPaddingFallback: () =>
        scaleWarnings.push(getScalePaddingWarning(axisName)),
    });
    // A later linear axis that draws the first axis's tick heights takes a
    // domain that puts round values there, when nothing fixes its domain.
    const alignedDomain =
      index > 0 &&
      primary?.isLinear &&
      scaleType.kind === "linear" &&
      yTicks > 0 &&
      !yTickValues &&
      !yAxis.domain &&
      !domain?.y &&
      !viewport?.y
        ? getAlignedYDomain({
            primary,
            innerRange: getPaddedRange(yScaleRange, padStart, padEnd),
            dataMin: yMin,
            dataMax: yMax,
          })
        : null;
    const yScale = alignedDomain
      ? createScale("linear").domain(alignedDomain).range(ownYScale.range())
      : ownYScale;

    // Only this axis's keys.
    const yData = makeEmptySeries(yKeysForAxis);
    for (const key of yKeysForAxis) {
      yData[String(key)] = {
        i: data.map((datum) => toYValue(datum[key])),
        o: data.map((datum) => getYOutputValue(toYValue(datum[key]), yScale)),
      };
    }

    const yTicksNormalized = getYAxisTicks({
      index,
      tickValues: yTickValues,
      tickCount: yTicks,
      ownTicks: yTickValues
        ? downsampleTicks(yTickValues, yTicks)
        : getYScaleTicks(yScale, yTicks, viewport?.y && yScaleRange),
      scale: yScale,
      primary,
    });
    if (index === 0) {
      primary = {
        ticks: yTicksNormalized,
        scale: yScale,
        isLinear: scaleType.kind === "linear" && !viewport?.y,
      };
    }

    yKeys.forEach((yKey) => {
      const series = yKeysForAxis.includes(yKey)
        ? yData[String(yKey)]
        : undefined;
      if (series) {
        y[yKey].i = series.i;
        y[yKey].o = series.o;
      }
    });

    const yAxisLabelLayouts = yTicksNormalized.map((yTick, index) => {
      const label = yAxis?.formatYLabel?.(yTick) ?? String(yTick);
      return getAxisLabelLayout({
        axis: "y",
        orientation: "vertical",
        value: yTick,
        text: String(label),
        index,
        font: yAxis.font,
        labelRenderer: yAxis.labelRenderer,
      });
    });
    const geometry = getYAxisGeometry({
      side: yAxis.axisSide,
      labelPosition: yAxis.labelPosition,
      labelOffset: yAxis.labelOffset,
      hasTicks: yTicksNormalized.length > 0,
      labelWidth: getMaxAxisLabelLayout(yAxisLabelLayouts).width,
      titleOutset: getAxisTitleOutset(
        getAxisTitleLayout({ title: yAxis.title, font: yAxis.font }),
      ),
      tickLength: yAxis.tickLength,
      tickPosition: yAxis.tickPosition,
      fixedLabelWidth: yAxis.labelWidth,
    });

    return {
      yScale,
      scaleType,
      yTicksNormalized,
      yData,
      geometry,
    };
  });

  // 2. Then set up our x axis: the y axes decide its range.
  const { xRange: oRange, y: yAxesGeometry } = getCartesianAxisLayout({
    outputWindow,
    x: xAxisGeometry,
    y: yAxesTransformed.map(({ geometry }) => geometry),
  });
  const yAxesStacked = mapNonEmpty(
    yAxesTransformed,
    ({ yScale, scaleType, yTicksNormalized, yData }, index) => ({
      yScale,
      scaleType,
      yTicksNormalized,
      yData,
      edge: yAxesGeometry[index]?.edge ?? 0,
    }),
  );

  const xScale = makeScale({
    // if single data point, manually add upper & lower bounds so chart renders properly
    inputBounds: xInputBounds,
    outputBounds: oRange,
    viewport: viewportX,
    padStart: xPadStart,
    padEnd: xPadEnd,
    axisScale: xScaleType,
    onPaddingFallback: () =>
      scaleWarnings.push(getScalePaddingWarning("xAxis")),
  });

  // Normalize xTicks values either via the d3 scaleLinear ticks() function or our custom downSample function
  // For consistency we do it here, so we have both y and x ticks to pass to the axis generator
  const xPlotWindow = viewportX ? getPlotWindow(xScale, oRange) : undefined;
  // A fitting category axis labels every Nth category, counted from the
  // first category. Under a viewport N depends only on the category
  // spacing, so a pan keeps the same categories labelled.
  const xLabelFootprint = getLabelFootprint(
    maxXLabelLayout.width,
    maxXLabelLayout.height,
    labelRotate,
  );
  const xLabelFit: CategoryLabelFit | undefined = fitsCategories
    ? {
        stride: xPlotWindow
          ? getSpacedCategoryStride({
              step: ix.length > 1 ? Math.abs(xScale(1) - xScale(0)) : 0,
              footprint: xLabelFootprint,
              count: ix.length,
            })
          : getFittedCategoryStride({
              indexes: categoryIndexes,
              position: (index) => xScale(index),
              plot: oRange,
              labelWidth: maxXLabelLayout.width,
              footprint: xLabelFootprint,
            }),
        labelWidth: maxXLabelLayout.width,
        footprint: xLabelFootprint,
      }
    : undefined;
  const finalXTicksNormalized = getXAxisTicks({
    isNumericalData,
    ix,
    tickCount: xTicks,
    labelFit: xLabelFit,
    tickValues: xTickValues,
    xScale,
    generateTicks: generateXTicks,
    window: xPlotWindow,
    plot: oRange,
  });
  const xTickCount =
    xLabelFit === undefined ? xTicks : finalXTicksNormalized.length;

  const ox = ixNum.map((x) => xScale(x));

  return {
    ix,
    y,
    isNumericalData,
    isDateColumn: dateColumn,
    xScaleType,
    nonTemporalIndex,
    ox,
    categoryOrder: getPositionOrder(ox),
    dataOrder: toData && getDataOrder(toData, ix),
    xScale,
    // The plot ranges, before domain padding. Every y axis has the same one.
    xRange: oRange,
    yRange: yScaleRange,
    xTicksNormalized: finalXTicksNormalized,
    xTickCount,
    xLabelFit,
    yAxes: yAxesStacked,
    scaleWarnings,
    bandStep: band && getBandStepPx(xScale, band),
  };
};
