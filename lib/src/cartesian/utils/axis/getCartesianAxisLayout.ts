import type {
  AxisLabelPosition,
  AxisTickPosition,
  ChartBounds,
  PrimitiveViewWindow,
  XAxisSide,
  YAxisSide,
} from "../../../types";
import { getOffsetFromAngle } from "../../../utils/getOffsetFromAngle";
import type { AxisTitleLayout } from "./getAxisTitleLayout";

/**
 * Where an axis sits and how much space it takes. Every number that places an
 * axis element (labels, titles) or reserves space for it is computed here,
 * from plain measurements, so the chart transforms (plot ranges) and the axis
 * components (placement) agree.
 */
export type AxisGeometry<Side extends XAxisSide | YAxisSide> = {
  side: Side;
  labelPosition: AxisLabelPosition;
  /** Distance from the plot edge to this axis's line. */
  edge: number;
  /** Tick extent outward from the axis line. */
  tickOuter: number;
  /** Tick extent into the plot. */
  tickInner: number;
  /**
   * Reserved label size across the axis: the widest label (y) or the tallest
   * label (x). 0 when labels are inset or there are none.
   */
  labelColumn: number;
  labelOffset: number;
  /** Space the labels take between the axis line and the title. */
  labelOutset: number;
  /** x only: extra space for rotated outset labels. */
  rotateOffset: number;
  titleOutset: number;
  /** Total space this axis reserves on its side, from its line outward. */
  gutter: number;
};

export type XAxisGeometry = AxisGeometry<XAxisSide>;
export type YAxisGeometry = AxisGeometry<YAxisSide>;

export type AxisSideOutsets = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type AxisLayout = {
  /** Total space reserved per canvas side. */
  outsets: AxisSideOutsets;
  x: XAxisGeometry;
  /** One per y axis, in input order. */
  y: YAxisGeometry[];
};

/** A length prop, or undefined when it is unset, non-finite or negative. */
export const getAxisLength = (value: number | undefined) =>
  value !== undefined && Number.isFinite(value) && value >= 0
    ? value
    : undefined;

/** How far an axis's tick marks reach outward from and into the plot. */
export const getAxisTickExtents = ({
  tickLength,
  tickPosition = "outset",
}: {
  tickLength?: number;
  tickPosition?: AxisTickPosition;
}): Pick<AxisGeometry<XAxisSide | YAxisSide>, "tickOuter" | "tickInner"> => {
  const length = getAxisLength(tickLength) ?? 0;
  if (tickPosition === "inset") return { tickOuter: 0, tickInner: length };
  if (tickPosition === "cross") {
    return { tickOuter: length / 2, tickInner: length / 2 };
  }
  return { tickOuter: length, tickInner: 0 };
};

export const getAxisTitleOutset = (
  titleLayout: Pick<AxisTitleLayout, "hasContent" | "height" | "offset">,
) => (titleLayout.hasContent ? titleLayout.height + titleLayout.offset : 0);

/**
 * `hasTicks` is whether the axis has ticks to label (callers pass their own
 * test, e.g. `tickCount > 0` or a non-empty tick list); `labelWidth` is the
 * widest measured label; `edge` is where the axis starts (see
 * `getCartesianAxisLayout`). Tick marks reserve `tickOuter` and move outset
 * labels out by it; inset labels move in by `tickInner`.
 *
 * `fixedLabelWidth` (the `labelWidth` prop) fixes the outset label column:
 * it and the tick marks are reserved even with no ticks or labels, so charts
 * with the same settings share a plot edge. Wider labels overflow away from
 * the plot. It has no effect on inset labels.
 */
