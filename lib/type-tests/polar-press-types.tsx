import React from "react";
import { Gesture } from "react-native-gesture-handler";
import { useSharedValue, type SharedValue } from "react-native-reanimated";
import type { CanvasRef } from "react-native-skia";
import {
  Pie,
  PolarChart,
  useChartPressState,
  usePolarPressState,
  type ChartPressPanConfig,
  type PolarActionsHandle,
  type PolarActionsRef,
  type PolarChartRef,
  type PolarPressState,
} from "victory-native";
import type { GestureHandlerConfig } from "../src/types";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const assertType = <T extends true>(_value?: T) => {};

const DATA = [{ label: "a", value: 1, color: "red" }];

export function PolarPressTypes() {
  const press = usePolarPressState();
  const second = usePolarPressState();
  const cartesian = useChartPressState({ x: 0, y: { value: 0 } });

  assertType<
    Equal<
      typeof press,
      { state: PolarPressState; isActive: boolean; isSelected: boolean }
    >
  >();
  assertType<Equal<PolarPressState["isActive"], SharedValue<boolean>>>();
  assertType<Equal<PolarPressState["isSelected"], SharedValue<boolean>>>();
  assertType<Equal<PolarPressState["matchedIndex"], SharedValue<number>>>();
  assertType<Equal<PolarPressState["value"], SharedValue<number>>>();
  assertType<Equal<PolarPressState["angle"], SharedValue<number>>>();
  assertType<Equal<PolarPressState["radius"], SharedValue<number>>>();
  assertType<
    Equal<
      PolarPressState["centroid"],
      { x: SharedValue<number>; y: SharedValue<number> }
    >
  >();

  // Hook options, actions.
  const selected = usePolarPressState({
    initialSelectedIndex: 0,
    onSelectionChange: (index: number | null) => void index,
  });
  // @ts-expect-error initialSelectedIndex is a data index
  usePolarPressState({ initialSelectedIndex: "a" });
  assertType<
    Equal<
      PolarActionsHandle,
      {
        select: (state: PolarPressState, index: number) => void;
        clearSelection: (state: PolarPressState) => void;
      } & {
        resetViewport: (options?: {
          animate?: boolean | { duration?: number };
        }) => void;
      }
    >
  >();
  const actionsRef = React.useRef<PolarActionsHandle>(null);
  const sharedActions = useSharedValue<PolarActionsHandle | null>(null);
  const refs: PolarActionsRef[] = [actionsRef, sharedActions];
  void refs;
  actionsRef.current?.select(selected.state, 0);
  actionsRef.current?.clearSelection(selected.state);
  // @ts-expect-error `clear` is `clearSelection`
  actionsRef.current?.clear(selected.state);
  actionsRef.current?.resetViewport({ animate: { duration: 200 } });
  // @ts-expect-error polar windows have no data units: no setViewport
  actionsRef.current?.setViewport;
  // @ts-expect-error a Cartesian press state is not a polar one
  actionsRef.current?.select(cartesian.state, 0);

  const chartRef = React.useRef<PolarChartRef>(null);
  assertType<
    Equal<
      PolarChartRef,
      { canvas: CanvasRef | null; actions: PolarActionsHandle }
    >
  >();
  chartRef.current?.actions.select(selected.state, 0);
  void chartRef.current?.canvas?.makeImageSnapshot();
  // @ts-expect-error the ref holds the actions under `actions`
  chartRef.current?.select(selected.state, 0);

  const pan: ChartPressPanConfig = { activateAfterLongPress: 120 };
  const config: GestureHandlerConfig = { touchAction: "pan-y" };
  return (
    <>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={press.state}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={[press.state, second.state]}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={press.state}
        chartPressConfig={{ pan }}
        customGestures={Gesture.Race(Gesture.Tap())}
        gestureHandlerConfig={config}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        // @ts-expect-error a Cartesian press state is not a polar one
        chartPressState={cartesian.state}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        // @ts-expect-error PolarChart has no gestureLongPressDelay
        gestureLongPressDelay={100}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={selected.state}
        chartPressConfig={{ tap: true, selectOnRelease: true, hover: true }}
        actionsRef={actionsRef}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={selected.state}
        actionsRef={sharedActions}
        ref={chartRef}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={selected.state}
        // @ts-expect-error a polar tap has no maxDistance
        chartPressConfig={{ tap: { maxDistance: 10 } }}
      >
        <Pie.Chart />
      </PolarChart>
    </>
  );
}
