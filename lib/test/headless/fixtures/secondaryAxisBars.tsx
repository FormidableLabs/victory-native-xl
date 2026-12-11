import React from "react";
import type { SkFont } from "react-native-skia";
import {
  Bar,
  BarGroup,
  CartesianChart,
  StackedBar,
  type CartesianChartRef,
  type ChartPressState,
  type PointsArray,
} from "victory-native";

// A vertical chart with two y axes: `temp` on the first (its 0 inside the
// plot), `vol` and `vol2` on the second (all positive). Bars of the second
// axis's keys should start at that axis's 0.

export const SECONDARY_AXIS_DATA = [
  { x: 0, temp: -8, vol: 20, vol2: 10 },
  { x: 1, temp: 6, vol: 40, vol2: 20 },
  { x: 2, temp: -3, vol: 80, vol2: 5 },
  { x: 3, temp: 10, vol: 100, vol2: 15 },
];

export const AXIS_COLORS = { temp: "#ff0000", vol: "#0000ff", vol2: "#00ff00" };
export const VOL_LABEL_COLOR = "#ff00ff";

/**
 * - `split`: `temp` on the first axis, `vol` and `vol2` on the second.
 * - `lastWins`: `temp` is listed on both axes; the last one places it.
 */
export type SecondaryAxisLayout = "split" | "lastWins";

const Y_AXES: Record<
  SecondaryAxisLayout,
  { yKeys: ("temp" | "vol" | "vol2")[]; axisSide?: "left" | "right" }[]
> = {
  split: [{ yKeys: ["temp"] }, { yKeys: ["vol", "vol2"], axisSide: "right" }],
  lastWins: [
    { yKeys: ["temp"] },
    { yKeys: ["temp", "vol", "vol2"], axisSide: "right" },
  ],
};

export type SecondaryAxisCapture = {
  /** The first y axis's pixel for 0. */
  firstZero?: number;
  points?: Record<"temp" | "vol" | "vol2", PointsArray>;
  inheritedPoints?: PointsArray;
  inheritedVolPoints?: PointsArray;
};

export function renderSecondaryAxisBars(
  mark: "Bar" | "BarGroup" | "StackedBar",
  capture: SecondaryAxisCapture,
  {
    layout = "split",
    barKey = "vol",
    font,
  }: {
    layout?: SecondaryAxisLayout;
    barKey?: "temp" | "vol";
    font?: SkFont;
  } = {},
) {
  return (
    <CartesianChart
      data={SECONDARY_AXIS_DATA}
      xKey="x"
      yKeys={["temp", "vol", "vol2"]}
      yAxis={Y_AXES[layout]}
      domainPadding={{ left: 40, right: 40 }}
      explicitSize={{ width: 320, height: 240 }}
      headless
    >
      {({ points, chartBounds, yScale }) => {
        capture.firstZero = yScale(0);
        capture.points = points;
        switch (mark) {
          case "Bar":
            return (
              <Bar
                points={points[barKey]}
                chartBounds={chartBounds}
                color={AXIS_COLORS[barKey]}
              />
            );
          case "BarGroup":
            return (
              <BarGroup chartBounds={chartBounds}>
                <BarGroup.Bar points={points.temp} color={AXIS_COLORS.temp} />
                <BarGroup.Bar
                  points={points.vol}
                  color={AXIS_COLORS.vol}
                  labels={
                    font
                      ? { position: "right", font, color: VOL_LABEL_COLOR }
                      : undefined
                  }
                />
              </BarGroup>
            );
          case "StackedBar":
            return (
              <StackedBar
                points={[points.vol, points.vol2]}
                chartBounds={chartBounds}
                colors={[AXIS_COLORS.vol, AXIS_COLORS.vol2]}
              />
            );
        }
      }}
    </CartesianChart>
  );
}