export const getYAxisGeometry = ({
  side,
  labelPosition,
  labelOffset,
  hasTicks,
  labelWidth,
  titleOutset,
  tickLength,
  tickPosition,
  fixedLabelWidth,
  edge = 0,
}: {
  side: YAxisSide;
  labelPosition: AxisLabelPosition;
  labelOffset: number;
  hasTicks: boolean;
  labelWidth: number;
  titleOutset: number;
  tickLength?: number;
  tickPosition?: AxisTickPosition;
  fixedLabelWidth?: number;
  edge?: number;
}): YAxisGeometry => {
  const fixedColumn =
    labelPosition === "outset" ? getAxisLength(fixedLabelWidth) : undefined;
  const isReserved = fixedColumn !== undefined;
  const hasOutsetLabels =
    isReserved || (labelPosition === "outset" && hasTicks && labelWidth > 0);
  const labelColumn = hasOutsetLabels ? fixedColumn ?? labelWidth : 0;
  const labelOutset = hasOutsetLabels ? labelColumn + labelOffset : 0;
  const { tickOuter, tickInner } =
    hasTicks || isReserved
      ? getAxisTickExtents({ tickLength, tickPosition })
      : { tickOuter: 0, tickInner: 0 };

  return {
    side,
    labelPosition,
    edge,
    tickOuter,
    tickInner,
    labelColumn,
    labelOffset,
    labelOutset,
    rotateOffset: 0,
    titleOutset,
    gutter: tickOuter + labelOutset + titleOutset,
  };
};

/**
 * `labelWidth` and `labelHeight` are the widest and tallest measured labels;
 * `labelRotate` is the label rotation in degrees. Tick marks reserve
 * `tickOuter` and move outset labels out by it; inset labels move in by
 * `tickInner`.
 */
export const getXAxisGeometry = ({
  side,
  labelPosition,
  labelOffset,
  hasTicks,
  labelWidth,
  labelHeight,
  labelRotate,
  titleOutset,
  tickLength,
  tickPosition,
}: {
  side: XAxisSide;
  labelPosition: AxisLabelPosition;
  labelOffset: number;
  hasTicks: boolean;
  labelWidth: number;
  labelHeight: number;
  labelRotate?: number;
  titleOutset: number;
  tickLength?: number;
  tickPosition?: AxisTickPosition;
}): XAxisGeometry => {
  const hasOutsetLabels =
    labelPosition === "outset" && hasTicks && labelWidth > 0;
  const labelColumn = hasOutsetLabels ? labelHeight : 0;
  const labelOutset = hasOutsetLabels ? labelColumn + labelOffset * 2 : 0;
  const rotateOffset =
    labelRotate && labelPosition === "outset"
      ? Math.abs(labelWidth * getOffsetFromAngle(labelRotate))
      : 0;

  const { tickOuter, tickInner } = hasTicks
    ? getAxisTickExtents({ tickLength, tickPosition })
    : { tickOuter: 0, tickInner: 0 };

  return {
    side,
    labelPosition,
    edge: 0,
    tickOuter,
    tickInner,
    labelColumn,
    labelOffset,
    labelOutset,
    rotateOffset,
    titleOutset,
    gutter: tickOuter + rotateOffset + titleOutset + labelOutset,
  };
};

/**
 * The plot ranges left inside `outputWindow` once each axis takes its gutter,
 * plus the total reserved per side. y axes take their gutters from the left
 * or right edge in input order; the x axis takes its gutter from the top or
 * bottom edge.
 *
 * y axes on the same side stack outward: the first is innermost (`edge` 0)
 * and each further one starts where the previous one's gutter ends.
 */
export const getCartesianAxisLayout = ({
  outputWindow,
  x,
  y,
}: {
  outputWindow: PrimitiveViewWindow;
  x: XAxisGeometry;
  y: YAxisGeometry[];
}): AxisLayout & { xRange: [number, number]; yRange: [number, number] } => {
  const xRange = getPlotXRange(outputWindow, y);
  const yRange = getPlotYRange(outputWindow, x);
  const sideEdges = { left: 0, right: 0 };
  const stackedY = y.map((axis) => {
    const edge = sideEdges[axis.side];
    sideEdges[axis.side] = edge + axis.gutter;
    return { ...axis, edge };
  });

  return {
    outsets: {
      left: xRange[0] - outputWindow.xMin,
      right: outputWindow.xMax - xRange[1],
      top: yRange[0] - outputWindow.yMin,
      bottom: outputWindow.yMax - yRange[1],
    },
    x,
    y: stackedY,
    xRange,
    yRange,
  };
};

