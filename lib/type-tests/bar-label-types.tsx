import * as React from "react";
import {
  Bar,
  BarGroup,
  HorizontalBar,
  HorizontalBarGroup,
  type BarLabelConfig,
  type BarLabelContext,
  type ChartBounds,
  type MaybeNumber,
  type PointsArray,
} from "victory-native";

const POINTS: PointsArray = [];
const CHART_BOUNDS: ChartBounds = {
  left: 0,
  right: 100,
  top: 0,
  bottom: 100,
};

const invalidBarLabels = {
  position: "top",
  font: null,
  // @ts-expect-error Bar label formatters receive MaybeNumber values.
  formatLabel: (value: string) => value,
} satisfies React.ComponentProps<typeof Bar>["labels"];

void invalidBarLabels;

export function BarLabelConfigTypes() {
  return (
    <Bar
      points={POINTS}
      chartBounds={CHART_BOUNDS}
      labels={{
        position: "top",
        font: null,
        rotate: -45,
        formatLabel: (value) => (value == null ? "missing" : value.toFixed(0)),
      }}
    />
  );
}

export function HorizontalBarLabelConfigTypes() {
  return (
    <HorizontalBar
      points={POINTS}
      chartBounds={CHART_BOUNDS}
      labels={{
        position: "right",
        font: null,
        rotate: 90,
        formatLabel: (value) => (value == null ? "" : `${value}%`),
      }}
    />
  );
}

// The formatter's second argument is the label context, and both types are root
// exports.

export function BarLabelContextTypes() {
  const format: BarLabelConfig["formatLabel"] = (value, context) => {
    const datumIndex: number = context.datumIndex;
    const seriesIndex: number = context.seriesIndex;
    // `InputFieldType`, which is not a root export.
    const xValue: number | string = context.xValue;
    const lowerValue: MaybeNumber = context.lowerValue;
    // @ts-expect-error The x value is a number or a string, never a Date.
    const date: Date = context.xValue;
    void [datumIndex, seriesIndex, xValue, lowerValue, date];
    return value == null ? "" : String(value);
  };
  const context: BarLabelContext = {
    datumIndex: 0,
    seriesIndex: 0,
    xValue: "a",
  };
  void [format, context];
  return (
    <Bar
      points={POINTS}
      chartBounds={CHART_BOUNDS}
      labels={{
        position: "top",
        font: null,
        formatLabel: (value, ctx) => `${ctx.xValue}: ${value ?? ""}`,
      }}
    />
  );
}

export function OneArgumentFormatterStillCompiles() {
  const labels: BarLabelConfig = {
    position: "left",
    font: null,
    formatLabel: (value) => String(value),
  };
  return (
    <HorizontalBar points={POINTS} chartBounds={CHART_BOUNDS} labels={labels} />
  );
}

// `labels` on group children.

export function GroupLabelTypes() {
  return (
    <>
      <BarGroup chartBounds={CHART_BOUNDS}>
        <BarGroup.Bar
          points={POINTS}
          labels={{
            position: "top",
            font: null,
            formatLabel: (value, { seriesIndex }) => `${seriesIndex}:${value}`,
          }}
        />
        <BarGroup.Bar points={POINTS} />
      </BarGroup>
      <HorizontalBarGroup chartBounds={CHART_BOUNDS}>
        <HorizontalBarGroup.Bar
          points={POINTS}
          labels={{ position: "right", font: null }}
        />
      </HorizontalBarGroup>
      <BarGroup chartBounds={CHART_BOUNDS}>
        <BarGroup.Bar
          points={POINTS}
          // @ts-expect-error A label config needs a position and a font.
          labels={{ color: "red" }}
        />
        <BarGroup.Bar points={POINTS} />
      </BarGroup>
    </>
  );
}
