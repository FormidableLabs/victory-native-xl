import React from "react";
import { Group } from "react-native-skia";
import {
  Bar,
  BarGroup,
  Candlestick,
  CartesianChart,
  type CartesianChartProps,
  type CartesianChartRef,
  type CartesianChartRenderArg,
  type ChartPressState,
  type ChartScaleFactory,
  HorizontalBar,
  HorizontalBarGroup,
  HorizontalStackedBar,
  Scatter,
  type ScatterShape,
  StackedBar,
} from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";
import {
  type CartesianHitShapeRegistry,
  useCartesianHitShapeRegistryContext,
  useCartesianHitShapes,
} from "../../../src/cartesian/contexts/CartesianHitShapeContext";
import type { ChartHitShape } from "../../../src/cartesian/utils/press/getChartShapeTapHit";
import { MOUNTED_SIZE } from "./mountedCharts";

export type HitModeRow = { x: number; y: number; z: number };

export type HitModePressConfig = NonNullable<
  CartesianChartProps<HitModeRow, "x", "y" | "z">["chartPressConfig"]
>;

export type HitModeState = ChartPressState<{
  x: number;
  y: { y: number; z: number };
}>;

/** A headless chart for the hit modes: `children` draws its marks. */
export const hitModeChart = ({
  rows,
  state,
  chartPressConfig,
  transformState,
  geometry,
  horizontal = false,
  yScale,
  children = () => null,
}: {
  rows: HitModeRow[];
  state?: HitModeState;
  chartPressConfig?: HitModePressConfig;
  transformState?: ChartTransformState;
  geometry?: "scale" | "fixed";
  horizontal?: boolean;
  /** A scale factory for the value axis (y). */
  yScale?: ChartScaleFactory;
  children?: (
    args: CartesianChartRenderArg<HitModeRow, "y" | "z">,
  ) => React.ReactNode;
}) => (
  <CartesianChart
    data={rows}
    xKey="x"
    yKeys={["y", "z"]}
    orientation={horizontal ? "horizontal" : "vertical"}
    yAxis={yScale ? [{ scale: yScale }] : undefined}
    explicitSize={MOUNTED_SIZE}
    headless
    chartPressState={state}
    chartPressConfig={chartPressConfig}
    transformState={transformState}
    transformConfig={geometry ? { geometry } : undefined}
  >
    {children}
  </CartesianChart>
);

type HitModeRenderArg = CartesianChartRenderArg<HitModeRow, "y" | "z">;

/**
 * Stands in for a registering mark: registers `shapes(arg)` while the
 * chart gives it a registry, and reports the registry it was given.
 */
const ShapeProbe = ({
  arg,
  shapes,
  seen,
}: {
  arg: HitModeRenderArg;
  shapes: (arg: HitModeRenderArg) => ChartHitShape[];
  seen: { registry: CartesianHitShapeRegistry | undefined; renders: number };
}) => {
  const registry = useCartesianHitShapeRegistryContext();
  seen.registry = registry;
  seen.renders += 1;
  const [built] = React.useState((): { value: ChartHitShape[] | null } => ({
    value: null,
  }));
  if (registry && !built.value) built.value = shapes(arg);
  useCartesianHitShapes(registry, registry ? built.value : null);
  return null;
};

export const shapeProbe = (props: React.ComponentProps<typeof ShapeProbe>) => (
  <ShapeProbe {...props} />
);

export type HitModeBarKind =
  | "bar"
  | "stacked"
  | "group"
  | "horizontalBar"
  | "horizontalStacked"
  | "horizontalGroup";

/**
 * A real bar mark of `kind` on the chart's `y` and `z` points (`Bar` and
 * `HorizontalBar` draw `points`, default `y`), with a probe that registers
 * nothing and reports the chart's registry.
 */
export const hitModeBars = ({
  arg,
  kind,
  seen,
  points = arg.points.y,
  minBarLength,
}: {
  arg: HitModeRenderArg;
  kind: HitModeBarKind;
  seen: { registry: CartesianHitShapeRegistry | undefined; renders: number };
  points?: HitModeRenderArg["points"]["y"];
  /** Passed to `Bar` and `BarGroup`. */
  minBarLength?: number;
}) => {
  const { chartBounds } = arg;
  const { y, z } = arg.points;
  const marks = {
    bar: (
      <Bar
        points={points}
        chartBounds={chartBounds}
        minBarLength={minBarLength}
      />
    ),
    stacked: <StackedBar points={[y, z]} chartBounds={chartBounds} />,
    group: (
      <BarGroup chartBounds={chartBounds} minBarLength={minBarLength}>
        <BarGroup.Bar points={y} />
        <BarGroup.Bar points={z} />
      </BarGroup>
    ),
    horizontalBar: <HorizontalBar points={points} chartBounds={chartBounds} />,
    horizontalStacked: (
      <HorizontalStackedBar points={[y, z]} chartBounds={chartBounds} />
    ),
    horizontalGroup: (
      <HorizontalBarGroup chartBounds={chartBounds}>
        <HorizontalBarGroup.Bar points={y} />
        <HorizontalBarGroup.Bar points={z} />
      </HorizontalBarGroup>
    ),
  };
  return (
    <>
      {marks[kind]}
      <ShapeProbe arg={arg} shapes={() => []} seen={seen} />
    </>
  );
};

