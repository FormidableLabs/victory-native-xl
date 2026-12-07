import * as React from "react";
import { CartesianChart } from "victory-native";

const DATA = [
  { category: "Audio", value: 42 },
  { category: "Books", value: 18 },
];

export function VerticalAxisTickTypes() {
  return (
    <CartesianChart
      data={DATA}
      xKey="category"
      yKeys={["value"]}
      xAxis={{
        tickLength: 6,
        tickPosition: "outset",
        tickWidth: 1,
        tickColor: "#111111",
      }}
      yAxis={[
        {
          tickLength: 4,
          tickPosition: "cross",
          tickWidth: 2,
          tickColor: "#222222",
          labelWidth: 48,
        },
      ]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function HorizontalAxisTickTypes() {
  return (
    <CartesianChart
      orientation="horizontal"
      data={DATA}
      xKey="category"
      yKeys={["value"]}
      xAxis={{ tickLength: 6, tickPosition: "inset" }}
      yAxis={[{ tickLength: 6, labelWidth: 72 }]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function RejectsUnknownTickPosition() {
  return (
    <CartesianChart
      data={DATA}
      xKey="category"
      yKeys={["value"]}
      // @ts-expect-error Tick position only accepts inset, outset, or cross.
      xAxis={{ tickPosition: "center" }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function RejectsXAxisLabelWidth() {
  return (
    <CartesianChart
      data={DATA}
      xKey="category"
      yKeys={["value"]}
      // @ts-expect-error labelWidth is a y axis prop.
      xAxis={{ labelWidth: 48 }}
    >
      {() => null}
    </CartesianChart>
  );
}

export function RejectsStringTickLength() {
  return (
    <CartesianChart
      data={DATA}
      xKey="category"
      yKeys={["value"]}
      // @ts-expect-error Tick length is a number.
      yAxis={[{ tickLength: "6" }]}
    >
      {() => null}
    </CartesianChart>
  );
}
