import * as React from "react";
import {
  CartesianChart,
  type AxisTickPosition,
  type ChartPressStateOptions,
  type PanTransformGestureConfig,
  type PinchTransformGestureConfig,
  type ViewportInput,
  useChartPressState,
  useChartTransformState,
} from "victory-native";

const data = [{ x: new Date(0), y: 1 }];

const pressOptions: ChartPressStateOptions = { initialSelectedIndex: 0 };
const pan: PanTransformGestureConfig = { dimensions: "x", activeOffsetX: 10 };
const pinch: PinchTransformGestureConfig = { dimensions: ["x", "y"] };
const tickPosition: AxisTickPosition = "inset";
const viewport: ViewportInput = { x: [new Date(0), new Date(1)], y: [0, 2] };

// @ts-expect-error a tick position is one of "inset", "outset", "cross"
const wrongTickPosition: AxisTickPosition = "middle";
void wrongTickPosition;
// @ts-expect-error the pre-release names "inside" and "outside" are gone
const oldTickPosition: AxisTickPosition = "outside";
void oldTickPosition;

export function PublicTypeExportsFixture() {
  const { state } = useChartPressState({ x: 0, y: { y: 0 } }, pressOptions);
  const { state: transformState } = useChartTransformState();
  return (
    <CartesianChart
      chartPressState={state}
      transformState={transformState}
      transformConfig={{ pan, pinch }}
      viewport={viewport}
      data={data}
      xKey="x"
      yKeys={["y"]}
      xAxis={{ tickPosition }}
    >
      {() => null}
    </CartesianChart>
  );
}