type HitModeSeen = {
  registry: CartesianHitShapeRegistry | undefined;
  renders: number;
};

/** Reports the chart's registry without registering anything. */
const RegistryProbe = ({ seen }: { seen: HitModeSeen }) => {
  seen.registry = useCartesianHitShapeRegistryContext();
  seen.renders += 1;
  return null;
};

/** A `Scatter` on `points` (default the chart's `z`), with a registry probe. */
export const hitModeScatter = ({
  arg,
  seen,
  radius,
  shape,
  points = arg.points.z,
}: {
  arg: HitModeRenderArg;
  seen: HitModeSeen;
  radius?:
    | number
    | ((point: HitModeRenderArg["points"]["z"][number]) => number);
  shape?: ScatterShape;
  points?: HitModeRenderArg["points"]["z"];
}) => (
  <>
    <Scatter points={points} radius={radius} shape={shape} />
    <RegistryProbe seen={seen} />
  </>
);

export type CandleRow = {
  x: number;
  o: number;
  h: number;
  l: number;
  c: number;
};

export type CandleState = ChartPressState<{
  x: number;
  y: { o: number; h: number; l: number; c: number };
}>;

/** A headless candlestick chart (candles 20 px wide) with a registry probe. */
export const hitModeCandles = ({
  rows,
  state,
  chartPressConfig,
  seen,
  onRender,
}: {
  rows: CandleRow[];
  state: CandleState;
  chartPressConfig: HitModePressConfig;
  seen: HitModeSeen;
  onRender: (
    arg: CartesianChartRenderArg<CandleRow, "o" | "h" | "l" | "c">,
  ) => void;
}) => (
  <CartesianChart
    data={rows}
    xKey="x"
    yKeys={["o", "h", "l", "c"]}
    domain={{ y: [0, 40] }}
    explicitSize={MOUNTED_SIZE}
    headless
    chartPressState={state}
    chartPressConfig={chartPressConfig}
  >
    {(arg) => {
      onRender(arg);
      const { o, h, l, c } = arg.points;
      return (
        <>
          <Candlestick
            openPoints={o}
            highPoints={h}
            lowPoints={l}
            closePoints={c}
            chartBounds={arg.chartBounds}
            candleWidth={20}
          />
          <RegistryProbe seen={seen} />
        </>
      );
    }}
  </CartesianChart>
);

const barePoint = (x: number, y: number) => ({ x, xValue: x, y, yValue: y });

/** `Scatter` and `Candlestick` in a bare Skia tree, with no chart around them. */
export const marksOutsideChart = () => (
  <Group>
    <Scatter points={[barePoint(10, 20), barePoint(30, 40)]} radius={4} />
    <Candlestick
      openPoints={[barePoint(10, 30)]}
      highPoints={[barePoint(10, 10)]}
      lowPoints={[barePoint(10, 50)]}
      closePoints={[barePoint(10, 20)]}
      chartBounds={{ left: 0, right: 100, top: 0, bottom: 100 }}
    />
  </Group>
);

export type HitModeRef = React.RefObject<CartesianChartRef<
  HitModeState | undefined
> | null>;

/**
 * A `StackedBar` on `[y, z]` with `domain.y` `[0, 20]` and the given
 * height, so a re-render at another height is a layout-only change.
 */
export const hitModeLayoutChart = ({
  rows,
  state,
  chartPressConfig,
  height,
  chartRef,
  onRender,
}: {
  rows: HitModeRow[];
  state: HitModeState;
  chartPressConfig: HitModePressConfig;
  height: number;
  chartRef: HitModeRef;
  onRender: (arg: HitModeRenderArg) => void;
}) => (
  <CartesianChart
    ref={chartRef}
    data={rows}
    xKey="x"
    yKeys={["y", "z"]}
    domain={{ y: [0, 20] }}
    explicitSize={{ width: MOUNTED_SIZE.width, height }}
    headless
    chartPressState={state}
    chartPressConfig={chartPressConfig}
  >
    {(arg) => {
      onRender(arg);
      return (
        <StackedBar
          points={[arg.points.y, arg.points.z]}
          chartBounds={arg.chartBounds}
        />
      );
    }}
  </CartesianChart>
);
