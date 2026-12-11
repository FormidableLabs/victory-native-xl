import * as React from "react";
import { Gesture } from "react-native-gesture-handler";
import {
  CartesianChart,
  PolarChart,
  type CartesianChartRef,
  type ChartTransformConfig,
  type ViewportInput,
  useChartPressState,
  useChartTransformState,
} from "victory-native";

// Inputs declared outside JSX with `as const` are readonly; the chart takes
// them as they are.
type Row = { day: number; high: number };
const ROWS: readonly Row[] = [{ day: 0, high: 2 }];
const FROZEN = [{ day: 0, high: 2 }] as const;
const DOMAIN = { x: [0, 10], y: [0] } as const;
const DATE_DOMAIN = { x: [new Date(0)], y: [0, 10] } as const;
const VIEWPORT = { x: [2, 6], y: [0, 4] } as const;
const DATE_VIEWPORT = { x: [new Date(0), new Date(1)] } as const;
const PAN_BOUNDS_CONFIG = {
  pan: { dimensions: "x" },
  panBounds: { x: [-0.5, 9.5], y: "data" },
} as const;
const PAN_BOUNDS_Y = { panBounds: { y: [0, 10] } } as const;

// `ChartTransformConfig` names the prop, so a config needs no cast.
const SATISFIED = {
  pan: { dimensions: "x" },
  panBounds: { x: [-0.5, 9.5] },
  geometry: "fixed",
} satisfies ChartTransformConfig;
const ANNOTATED: ChartTransformConfig = { panBounds: { x: [0, 1] } };

export function ReadonlyInputsFixture() {
  const { state } = useChartTransformState();
  const press = useChartPressState({ x: 0, y: { high: 0 } });
  const ref = React.useRef<CartesianChartRef>(null);
  const viewport: ViewportInput = VIEWPORT;
  ref.current?.actions.setViewport(DATE_VIEWPORT);
  return (
    <>
      <CartesianChart
        ref={ref}
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        domain={DOMAIN}
        viewport={viewport}
        transformState={state}
        transformConfig={PAN_BOUNDS_CONFIG}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={FROZEN}
        xKey="day"
        yKeys={["high"]}
        transformState={state}
        transformConfig={SATISFIED}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        transformState={state}
        transformConfig={ANNOTATED}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={[{ day: 0, high: 2 }]}
        xKey="day"
        yKeys={["high"]}
        domain={DATE_DOMAIN}
        transformState={state}
        transformConfig={PAN_BOUNDS_Y}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        chartPressState={press.state}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={FROZEN}
        xKey="day"
        yKeys={["high"]}
        orientation="horizontal"
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

// A pan bound or a viewport is still a pair.
export const tooLong: ChartTransformConfig = {
  // @ts-expect-error A pan bound has two ends.
  panBounds: { x: [0, 1, 2] },
};
// @ts-expect-error A viewport window has two ends.
export const oneEnd: ViewportInput = { x: [0] };

// The other arrays a chart only reads take readonly arrays too.
const Y_KEYS = ["high"] as const;
const TICKS = [0, 5, 10] as const;
const DATE_TICKS = [new Date(0), new Date(1)] as const;
const Y_AXIS = [{ yKeys: Y_KEYS, tickValues: TICKS, domain: [0, 10] }] as const;
const Y_DOMAIN_MIN = { domain: [0] } as const;
const AXIS_OPTIONS = { tickValues: { x: TICKS, y: TICKS } } as const;
const GESTURES = {
  pan: {
    dimensions: ["x"],
    activeOffsetX: [-20, 20],
    activeOffsetY: [-20, 20],
    failOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
  },
  pinch: { dimensions: ["x", "y"] },
} as const;
const SCROLL = Gesture.Native();
const PRESS_CONFIG = {
  pan: {
    activeOffsetX: [-10, 10],
    activeOffsetY: [-10, 10],
    failOffsetX: [-5, 5],
    failOffsetY: [-5, 5],
    simultaneousWithExternalGesture: [SCROLL],
  },
} as const;
const PIE = [
  { label: "a", value: 1, color: "#000000" },
  { label: "b", value: 2, color: "#ffffff" },
] as const;
export function ReadonlyArraysFixture() {
  const { state } = useChartTransformState();
  return (
    <>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={Y_KEYS}
        xAxis={{ tickValues: TICKS }}
        yAxis={Y_AXIS}
        transformState={state}
        transformConfig={GESTURES}
        chartPressConfig={PRESS_CONFIG}
      >
        {({ points }) => (points.high.length > 0 ? null : null)}
      </CartesianChart>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        xAxis={{ tickValues: DATE_TICKS }}
        yAxis={[Y_DOMAIN_MIN]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        axisOptions={AXIS_OPTIONS}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={ROWS}
        xKey="day"
        yKeys={["high"]}
        axisOptions={{ tickValues: TICKS }}
      >
        {() => null}
      </CartesianChart>
      <PolarChart
        data={PIE}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      />
    </>
  );
}
