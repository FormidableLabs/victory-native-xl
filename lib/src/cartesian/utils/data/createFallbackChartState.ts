import type { NumericalFields } from "../../../types";
import { makeEmptySeries } from "../../../utils/readField";
import { makeScale } from "../scales/makeScale";
import type { ResolvedAxisScale } from "../scales/resolveAxisScale";
import type { CartesianChartDataState } from "./transformResult";

const LINEAR: ResolvedAxisScale = { kind: "linear" };

/**
 * Helper for creating "fallback" chart state if there's no data.
 * Prevents crashes due to null/empty scales & arrays.
 */
export function createFallbackChartState<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
>(yKeys: readonly YK[]): CartesianChartDataState<YK> {
  const fallbackScale = makeScale({
    inputBounds: [0, 1],
    outputBounds: [0, 1],
  });

  return {
    yAxes: [
      {
        yScale: fallbackScale,
        scaleType: LINEAR,
        yTicksNormalized: [],
        yData: {},
        edge: 0,
      },
    ],
    xScale: fallbackScale,
    chartBounds: { left: 0, right: 0, top: 0, bottom: 0 },
    isNumericalData: false,
    isDateColumn: false,
    xScaleType: LINEAR,
    nonTemporalIndex: -1,
    xTicksNormalized: [],
    xTickCount: undefined,
    xLabelFit: undefined,
    scaleWarnings: [],
    bandStep: undefined,
    _tData: {
      ix: [],
      ox: [],
      y: makeEmptySeries(yKeys),
      dataOrder: undefined,
    },
  };
}
