import React from "react";
import { Pie, PolarChart } from "victory-native";
import type { ChartTransformState } from "../src/shared/viewport/useChartTransformState";

const DATA = [{ label: "a", value: 1, color: "red" }];

export function PolarTransformConfigTypes({
  state,
}: {
  state: ChartTransformState;
}) {
  return (
    <>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        transformConfig={{
          pan: { activateAfterLongPress: 100, dimensions: "x" },
          pinch: { enabled: false },
          zoomLimits: { x: { min: 1, max: 4 }, y: { max: 2 } },
          panBounds: "canvas",
          overscroll: "clamp",
        }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        transformConfig={{
          panBounds: "canvas",
          overscroll: "rubberBand",
          momentum: { deceleration: 0.99 },
        }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        transformConfig={{
          momentum: true,
          // @ts-expect-error polar charts do not snap
          snap: { x: 10 },
        }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        // @ts-expect-error polar panBounds have no data units
        transformConfig={{ panBounds: { x: [0, 1] } }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        // @ts-expect-error polar panBounds have no "data" form
        transformConfig={{ panBounds: "data" }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        transformConfig={{
          // @ts-expect-error `bounds` is `panBounds`
          bounds: "canvas",
        }}
      >
        <Pie.Chart />
      </PolarChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        transformState={state}
        transformConfig={{
          // @ts-expect-error `zoom` is `zoomLimits`
          zoom: { x: { max: 4 } },
        }}
      >
        <Pie.Chart />
      </PolarChart>
    </>
  );
}
