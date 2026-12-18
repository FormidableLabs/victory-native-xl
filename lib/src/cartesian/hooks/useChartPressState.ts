import * as React from "react";
import {
  makeMutable,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
} from "react-native-reanimated";
import type { InputFieldType } from "../../types";
import { getInitialSelection } from "../../shared/press/pressStates";
import {
  type ChartPressStateOptions,
  useInitialSelectionWarning,
  usePressSelection,
} from "../../shared/press/usePressSelection";
import { createChartPressState } from "../utils/press/chartPressStateInit";

export const useChartPressState = <Init extends ChartPressStateInit>(
  initialValues: Init,
  options?: ChartPressStateOptions,
): {
  state: ChartPressState<{ x: ChartPressX<Init["x"]>; y: Init["y"] }>;
  isActive: boolean;
  isSelected: boolean;
} => {
  const keys = Object.keys(initialValues.y).join(",");
  const initialSelectedIndex = options?.initialSelectedIndex;

  // The shared values are created once per set of y keys; the init values are
  // captured when they are created. When the keys change, new state replaces
  // the old one during render (React's "adjust state while rendering").
  const [created, setCreated] = React.useState(() => ({
    keys,
    state: createChartPressState<{ x: ChartPressX<Init["x"]>; y: Init["y"] }>(
      initialValues,
      makeMutable,
      initialSelectedIndex,
    ),
  }));
  let state = created.state;
  if (created.keys !== keys) {
    const next = {
      keys,
      state: createChartPressState<{
        x: ChartPressX<Init["x"]>;
        y: Init["y"];
      }>(initialValues, makeMutable, initialSelectedIndex),
    };
    setCreated(next);
    state = next.state;
  }

  useInitialSelectionWarning("useChartPressState", initialSelectedIndex);
  const isActive = useIsPressActive(state);
  const isSelected = usePressSelection(
    state,
    getInitialSelection(initialSelectedIndex),
    options?.onSelectionChange,
  );

  return { state, isActive, isSelected };
};

export type ChartPressStateInit = {
  x: InputFieldType;
  y: Record<string, number>;
};
type IsUnion<T, U = T> = T extends unknown
  ? [U] extends [T]
    ? false
    : true
  : never;

/** A single number or string literal, the type an `as const` init gives. */
type IsUnitLiteral<X> = X extends number | string
  ? Record<never, never> extends Record<X, 0>
    ? false
    : true
  : false;

/** The primitive a single literal widens to; `never` for any other type. */
type WidenedUnit<X> =
  true extends IsUnion<X>
    ? never
    : IsUnitLiteral<X> extends true
      ? X extends number
        ? number
        : string
      : never;

/**
 * The x type of the state `useChartPressState` returns. A single literal
 * (from an init written `as const`) widens to `number` or `string`, so the
 * chart accepts the state; a union of literals, a branded type and a template
 * literal are kept. A union with `X`, so an `X` value is always one.
 */
export type ChartPressX<X> = X | WidenedUnit<X>;

// An interface, not an object type: TypeScript compares `PressState` by its
// x type, so generic code can return the hook's state as `ChartPressState<I>`.
// An object type alias over `Init` would compare the inits, and that fails.
interface PressState<X, YKey extends PropertyKey> {
  /** A finger (or the hover pointer) drives the state. */
  isActive: SharedValue<boolean>;
  /** The state holds a selection; when no finger drives it, it shows it. */
  isSelected: SharedValue<boolean>;
  /**
   * The index in `data` of the datum the state shows, also when the chart
   * draws `data` sorted by x; -1 when it shows none.
   */
  matchedIndex: SharedValue<number>;
  x: {
    value: SharedValue<X>;
    position: SharedValue<number>;
  };
  y: Record<
    YKey,
    { value: SharedValue<number>; position: SharedValue<number> }
  >;
  /** The index in `yKeys` of the series the press names; -1 for none. */
  yIndex: SharedValue<number>;
}

/** Typed by the init's x and its y keys. */
export type ChartPressState<Init extends ChartPressStateInit> = PressState<
  Init["x"],
  keyof Init["y"]
>;

const useIsPressActive = <Init extends ChartPressStateInit>(
  value: ChartPressState<Init>,
) => {
  const [isPressActive, setIsPressActive] = React.useState(false);

  useAnimatedReaction(
    () => value.isActive.value,
    (val, oldVal) => {
      if (val !== oldVal) runOnJS(setIsPressActive)(val);
    },
    [value.isActive],
  );

  return isPressActive;
};
