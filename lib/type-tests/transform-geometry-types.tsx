import React from "react";
import { CartesianChart, Pie, PolarChart } from "victory-native";
import type { ChartTransformState } from "../src/shared/viewport/useChartTransformState";

const data = [{ x: 1, y: 2 }];
const pie = [{ label: "a", value: 1, color: "red" }];

// transformConfig.geometry: Cartesian only.
export function TransformGeometryTypes({
  state,
}: {
  state: ChartTransformState;
}) {
  return (
    <>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{ geometry: "fixed" }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        transformConfig={{ geometry: "scale", momentum: true }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        transformState={state}
        // @ts-expect-error geometry is "scale" or "fixed"
        transformConfig={{ geometry: "screen" }}
      >
        {() => null}
      </CartesianChart>
      <PolarChart
        data={pie}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        // @ts-expect-error polar charts do not take geometry
        transformConfig={{ geometry: "fixed" }}
      >
        <Pie.Chart />
      </PolarChart>
    </>
  );
}
