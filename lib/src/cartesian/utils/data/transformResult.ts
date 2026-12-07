import type {
  CategoryLabelFit,
  ChartBounds,
  ChartScale,
  NonEmptyArray,
  TransformedData,
  TransformedSeries,
} from "../../../types";
import type { ResolvedAxisScale } from "../scales/resolveAxisScale";
import type { DataOrder } from "./dataOrder";
import type { PositionOrder } from "./getPositionOrder";

/** One y axis after the input transform. */
export type TransformedYAxis = {
  yScale: ChartScale;
  scaleType: ResolvedAxisScale;
  yTicksNormalized: readonly number[];
  yData: Record<string, TransformedSeries>;
  /** Where the axis starts, outward from the plot edge on its side. */
  edge: number;
};

/**
 * What both input transforms return. On a horizontal chart "x" is still
 * the data's x column (drawn as categories on the left) and the y keys are
 * the values (drawn along the bottom).
 */
export type ChartTransformResult<
  YK extends PropertyKey,
  YAxis extends TransformedYAxis = TransformedYAxis,
> = TransformedData<YK> & {
  /** Whether the finite `ox` positions are sorted, for the point hit. */
  categoryOrder: PositionOrder;
  /** Set when the x sort moved a datum: sorted positions ↔ `data` indexes. */
  dataOrder: DataOrder | undefined;
  xScale: ChartScale;
  xRange: [number, number];
  yRange: [number, number];
  isNumericalData: boolean;
  /** The x column holds `Date`s; `ix` holds their epoch ms. */
  isDateColumn: boolean;
  /** The scale type of the axis along the bottom. */
  xScaleType: ResolvedAxisScale;
  /**
   * Under a time scale, the first x value it cannot place (the axis then
   * falls back to today's classification); otherwise -1. Always -1 on a
   * horizontal chart: time scales do not apply there.
   */
  nonTemporalIndex: number;
  xTicksNormalized: readonly number[];
  yAxes: NonEmptyArray<YAxis>;
  /** Development warnings about axis scale factories, one per axis and reason. */
  scaleWarnings: string[];
  /** The band step in pixels in band mode; `undefined` in point mode. */
  bandStep: number | undefined;
  /** Vertical charts: the x tick count the axis draws with. */
  xTickCount?: number;
  /** Vertical charts: how a category x axis that fits its labels picks them. */
  xLabelFit?: CategoryLabelFit;
};

/**
 * A chart's transformed data as `useCartesianChartData` keeps it: the plot
 * ranges become `chartBounds`, and what the marks and the press read moves
 * to `_tData`. With no data, `categoryOrder` is not set.
 */
export type CartesianChartDataState<YK extends PropertyKey> = Pick<
  ChartTransformResult<YK>,
  | "xTicksNormalized"
  | "xTickCount"
  | "xLabelFit"
  | "yAxes"
  | "xScale"
  | "isNumericalData"
  | "isDateColumn"
  | "xScaleType"
  | "nonTemporalIndex"
  | "scaleWarnings"
  | "bandStep"
> & {
  chartBounds: ChartBounds;
  _tData: TransformedData<YK> & {
    categoryOrder?: PositionOrder;
    dataOrder: DataOrder | undefined;
  };
};
