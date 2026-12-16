import React from "react";
import type { SkFont } from "react-native-skia";
import { Pie, PolarChart, type PieSliceData } from "victory-native";
import { PIE_SIZE, pieRows } from "./pieGrid";

export const PROP_COLOR = "#123456";
export const CHILD_COLOR = "#654321";

/**
 * A four-slice pie whose slices pass `label` to `Pie.Slice`:
 * `"prop"` with `radiusOffset` 0.7, `"text"` with a `text` per slice, and
 * `"child"` with a `Pie.Label` child as well.
 */
export function renderPieLabelPropChart(
  mode: "prop" | "text" | "child",
  font: SkFont,
  slices: PieSliceData[],
) {
  return (
    <PolarChart
      data={pieRows([4, 3, 2, 1])}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      explicitSize={PIE_SIZE}
      headless
    >
      <Pie.Chart>
        {({ slice }) => {
          slices.push(slice);
          if (mode === "child") {
            return (
              <Pie.Slice label={{ font, color: PROP_COLOR }}>
                <Pie.Label font={font} color={CHILD_COLOR} />
              </Pie.Slice>
            );
          }
          return (
            <Pie.Slice
              label={
                mode === "prop"
                  ? { font, color: PROP_COLOR, radiusOffset: 0.7 }
                  : { font, color: PROP_COLOR, text: `${slice.value} items` }
              }
            />
          );
        }}
      </Pie.Chart>
    </PolarChart>
  );
}

/** A four-slice pie whose labels are numbers (years), drawn by `Pie.Slice`. */
export function renderNumberLabelPieChart(
  font: SkFont,
  slices: PieSliceData[],
) {
  const data = [2021, 2022, 2023, 2024].map((year, i) => ({
    year,
    value: 4 - i,
    color: "#336699",
  }));
  return (
    <PolarChart
      data={data}
      labelKey="year"
      valueKey="value"
      colorKey="color"
      explicitSize={PIE_SIZE}
      headless
    >
      <Pie.Chart>
        {({ slice }) => {
          slices.push(slice);
          return <Pie.Slice label={{ font, color: PROP_COLOR }} />;
        }}
      </Pie.Chart>
    </PolarChart>
  );
}
