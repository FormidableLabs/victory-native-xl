import * as React from "react";
import { type SharedValue, useSharedValue } from "react-native-reanimated";
import {
  CartesianChart,
  type CartesianActionsHandle,
  type CartesianChartRef,
  type ViewportInput,
  type ViewportMoveOptions,
  useChartPressState,
} from "victory-native";

const data = [{ x: 0, y: 1 }];

export function MutableActionsRefTypeFixture() {
  const { state } = useChartPressState({ x: 0, y: { y: 0 } });
  const actionsRef = React.useRef<CartesianActionsHandle<typeof state> | null>(
    null,
  );

  return (
    <CartesianChart
      actionsRef={actionsRef}
      chartPressState={state}
      data={data}
      xKey="x"
      yKeys={["y"]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function SharedValueActionsRefTypeFixture() {
  const { state } = useChartPressState({ x: 0, y: { y: 0 } });
  const actionsRef = useSharedValue<CartesianActionsHandle<
    typeof state
  > | null>(null);

  return (
    <CartesianChart
      actionsRef={actionsRef}
      chartPressState={state}
      data={data}
      xKey="x"
      yKeys={["y"]}
    >
      {() => null}
    </CartesianChart>
  );
}

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const assertType = <T extends true>(_value?: T) => {};

export function SelectionActionsTypeFixture() {
  const { state, isActive, isSelected } = useChartPressState(
    { x: 0, y: { y: 0 } },
    {
      initialSelectedIndex: 0,
      onSelectionChange: (index) => {
        assertType<Equal<typeof index, number | null>>();
      },
    },
  );
  assertType<Equal<typeof isActive, boolean>>();
  assertType<Equal<typeof isSelected, boolean>>();
  assertType<Equal<typeof state.isSelected, SharedValue<boolean>>>();
  useChartPressState({ x: 0, y: { y: 0 } }, {});
  // @ts-expect-error the initial selection is a data index
  useChartPressState({ x: 0, y: { y: 0 } }, { initialSelectedIndex: "a" });
  // @ts-expect-error a selection by value is not an API
  useChartPressState({ x: 0, y: { y: 0 } }, { selectedIndex: 0 });

  // With a press state: the press actions, on top of the chart actions.
  type PressHandle = CartesianActionsHandle<typeof state>;
  assertType<
    Equal<
      PressHandle["handleTouch"],
      (v: typeof state, x: number, y: number) => void
    >
  >();
  assertType<
    Equal<PressHandle["select"], (v: typeof state, index: number) => void>
  >();
  assertType<
    Equal<
      PressHandle["selectAt"],
      (v: typeof state, x: number, y: number) => void
    >
  >();
  assertType<Equal<PressHandle["clearSelection"], (v: typeof state) => void>>();
  assertType<
    Equal<
      keyof PressHandle,
      | "selectAt"
      | "handleTouch"
      | "select"
      | "clearSelection"
      | "setViewport"
      | "resetViewport"
    >
  >();

  // A state with a string `x` (a category axis) gets them too; its handle
  // used to be `never`.
  const { state: labelState } = useChartPressState({ x: "", y: { y: 0 } });
  type LabelHandle = CartesianActionsHandle<typeof labelState | undefined>;
  assertType<
    Equal<LabelHandle["select"], (v: typeof labelState, index: number) => void>
  >();

  // Without one: the chart actions and no press methods, no longer
  // `never`.
  type ChartHandle = CartesianActionsHandle;
  assertType<Equal<[ChartHandle] extends [never] ? true : false, false>>();
  assertType<Equal<keyof ChartHandle, "setViewport" | "resetViewport">>();
  const chartHandle: ChartHandle = {
    setViewport: () => {},
    resetViewport: () => {},
  };
  // @ts-expect-error no press state, no press actions
  chartHandle.select;

  // The viewport actions are there with and without a press state.
  type ViewportArgs = Parameters<ChartHandle["setViewport"]>;
  assertType<Equal<Parameters<PressHandle["setViewport"]>, ViewportArgs>>();
  assertType<Equal<ViewportArgs[0], ViewportInput>>();
  assertType<Equal<ViewportArgs[1], ViewportMoveOptions | undefined>>();
  assertType<
    Equal<
      Parameters<PressHandle["resetViewport"]>,
      Parameters<ChartHandle["resetViewport"]>
    >
  >();
  chartHandle.setViewport({ x: [new Date(0), new Date(1)] });
  chartHandle.setViewport({ y: [0, 10] }, { animate: true });
  chartHandle.setViewport({ x: [0, 5] }, { animate: { duration: 150 } });
  chartHandle.resetViewport();
  chartHandle.resetViewport({ animate: true });
  // @ts-expect-error y is in value units: a Date is never right there
  chartHandle.setViewport({ y: [new Date(0), new Date(1)] });
  // @ts-expect-error a window bound is a number (or a Date on x)
  chartHandle.setViewport({ y: ["0", "10"] });
  // @ts-expect-error animate is a boolean or { duration }
  chartHandle.resetViewport({ animate: 300 });

  // The chart's `ref` takes the press state type, with or without
  // `| undefined`.
  const ref = React.useRef<CartesianChartRef<typeof state>>(null);
  const undefinedRef =
    React.useRef<CartesianChartRef<typeof state | undefined>>(null);
  ref.current?.actions.select(state, 1);
  ref.current?.actions.selectAt(state, 10, 20);
  ref.current?.actions.clearSelection(state);
  // @ts-expect-error selectAt takes a canvas point
  ref.current?.actions.selectAt(state, 1);
  // @ts-expect-error `clear` is `clearSelection`
  ref.current?.actions.clear(state);
  // @ts-expect-error select takes a data index
  ref.current?.actions.select(state, "a");
  ref.current?.actions.setViewport({ x: [0, 1] });
  ref.current?.actions.resetViewport({ animate: true });

  return (
    <>
      <CartesianChart
        ref={ref}
        chartPressState={state}
        data={data}
        xKey="x"
        yKeys={["y"]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        ref={undefinedRef}
        chartPressState={state}
        data={data}
        xKey="x"
        yKeys={["y"]}
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

// Without a press state the chart takes a ref to the chart actions alone,
// mutable or shared, and its `ref` takes `CartesianChartRef`: the viewport
// actions need no press state.
export function ChartActionsRefTypeFixture() {
  const actionsRef = React.useRef<CartesianActionsHandle | null>(null);
  const sharedRef = useSharedValue<CartesianActionsHandle | null>(null);
  const ref = React.useRef<CartesianChartRef>(null);
  actionsRef.current?.setViewport({ x: [0, 1] });
  ref.current?.actions.resetViewport({ animate: true });

  return (
    <>
      <CartesianChart
        actionsRef={actionsRef}
        ref={ref}
        data={data}
        xKey="x"
        yKeys={["y"]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        actionsRef={sharedRef}
        data={data}
        xKey="x"
        yKeys={["y"]}
        orientation="horizontal"
      >
        {() => null}
      </CartesianChart>
    </>
  );
}
