import type { SharedValue } from "react-native-reanimated";
import type { PressAdapter } from "../../shared/press/types";
import type { PolarHitLayer } from "./getPolarPressHit";
import {
  applyPolarPressOutputs,
  applyPolarPressSelections,
  type PolarPressContext,
} from "./applyPolarPressOutputs";
import type { PolarPressState } from "./polarPressState";
import {
  getPolarPressSelectionContext,
  type PolarPressOptions,
} from "./polarPressSelection";

/**
 * The press machine's adapter for a polar chart: hit tests read the
 * registered hit layers, the selection keys (labels) and the
 * chartPressConfig options. Build it once per set of shared values.
 */
export const createPolarPressAdapter = ({
  layers,
  pressKeys,
  pressOptions,
}: {
  layers: SharedValue<PolarHitLayer[]>;
  pressKeys: SharedValue<(number | string)[]>;
  pressOptions: SharedValue<PolarPressOptions>;
}): PressAdapter<PolarPressContext, PolarPressState> => ({
  getContext: (transform) => {
    "worklet";
    return { layers: layers.value, transform };
  },
  getSelection: (ctx) => {
    "worklet";
    return getPolarPressSelectionContext(
      ctx,
      pressKeys.value,
      pressOptions.value,
    );
  },
  applyOutputs: (model, ctx, states) => {
    "worklet";
    applyPolarPressOutputs(model, ctx, states);
  },
  applySelections: (model, ctx, states) => {
    "worklet";
    applyPolarPressSelections(model, ctx, states);
  },
  dataLength: () => {
    "worklet";
    return pressKeys.value.length;
  },
});