/** The plot's x range once the y axes take their gutters. */
export const getPlotXRange = (
  outputWindow: Pick<PrimitiveViewWindow, "xMin" | "xMax">,
  yAxes: YAxisGeometry[],
): [number, number] => {
  let left = 0;
  let right = 0;
  yAxes.forEach((axis) => {
    if (axis.side === "left") {
      left += axis.gutter;
    } else if (axis.side === "right") {
      right += axis.gutter;
    }
  });

  return [outputWindow.xMin + left, outputWindow.xMax - right];
};

/** The plot's y range once the x axis takes its gutter. */
export const getPlotYRange = (
  outputWindow: Pick<PrimitiveViewWindow, "yMin" | "yMax">,
  xAxis: XAxisGeometry,
): [number, number] => {
  if (xAxis.side === "bottom") {
    return [outputWindow.yMin, outputWindow.yMax - xAxis.gutter];
  }
  if (xAxis.side === "top") {
    return [outputWindow.yMin + xAxis.gutter, outputWindow.yMax];
  }
  return [outputWindow.yMin, outputWindow.yMax];
};

type YPlacementGeometry = Pick<
  YAxisGeometry,
  "side" | "labelPosition" | "edge" | "tickOuter" | "tickInner" | "labelOffset"
>;

/**
 * Left x of a y axis label. Outset labels are right-aligned in the column on
 * the left and left-aligned on the right; inset labels start inside the plot.
 */
export const getYAxisLabelX = ({
  geometry,
  chartBounds,
  labelWidth,
}: {
  geometry: YPlacementGeometry;
  chartBounds: Pick<ChartBounds, "left" | "right">;
  labelWidth: number;
}) => {
  const { side, labelPosition, edge, tickOuter, tickInner, labelOffset } =
    geometry;
  if (side === "left") {
    return labelPosition === "outset"
      ? chartBounds.left - edge - tickOuter - (labelWidth + labelOffset)
      : chartBounds.left + tickInner + labelOffset;
  }
  return labelPosition === "outset"
    ? chartBounds.right + edge + tickOuter + labelOffset
    : chartBounds.right - tickInner - (labelWidth + labelOffset);
};

/** x of a y axis title's centre line (before the title is rotated). */
export const getYAxisTitleX = ({
  geometry,
  chartBounds,
  titleOffset,
}: {
  geometry: Pick<YAxisGeometry, "side" | "edge" | "tickOuter" | "labelOutset">;
  chartBounds: Pick<ChartBounds, "left" | "right">;
  titleOffset: number;
}) => {
  const { side, edge, tickOuter, labelOutset } = geometry;
  return side === "left"
    ? chartBounds.left - edge - tickOuter - labelOutset - titleOffset
    : chartBounds.right + edge + tickOuter + labelOutset + titleOffset;
};

/**
 * Where a y axis's tick marks run across the axis, in x: from the axis line
 * (the plot edge, or `edge` beyond it for a stacked axis) `tickOuter` outward
 * and `tickInner` into the plot.
 */
export const getYAxisTickSpan = ({
  geometry,
  chartBounds,
}: {
  geometry: Pick<YAxisGeometry, "side" | "edge" | "tickOuter" | "tickInner">;
  chartBounds: Pick<ChartBounds, "left" | "right">;
}) => {
  const { side, edge, tickOuter, tickInner } = geometry;
  return side === "left"
    ? {
        start: chartBounds.left - edge - tickOuter,
        end: chartBounds.left - edge + tickInner,
      }
    : {
        start: chartBounds.right + edge - tickInner,
        end: chartBounds.right + edge + tickOuter,
      };
};