// A key named like an `Object.prototype` member, on the first axis only.
export const INHERITED_KEY_DATA = SECONDARY_AXIS_DATA.map(
  ({ x, temp, vol }) => ({
    x,
    valueOf: temp,
    vol,
  }),
);

export function renderInheritedKeyBar(capture: SecondaryAxisCapture) {
  return (
    <CartesianChart
      data={INHERITED_KEY_DATA}
      xKey="x"
      yKeys={["valueOf", "vol"]}
      yAxis={[{ yKeys: ["valueOf"] }, { yKeys: ["vol"], axisSide: "right" }]}
      domainPadding={{ left: 40, right: 40 }}
      explicitSize={{ width: 320, height: 240 }}
      headless
    >
      {({ points, chartBounds, yScale }) => {
        capture.firstZero = yScale(0);
        capture.inheritedPoints = points.valueOf;
        capture.inheritedVolPoints = points.vol;
        return (
          <Bar
            points={points.valueOf}
            chartBounds={chartBounds}
            color={AXIS_COLORS.temp}
          />
        );
      }}
    </CartesianChart>
  );
}

export type SecondaryAxisPressState = ChartPressState<{
  x: number;
  y: { temp: number; vol: number; vol2: number };
}>;

export type SecondaryAxisPressRef = React.RefObject<CartesianChartRef<
  SecondaryAxisPressState | undefined
> | null>;

/**
 * - `stackSecond`: the stack (`vol`, `vol2`) on the second axis, listed
 *   first in `yKeys`; `temp` alone on the first axis.
 * - `stackSecondApart`: as `stackSecond`, with `temp` between the stack's
 *   keys in `yKeys`.
 * - `stackFirst`: the stack on the first axis; `temp` alone on the second.
 */
export type SecondaryAxisPressLayout =
  | "stackSecond"
  | "stackSecondApart"
  | "stackFirst";

type PressKey = "temp" | "vol" | "vol2";

const STACK_SECOND_AXES: {
  yKeys: PressKey[];
  axisSide?: "left" | "right";
}[] = [{ yKeys: ["temp"] }, { yKeys: ["vol", "vol2"], axisSide: "right" }];

const PRESS_LAYOUTS: Record<
  SecondaryAxisPressLayout,
  {
    yKeys: PressKey[];
    yAxis: { yKeys: PressKey[]; axisSide?: "left" | "right" }[];
  }
> = {
  stackSecond: { yKeys: ["vol", "vol2", "temp"], yAxis: STACK_SECOND_AXES },
  stackSecondApart: {
    yKeys: ["vol", "temp", "vol2"],
    yAxis: STACK_SECOND_AXES,
  },
  stackFirst: {
    yKeys: ["vol", "vol2", "temp"],
    yAxis: [{ yKeys: ["vol", "vol2"] }, { yKeys: ["temp"], axisSide: "right" }],
  },
};

/** A `StackedBar` of `vol` and `vol2` with a press state, on `layout`. */
export function renderSecondaryAxisStackPress(
  layout: SecondaryAxisPressLayout,
  state: SecondaryAxisPressState,
  chartRef: SecondaryAxisPressRef,
  capture: SecondaryAxisCapture,
) {
  return (
    <CartesianChart
      ref={chartRef}
      data={SECONDARY_AXIS_DATA}
      xKey="x"
      yKeys={PRESS_LAYOUTS[layout].yKeys}
      yAxis={PRESS_LAYOUTS[layout].yAxis}
      domainPadding={{ left: 40, right: 40 }}
      explicitSize={{ width: 320, height: 240 }}
      headless
      chartPressState={state}
    >
      {({ points, chartBounds, yScale }) => {
        capture.firstZero = yScale(0);
        capture.points = points;
        return (
          <StackedBar
            points={[points.vol, points.vol2]}
            chartBounds={chartBounds}
            colors={[AXIS_COLORS.vol, AXIS_COLORS.vol2]}
          />
        );
      }}
    </CartesianChart>
  );
}
