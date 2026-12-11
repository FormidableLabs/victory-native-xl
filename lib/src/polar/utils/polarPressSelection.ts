import { getChartTouchCoordinates } from "../../shared/press/getChartTouchCoordinates";
import type { PressSelectionContext } from "../../shared/press/reduceChartPress";
import type { PolarPressContext } from "./applyPolarPressOutputs";
import { getPolarPressHit } from "./getPolarPressHit";
import { getPolarTapHit } from "./getPolarTapHit";

/** The `PolarChart` `chartPressConfig` options the reducer reads. */
export type PolarPressOptions = {
  tap: boolean;
  selectOnRelease: boolean;
  hover: boolean;
  pinchEnabled: boolean;
};

export const DEFAULT_POLAR_PRESS_OPTIONS: PolarPressOptions = {
  tap: false,
  selectOnRelease: false,
  hover: false,
  pinchEnabled: false,
};

/**
 * The reducer's selection context for a polar chart: keys are the labelKey
 * values, pointers invert through the transform, the press hit is by angle, and
 * the tap and hover hits are the drawn slice.
 */
export const getPolarPressSelectionContext = (
  ctx: PolarPressContext,
  keys: readonly (number | string)[],
  options: PolarPressOptions = DEFAULT_POLAR_PRESS_OPTIONS,
): PressSelectionContext => {
  "worklet";
  const toCanvas = (pointer: { x: number; y: number }) => {
    "worklet";
    return getChartTouchCoordinates({
      touch: pointer,
      transform: ctx.transform,
    });
  };
  return {
    keys,
    tap: { enabled: options.tap, maxDistance: Infinity },
    selectOnRelease: options.selectOnRelease,
    hover: options.hover,
    pinchEnabled: options.pinchEnabled,
    toCanvas,
    nearest: (point) => {
      "worklet";
      return getPolarPressHit(point, ctx.layers).matchedIndex;
    },
    tapHit: (pointer) => {
      "worklet";
      return getPolarTapHit(toCanvas(pointer), ctx.layers);
    },
    hoverMisses: (pointer) => {
      "worklet";
      return getPolarTapHit(toCanvas(pointer), ctx.layers) === -1;
    },
  };
};

/**
 * The selection keys of a polar chart's data: the labelKey values, in data
 * order. Labels that are neither numbers nor strings key by their string.
 */
export const getPolarPressKeys = (
  data: readonly Record<string, unknown>[],
  labelKey: string,
): (number | string)[] =>
  data.map((datum) => {
    const label = datum[labelKey];
    return typeof label === "number" || typeof label === "string"
      ? label
      : String(label);
  });
