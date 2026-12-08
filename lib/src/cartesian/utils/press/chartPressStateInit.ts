import type { SharedValue } from "react-native-reanimated";
import type {
  ChartPressState,
  ChartPressStateInit,
} from "../../hooks/useChartPressState";
import {
  createPressSelectedIndex,
  getInitialSelection,
} from "../../../shared/press/pressStates";
import { mapRecord } from "../../../utils/mapRecord";

// The hook's initial values ride along on the press state under an internal
// key, so the chart can restore them on the UI thread. It is deliberately not
// part of the public `ChartPressState` type. States built by hand (without
// `useChartPressState`) have no init and keep their values on reset.
const INIT_KEY = "__chartPressStateInit";

/** The hook's initial values, as the press state keeps them. */
type PressStateInit<Init extends ChartPressStateInit> = {
  x: Init["x"];
  y: Init["y"];
};

type WithInit<Init extends ChartPressStateInit> = ChartPressState<Init> & {
  [INIT_KEY]?: PressStateInit<Init>;
};

/**
 * `initialSelectedIndex` is a selection the chart resolves once it has
 * data: `isSelected` true and `matchedIndex` the index, with
 * positions and values at init until then. Anything but a non-negative
 * integer selects nothing.
 */
export const createChartPressState = <Init extends ChartPressStateInit>(
  initialValues: Init,
  makeValue: <T>(value: T) => SharedValue<T>,
  initialSelectedIndex?: number,
): ChartPressState<Init> => {
  // Annotated: a property read on a generic value has the constraint's type.
  const initialYs: Init["y"] = initialValues.y;
  const y = mapRecord(initialYs, (value) => ({
    value: makeValue<number>(value),
    position: makeValue(0),
  }));

  const selected = getInitialSelection(initialSelectedIndex);
  const state: WithInit<Init> = {
    isActive: makeValue(false),
    isSelected: makeValue(selected !== null),
    matchedIndex: makeValue(selected ?? -1),
    x: {
      value: makeValue(initialValues.x),
      position: makeValue(0),
    },
    y,
    yIndex: makeValue(-1), // used for stacked bar charts
    [INIT_KEY]: { x: initialValues.x, y: { ...initialValues.y } },
    ...createPressSelectedIndex(makeValue, selected),
  };

  return state;
};

export const getChartPressStateInit = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
): PressStateInit<Init> | undefined => {
  "worklet";
  const withInit: WithInit<Init> = state;
  return withInit[INIT_KEY];
};
