import React from "react";
import {
  CartesianChart,
  type CartesianChartRef,
  type ChartPressState,
  type Scale,
  useChartPressState,
} from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";
import { MOUNTED_SIZE } from "./mountedCharts";

export type SelectionRow = { x: string; y: number };
export type SelectionState = ChartPressState<{ x: string; y: { y: number } }>;
export type SelectionRef = React.RefObject<CartesianChartRef<
  SelectionState | undefined
> | null>;

/** Five categories, a to e. */
export const SELECTION_ROWS: SelectionRow[] = "abcde"
  .split("")
  .map((x, i) => ({ x, y: i + 1 }));

/** The same categories with c moved to the front. */
export const ROTATED_ROWS: SelectionRow[] = ["c", "a", "b", "d", "e"].map(
  (x) => SELECTION_ROWS.find((row) => row.x === x)!,
);

type ChartProps = {
  rows: SelectionRow[];
  state?: SelectionState;
  chartRef?: SelectionRef;
  onScaleChange?: (xScale: Scale) => void;
  chartPressConfig?: {
    tap?: boolean | { maxDistance?: number };
    selectOnRelease?: boolean;
  };
  transformState?: ChartTransformState;
  transformConfig?: { pinch?: { enabled?: boolean } };
};

/** A headless chart that owns `state` (when given) as its press state. */
export const selectionChart = ({
  rows,
  state,
  chartRef,
  onScaleChange,
  chartPressConfig,
  transformState,
  transformConfig,
}: ChartProps) => (
  <CartesianChart
    data={rows}
    xKey="x"
    yKeys={["y"]}
    explicitSize={MOUNTED_SIZE}
    headless
    chartPressState={state}
    ref={chartRef}
    onScaleChange={onScaleChange}
    chartPressConfig={chartPressConfig}
    transformState={transformState}
    transformConfig={transformConfig}
  >
    {() => null}
  </CartesianChart>
);

/** The same chart with its press state from `useChartPressState`. */
export function HookSelectionChart({
  rows,
  chartRef,
  initialSelectedIndex,
  onSelectionChange,
  onState,
  onScaleChange,
}: Omit<ChartProps, "state"> & {
  initialSelectedIndex?: number;
  onSelectionChange?: (index: number | null) => void;
  onState: (press: { state: SelectionState; isSelected: boolean }) => void;
}) {
  const press = useChartPressState(
    { x: "", y: { y: 0 } },
    { initialSelectedIndex, onSelectionChange },
  );
  onState(press);
  return selectionChart({
    rows,
    state: press.state,
    chartRef,
    onScaleChange,
  });
}
