import React from "react";
import { Pie, PolarChart, usePolarPressState } from "victory-native";
import type { PolarPressState } from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";

export const POLAR_SIZE = { width: 320, height: 320 };
export const POLAR_CENTER = { x: 160, y: 160 };

type Datum = { label: string; value: number; color: string };

/** Slices over [0, 36), [36, 108), [108, 216) and [216, 360) degrees. */
export const FOUR_SLICES: Datum[] = [
  { label: "a", value: 10, color: "#E45756" },
  { label: "b", value: 20, color: "#4C78A8" },
  { label: "c", value: 30, color: "#F58518" },
  { label: "d", value: 40, color: "#54A24B" },
];

/** A point at `angle` degrees (clockwise from 3 o'clock) and `radius` px. */
export const polarPoint = (angle: number, radius: number) => ({
  x: POLAR_CENTER.x + radius * Math.cos((angle * Math.PI) / 180),
  y: POLAR_CENTER.y + radius * Math.sin((angle * Math.PI) / 180),
});

/**
 * A pie (or, with `rings`, an outer ring of radius 160 over [120, 160] and
 * an inner pie of radius 100 over [40, 100]) pressed through
 * `chartPressState`.
 */
export const pressPolarChart = ({
  data = FOUR_SLICES,
  chartPressState,
  rings = false,
}: {
  data?: Datum[];
  chartPressState?: PolarPressState | PolarPressState[];
  rings?: boolean;
}) => (
  <PolarChart
    data={data}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={POLAR_SIZE}
    headless
    chartPressState={chartPressState}
  >
    {rings ? (
      <>
        <Pie.Chart innerRadius={120} />
        <Pie.Chart size={200} innerRadius={40} />
      </>
    ) : (
      <Pie.Chart />
    )}
  </PolarChart>
);

/**
 * Two equal rings over [120, 160] in one Fragment: ring A (`firstKey`,
 * `startAngle` 0) drawn under ring B (`startAngle` 90). A new `firstKey`
 * remounts ring A in the same place in the tree.
 */
export const overlappingRingsPolarChart = ({
  chartPressState,
  firstKey,
  tap = false,
}: {
  chartPressState: PolarPressState;
  firstKey: string;
  tap?: boolean;
}) => (
  <PolarChart
    data={FOUR_SLICES}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={POLAR_SIZE}
    headless
    chartPressState={chartPressState}
    chartPressConfig={tap ? { tap: true } : undefined}
  >
    <>
      <Pie.Chart key={firstKey} innerRadius={120} />
      <Pie.Chart innerRadius={120} startAngle={90} />
    </>
  </PolarChart>
);

/**
 * A chart whose press state comes from `usePolarPressState`; `onRender`
 * sees the hook's result on every render.
 */
export const HookPressedPolarChart = ({
  onRender,
}: {
  onRender: (press: ReturnType<typeof usePolarPressState>) => void;
}) => {
  const press = usePolarPressState();
  onRender(press);
  return pressPolarChart({ chartPressState: press.state });
};

/** A pie under `transformState`, with an optional `transformConfig`. */
export const transformedPolarChart = (
  transformState: ChartTransformState,
  transformConfig?: React.ComponentProps<typeof PolarChart>["transformConfig"],
) => (
  <PolarChart
    data={FOUR_SLICES}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={POLAR_SIZE}
    headless
    transformState={transformState}
    transformConfig={transformConfig}
  >
    <Pie.Chart />
  </PolarChart>
);

type PolarChartProps = React.ComponentProps<typeof PolarChart>;

/**
 * A donut over FOUR_SLICES (radius 160, hole 80, 10° pads) with the
 * selection props: `chartPressConfig`, `actionsRef` and an optional
 * `transformState` / `transformConfig`.
 */
export const selectionPolarChart = ({
  data = FOUR_SLICES,
  chartPressState,
  chartPressConfig,
  actionsRef,
  ref,
  transformState,
  transformConfig,
}: {
  data?: Datum[];
  chartPressState?: PolarPressState | PolarPressState[];
  chartPressConfig?: PolarChartProps["chartPressConfig"];
  actionsRef?: PolarChartProps["actionsRef"];
  ref?: PolarChartProps["ref"];
  transformState?: ChartTransformState;
  transformConfig?: PolarChartProps["transformConfig"];
}) => (
  <PolarChart
    ref={ref}
    data={data}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={POLAR_SIZE}
    headless
    chartPressState={chartPressState}
    chartPressConfig={chartPressConfig}
    actionsRef={actionsRef}
    transformState={transformState}
    transformConfig={transformConfig}
  >
    <Pie.Chart innerRadius={80} padAngle={10} />
  </PolarChart>
);

/**
 * A selection donut whose press state comes from `usePolarPressState` with
 * options; `onState` sees the hook's result on every render.
 */
export const HookSelectionPolarChart = ({
  initialSelectedIndex,
  onSelectionChange,
  actionsRef,
  onState,
}: {
  initialSelectedIndex?: number;
  onSelectionChange?: (index: number | null) => void;
  actionsRef?: PolarChartProps["actionsRef"];
  onState: (press: ReturnType<typeof usePolarPressState>) => void;
}) => {
  const press = usePolarPressState({ initialSelectedIndex, onSelectionChange });
  onState(press);
  return selectionPolarChart({ chartPressState: press.state, actionsRef });
};
