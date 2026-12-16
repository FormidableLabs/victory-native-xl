import * as React from "react";
import { Pie, PolarChart, type PieSliceData } from "victory-native";

// `Pie.Chart` takes `padAngle` and `cornerRadius`; the matching `PieSliceData`
// fields are optional, so hand-built slices without them still type-check.

const DATA = [
  { label: "a", value: 3, color: "#2563eb" },
  { label: "b", value: 1, color: "#f97316" },
];

export function PaddedPie() {
  return (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      <Pie.Chart innerRadius="50%" padAngle={4} cornerRadius={8}>
        {({ slice }) => {
          const pad: number | undefined = slice.padAngle;
          const corner: number | undefined = slice.cornerRadius;
          return pad === undefined || corner === undefined ? (
            <Pie.Slice />
          ) : (
            <Pie.Slice />
          );
        }}
      </Pie.Chart>
    </PolarChart>
  );
}

declare const center: PieSliceData["center"];

export const handBuiltSlice: PieSliceData = {
  center,
  color: "#2563eb",
  endAngle: 90,
  innerRadius: 0,
  label: "a",
  radius: 100,
  sliceIsEntireCircle: false,
  startAngle: 0,
  sweepAngle: 90,
  value: 1,
};

export const paddedSlice: PieSliceData = {
  ...handBuiltSlice,
  padAngle: 2,
  cornerRadius: 6,
};

// @ts-expect-error padAngle is a number of degrees.
export const badPad = <Pie.Chart padAngle="4" />;

// @ts-expect-error cornerRadius is a number of pixels.
export const badCorner = <Pie.Chart cornerRadius="8" />;

// The padAngle and cornerRadius snippets of
// website/docs/polar/pie/pie-charts.md and the animate snippet of
// pie-slice.md compile.

export function DocsPaddedGauge() {
  return (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      <Pie.Chart
        innerRadius="60%"
        startAngle={180}
        circleSweepDegrees={180}
        padAngle={4}
      />
    </PolarChart>
  );
}

export function DocsRoundedDonut() {
  return (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      <Pie.Chart innerRadius="55%" cornerRadius={8} padAngle={3} />
    </PolarChart>
  );
}

export function DocsAnimatedSlices() {
  return (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      <Pie.Chart innerRadius="50%">
        {() => <Pie.Slice animate={{ type: "timing", duration: 500 }} />}
      </Pie.Chart>
    </PolarChart>
  );
}

export function SliceIndexFixture() {
  return (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      <Pie.Chart>
        {({ slice }) => {
          const index: number = slice.index;
          const handBuilt: PieSliceData = { ...slice };
          // @ts-expect-error a hand-built slice may have no index
          const required: number = handBuilt.index;
          void required;
          return index === 0 ? <Pie.Slice /> : <Pie.Slice opacity={0.5} />;
        }}
      </Pie.Chart>
    </PolarChart>
  );
}