/** Where an x axis's tick marks run across the axis, in y. */
export const getXAxisTickSpan = ({
  geometry,
  chartBounds,
}: {
  geometry: Pick<XAxisGeometry, "side" | "tickOuter" | "tickInner">;
  chartBounds: Pick<ChartBounds, "top" | "bottom">;
}) => {
  const { side, tickOuter, tickInner } = geometry;
  return side === "bottom"
    ? {
        start: chartBounds.bottom - tickInner,
        end: chartBounds.bottom + tickOuter,
      }
    : {
        start: chartBounds.top - tickOuter,
        end: chartBounds.top + tickInner,
      };
};

/** Where along the axis a label's tick can be for the label to show. */
export type AxisLabelFitRange = {
  min: number;
  max: number;
  /** Whether a tick exactly at `min` and `max` shows: both ends, or each. */
  inclusive: boolean | { min: boolean; max: boolean };
};

/**
 * Tick positions at which a y label shows under a live transform. A built-in
 * label fits while its first baseline is below `min` and its last baseline
 * above `max` (`baselineOffset` is the first baseline's offset from the
 * tick).
 *
 * A custom label that fit when it was generated (`fits`, the test
 * `canFitContent` makes: its box, centred on the tick, inside the plot) keeps
 * that range, so it hides once it would cross a plot edge. One that did not
 * fit was drawn as the renderer chose, so it shows while its tick is inside
 * the plot: at rest the labels shown are those a chart without a transform
 * draws.
 */
export const getYAxisLabelFitRange = (
  label:
    | {
        kind: "text";
        baselineOffset: number;
        lineCount: number;
        lineHeight: number;
        min: number;
        max: number;
      }
    | {
        kind: "custom";
        height: number;
        fits: boolean;
        chartBounds: Pick<ChartBounds, "top" | "bottom">;
        /** How far past each end a tick still shows. */
        tolerance?: number;
      },
): AxisLabelFitRange => {
  if (label.kind === "custom") {
    const inset = (label.fits ? label.height / 2 : 0) - (label.tolerance ?? 0);
    return {
      min: label.chartBounds.top + inset,
      max: label.chartBounds.bottom - inset,
      inclusive: true,
    };
  }
  const { baselineOffset, lineCount, lineHeight, min, max } = label;
  return {
    min: min - baselineOffset,
    max: max - baselineOffset - (lineCount - 1) * lineHeight,
    inclusive: false,
  };
};

/**
 * The lowest a built-in y label's last baseline can sit under a live
 * transform. Without a viewport it is the bottom of the y domain, which
 * moves with the transform. Under a static `viewport.y` the domain
 * reaches past the plot, so it is the plot bottom: at identity the labels
 * shown are the static chart's.
 */
export const getYAxisTextFitMax = ({
  domainBottom,
  plotBottom,
  staticViewport,
}: {
  domainBottom: number;
  plotBottom: number;
  staticViewport: boolean;
}) => (staticViewport ? plotBottom : domainBottom);

/**
 * A fit range narrowed to the plot's extent along the axis, inclusive: a
 * tick on a plot edge is drawn by a chart without a transform, so it may
 * show here too.
 */
export const clipAxisLabelFitRange = (
  range: AxisLabelFitRange,
  plot: { min: number; max: number },
): AxisLabelFitRange => {
  const { inclusive } = range;
  const minInclusive =
    typeof inclusive === "boolean" ? inclusive : inclusive.min;
  const maxInclusive =
    typeof inclusive === "boolean" ? inclusive : inclusive.max;
  const isMinFromRange = range.min >= plot.min;
  const isMaxFromRange = range.max <= plot.max;
  return {
    min: isMinFromRange ? range.min : plot.min,
    max: isMaxFromRange ? range.max : plot.max,
    inclusive: {
      min: isMinFromRange ? minInclusive : true,
      max: isMaxFromRange ? maxInclusive : true,
    },
  };
};

