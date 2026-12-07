import type { SharedValue } from "react-native-reanimated";
import type { PressAdapter } from "../../../shared/press/types";
import type {
  ChartPressState,
  ChartPressStateInit,
} from "../../hooks/useChartPressState";
import {
  type ChartPressData,
  type ChartPressLayout,
  getChartPressTouchContext,
} from "./applyChartPressTouch";
import {
  type ChartPressOptions,
  getChartPressSelectionContext,
} from "./chartPressSelection";
import type { ChartHitShape } from "./getChartShapeTapHit";
import {
  applyPressOutputs,
  applyPressSelections,
  type PressContext,
} from "./cartesianPressOutputs";

/**
 * The press machine's adapter for a Cartesian chart: hit tests read the
 * published data and layout, the chartPressConfig options and the shapes
 * the marks registered. Build it once per set of shared values.
 */
export const createCartesianPressAdapter = <Init extends ChartPressStateInit>({
  tData,
  pressLayout,
  pressOptions,
  hitShapes,
}: {
  tData: { readonly value: ChartPressData };
  pressLayout: SharedValue<ChartPressLayout>;
  pressOptions: SharedValue<ChartPressOptions>;
  hitShapes: SharedValue<ChartHitShape[]>;
}): PressAdapter<PressContext, ChartPressState<Init>> => ({
  getContext: (transform) => {
    "worklet";
    return {
      ...getChartPressTouchContext(tData.value, pressLayout.value),
      transform,
    };
  },
  getSelection: (ctx, report) => {
    "worklet";
    return getChartPressSelectionContext(
      ctx,
      pressOptions.value,
      hitShapes.value,
      report,
    );
  },
  applyOutputs: (model, ctx, states) => {
    "worklet";
    applyPressOutputs(model, ctx, states);
  },
  applySelections: (model, ctx, states) => {
    "worklet";
    applyPressSelections(model, ctx, states);
  },
  dataLength: () => {
    "worklet";
    return tData.value.ix.length;
  },
});
