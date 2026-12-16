import React from "react";
import { Pie, PolarChart, type PieSliceData } from "victory-native";
import { usePieSliceContext } from "../../../src/pie/contexts/PieSliceContext";

// The pie characterization grid: pies, donuts, gauges, counterclockwise sweeps,
// zero and negative values, one slice and a full circle. Each slice draws a
// Pie.Slice (static or animated), a Pie.SliceAngularInset and records its
// Pie.Label position. With padAngle, cornerRadius and animate unset these never
// change.

export const PIE_SIZE = { width: 320, height: 320 };

export const SLICE_COLORS = [
  "#e45756",
  "#4c78a8",
  "#f58518",
  "#54a24b",
  "#b279a2",
  "#72b7b2",
];
export const INSET_COLOR = "#ffffff";

export type PieDatum = { label: string; value: number; color: string };

export const pieRows = (values: number[]): PieDatum[] =>
  values.map((value, i) => ({
    label: String.fromCharCode(97 + i),
    value,
    color: SLICE_COLORS[i % SLICE_COLORS.length]!,
  }));

export type PieGridOptions = {
  innerRadius?: number | string;
  circleSweepDegrees?: number;
  startAngle?: number;
  size?: number;
  /** Pie.Slice animate (timing 300 ms). */
  animate?: boolean;
  /** Extra Pie.Chart props. */
  chartProps?: Pick<
    React.ComponentProps<typeof Pie.Chart>,
    "padAngle" | "cornerRadius"
  >;
  /** Called on every slice render with the slice's enter state. */
  enterProbe?: (state: EnterState) => void;
};

export type EnterState = {
  startAngle: number;
  entering: boolean;
  enterAngle: number;
};

function EnterProbe({ report }: { report: (state: EnterState) => void }) {
  const { slice, entering, enterAngle } = usePieSliceContext();
  report({ startAngle: slice.startAngle, entering, enterAngle });
  return null;
}

export type PieGridCapture = {
  slices: PieSliceData[];
  labels: { x: number; y: number; midAngle: number }[];
};

const ANIMATION = { type: "timing", duration: 300 } as const;

export function renderPieGridChart(
  data: PieDatum[],
  options: PieGridOptions,
  capture: PieGridCapture,
) {
  return (
    <PolarChart
      data={data}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      explicitSize={PIE_SIZE}
      headless
    >
      <Pie.Chart
        innerRadius={options.innerRadius}
        circleSweepDegrees={options.circleSweepDegrees}
        startAngle={options.startAngle}
        size={options.size}
        {...options.chartProps}
      >
        {({ slice }) => {
          capture.slices.push(slice);
          return (
            <>
              <Pie.Slice animate={options.animate ? ANIMATION : undefined}>
                <Pie.Label>
                  {(position) => {
                    capture.labels.push(position);
                    return null;
                  }}
                </Pie.Label>
              </Pie.Slice>
              <Pie.SliceAngularInset
                angularInset={{
                  angularStrokeWidth: 2,
                  angularStrokeColor: INSET_COLOR,
                }}
              />
              {options.enterProbe ? (
                <EnterProbe report={options.enterProbe} />
              ) : null}
            </>
          );
        }}
      </Pie.Chart>
    </PolarChart>
  );
}
