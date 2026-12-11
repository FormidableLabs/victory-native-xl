import React from "react";
import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import { CartesianChart, useChartTransformState } from "victory-native";

const data = [{ x: 1, y: 2 }];

export function TransformStateTypes() {
  const { state } = useChartTransformState({ scaleX: 2 });

  // Existing fields keep their types.
  const panActive: SharedValue<boolean> = state.panActive;
  const zoomActive: SharedValue<boolean> = state.zoomActive;
  const matrix: SharedValue<Matrix4> = state.matrix;
  // Deprecated, still present.
  const origin: SharedValue<{ x: number; y: number }> = state.origin;
  const offset: SharedValue<Matrix4> = state.offset;

  // New: the visible window in plot fractions, and the gesture phase.
  const window: SharedValue<{ x: [number, number]; y: [number, number] }> =
    state.window;
  const phase: SharedValue<"idle" | "gesturing" | "settling"> = state.phase;
  // @ts-expect-error the phase is a closed union
  const notAPhase: SharedValue<"panning"> = state.phase;

  void [panActive, zoomActive, matrix, origin, offset, window, phase];
  void notAPhase;

  return (
    <>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          pan: { dimensions: "x" },
          pinch: { dimensions: ["x"] },
          panBounds: { x: "data", y: [0, 10] },
          zoomLimits: { x: { min: 1, max: 8 }, y: { max: 2 } },
          overscroll: "clamp",
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{ panBounds: { x: [0, 100] } }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          // @ts-expect-error panBounds are a data range or "data"
          panBounds: { x: "visible" },
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          // @ts-expect-error `bounds` is `panBounds`
          bounds: { x: [0, 100] },
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          // @ts-expect-error `zoom` is `zoomLimits`
          zoom: { x: { max: 4 } },
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{ overscroll: "rubberBand", momentum: true }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          // @ts-expect-error overscroll is "clamp" or "rubberBand"
          overscroll: "bounce",
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          // @ts-expect-error zoom limits are scale factors
          zoomLimits: { x: { max: "4x" } },
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          momentum: { deceleration: 0.99 },
          snap: { x: "category", y: 5 },
        }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{
          momentum: true,
          // @ts-expect-error snap is "category" or a step in data units
          snap: { x: "tick" },
        }}
      >
        {() => null}
      </CartesianChart>
    </>
  );
}
