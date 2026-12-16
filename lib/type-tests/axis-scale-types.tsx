import * as React from "react";
import {
  CartesianChart,
  useChartPressState,
  useChartTransformState,
  type XAxisScaleType,
} from "victory-native";

const DATA = [
  { day: 1, price: 10, volume: 1000 },
  { day: 2, price: 12, volume: 1200 },
];

export function PerAxisScaleTypes() {
  return (
    <CartesianChart
      data={DATA}
      xKey="day"
      yKeys={["price", "volume"]}
      xAxis={{ scale: "log" }}
      yAxis={[
        { yKeys: ["price"], scale: "linear" },
        { yKeys: ["volume"], scale: "log", axisSide: "right" },
      ]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function AcceptsDeprecatedAxisScales() {
  return (
    <CartesianChart
      data={DATA}
      xKey="day"
      yKeys={["price"]}
      axisOptions={{ axisScales: { xAxisScale: "linear", yAxisScale: "log" } }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function RejectsTimeOnYAxis() {
  return (
    <CartesianChart
      data={DATA}
      xKey="day"
      yKeys={["price"]}
      // @ts-expect-error A y axis is linear or log; time scales are x-only.
      yAxis={[{ scale: "time" }]}
    >
      {() => null}
    </CartesianChart>
  );
}

const DATED = [
  { date: new Date(Date.UTC(2026, 0, 1)), price: 10 },
  { date: new Date(Date.UTC(2026, 0, 2)), price: 12 },
];

export function TimeScalesOnXAxis() {
  const utc: XAxisScaleType = "utc";
  const time: XAxisScaleType = "time";
  // @ts-expect-error The x union is linear, log, time or utc.
  const band: XAxisScaleType = "band";
  void [utc, time, band];

  return (
    <CartesianChart
      data={DATED}
      xKey="date"
      yKeys={["price"]}
      xAxis={{ scale: "utc" }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function XKeyNamesADateColumn() {
  return (
    <CartesianChart
      data={DATED}
      xKey="date"
      yKeys={["price"]}
      xAxis={{
        scale: "time",
        formatXLabel: (label) => {
          // The label edge gets the Date back for a Date column.
          const date: Date = label;
          return date.toISOString();
        },
      }}
    >
      {({ points }) => {
        // Points stay in ms past the boundary.
        const xValue: number | string = points.price[0]!.xValue;
        void xValue;
        return null;
      }}
    </CartesianChart>
  );
}

export function DateInputsOnX() {
  const { state } = useChartTransformState();
  const start = new Date(Date.UTC(2026, 0, 1));
  const end = new Date(Date.UTC(2026, 0, 31));

  return (
    <CartesianChart
      data={DATED}
      xKey="date"
      yKeys={["price"]}
      xAxis={{ scale: "utc", tickValues: [start, end.getTime()] }}
      domain={{ x: [start, end] }}
      viewport={{ x: [start, end.getTime()] }}
      transformState={state}
      transformConfig={{ panBounds: { x: [start, end] } }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function DateInputsStayOffY() {
  const start = new Date(Date.UTC(2026, 0, 1));

  return (
    <CartesianChart
      data={DATED}
      xKey="date"
      yKeys={["price"]}
      // @ts-expect-error Dates are x-only inputs.
      domain={{ y: [start, 20] }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function PressStateStaysNumeric() {
  // Press x lives on the UI thread, so it stays a number (epoch ms).
  const { state } = useChartPressState({ x: 0, y: { price: 0 } });
  // @ts-expect-error A Date cannot be a press-state initial x.
  useChartPressState({ x: new Date(), y: { price: 0 } });

  return (
    <CartesianChart
      data={DATED}
      xKey="date"
      yKeys={["price"]}
      chartPressState={state}
    >
      {() => null}
    </CartesianChart>
  );
}
