import type {
  ChartPressState,
  ChartPressStateInit,
} from "../../hooks/useChartPressState";
import { getChartPressStateInit } from "./chartPressStateInit";

/**
 * Return a press state to init: inactive, no match, positions 0, and the x and
 * y values `useChartPressState` was created with. A state built by hand,
 * without that hook, has no init values and keeps its current values.
 */
export const resetChartPressState = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
) => {
  "worklet";
  const init = getChartPressStateInit(state);
  state.isActive.value = false;
  state.matchedIndex.value = -1;
  state.yIndex.value = -1;
  state.x.position.value = 0;
  if (init) state.x.value.value = init.x;

  for (const key in state.y) {
    state.y[key].position.value = 0;
    const value = init?.y[key];
    if (value !== undefined) state.y[key].value.value = value;
  }
};