/**
 * Baseline and top of an x axis label's first line. `plotTop` and
 * `plotBottom` are the plot rect's edges (`chartBounds`), where the tick
 * marks sit, never the y scale's domain ends: under a y viewport those lie
 * outside the plot. Outset labels on the bottom hang from `chartBottom`.
 */
export const getXAxisLabelY = ({
  geometry,
  plotTop,
  plotBottom,
  chartBottom,
  labelHeight,
  fontSize,
}: {
  geometry: Pick<
    XAxisGeometry,
    "side" | "labelPosition" | "tickOuter" | "tickInner" | "labelOffset"
  >;
  plotTop: number;
  plotBottom: number;
  chartBottom: number;
  labelHeight: number;
  fontSize: number;
}) => {
  const { side, labelPosition, tickOuter, tickInner, labelOffset } = geometry;
  const multilineOffset = Math.max(0, labelHeight - fontSize);

  if (side === "bottom" && labelPosition === "outset") {
    const top = chartBottom + tickOuter + labelOffset;
    return { baselineY: top + fontSize, topY: top };
  }
  if (side === "bottom") {
    const bottom = plotBottom - tickInner - labelOffset;
    return { baselineY: bottom - multilineOffset, topY: bottom - labelHeight };
  }
  if (labelPosition === "outset") {
    const bottom = plotTop - tickOuter - labelOffset;
    return { baselineY: bottom - multilineOffset, topY: bottom - labelHeight };
  }
  return {
    baselineY: plotTop + tickInner + fontSize + labelOffset,
    topY: plotTop + tickInner + labelOffset,
  };
};

/**
 * How a rotated x label turns: the point it rotates about (`labelCenterX`
 * on its first baseline, raised by a quarter of the font size on top axes)
 * and how far it then moves across the axis so the rotated label clears the
 * axis line the way the unrotated one does. No rotation without an angle.
 */
export const getXAxisLabelRotation = ({
  side,
  labelPosition,
  labelRotate,
  labelCenterX,
  baselineY,
  labelWidth,
  fontSize,
}: {
  side: XAxisSide;
  labelPosition: AxisLabelPosition;
  labelRotate?: number;
  labelCenterX: number;
  baselineY: number;
  labelWidth: number;
  fontSize: number;
}): { origin?: { x: number; y: number }; rotateOffset: number } => {
  if (!labelRotate) return { rotateOffset: 0 };
  const shift = Math.abs((labelWidth / 2) * getOffsetFromAngle(labelRotate));
  if (side === "bottom") {
    return {
      origin: { x: labelCenterX, y: baselineY },
      rotateOffset: labelPosition === "outset" ? shift : -shift,
    };
  }
  return {
    origin: { x: labelCenterX, y: baselineY - fontSize / 4 },
    rotateOffset: labelPosition === "inset" ? shift : -shift,
  };
};

/**
 * Baseline of an x axis title's first line, past the tick marks and the
 * labels, including the room reserved for rotated labels.
 */
export const getXAxisTitleY = ({
  geometry,
  chartBounds,
  titleLayout,
}: {
  geometry: Pick<
    XAxisGeometry,
    "side" | "tickOuter" | "labelOutset" | "rotateOffset"
  >;
  chartBounds: Pick<ChartBounds, "top" | "bottom">;
  titleLayout: Pick<AxisTitleLayout, "offset" | "fontSize" | "height">;
}) => {
  const { side, tickOuter, labelOutset, rotateOffset } = geometry;
  if (side === "bottom") {
    return (
      chartBounds.bottom +
      tickOuter +
      labelOutset +
      rotateOffset +
      titleLayout.offset +
      titleLayout.fontSize
    );
  }
  return (
    chartBounds.top -
    tickOuter -
    labelOutset -
    rotateOffset -
    titleLayout.offset -
    Math.max(0, titleLayout.height - titleLayout.fontSize)
  );
};
