import React from "react";
import { makeMutable } from "react-native-reanimated";
import { Text } from "react-native-skia";
import type { SkFont } from "react-native-skia";
import { CartesianChart } from "victory-native";
import type {
  AxisLabelRenderer,
  CartesianActionsRef,
  CartesianChartRef,
  CartesianChartRenderArg,
  ChartBounds,
  ChartPressState,
  ChartScaleFactory,
  Scale,
} from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";
import {
  identity4,
  setScale,
  setTranslate,
} from "../../../src/utils/transform";

export const MOUNTED_SIZE = { width: 300, height: 200 };

type ScaleCallback = (xScale: Scale, yScale: Scale) => void;

/** One category, three stacked segments ending at 10, 100 and 1000. */
export const STACK_DATA = [{ cat: "a", s1: 10, s2: 90, s3: 900 }];
const STACK_KEYS = ["s1", "s2", "s3"] as const;

/** The press state of the stacked charts: x is the category. */
export type MountedPressState = ChartPressState<{
  x: string;
  y: Record<(typeof STACK_KEYS)[number], number>;
}>;
type PressRef = React.RefObject<CartesianChartRef<MountedPressState> | null>;

const pressValue = () => ({ value: makeMutable(0), position: makeMutable(0) });

/** A press state like `useChartPressState`'s, from plain boxes. */
export const createPressState = (): MountedPressState => ({
  isActive: makeMutable(false),
  isSelected: makeMutable(false),
  matchedIndex: makeMutable(-1),
  yIndex: makeMutable(-1),
  x: { value: makeMutable(""), position: makeMutable(0) },
  y: { s1: pressValue(), s2: pressValue(), s3: pressValue() },
});

/**
 * Horizontal stacked bars on a log value axis (x) over [1, 1000]. Draws
 * nothing: the tests press through `ref.actions.selectAt`.
 */
export const horizontalLogStackedChart = ({
  pressRef,
  onScaleChange,
}: {
  pressRef: PressRef;
  onScaleChange?: ScaleCallback;
}) => (
  <CartesianChart
    data={STACK_DATA}
    xKey="cat"
    yKeys={[...STACK_KEYS]}
    orientation="horizontal"
    domain={{ x: [1, 1000] }}
    xAxis={{ scale: "log" }}
    explicitSize={MOUNTED_SIZE}
    headless
    ref={pressRef}
    onScaleChange={onScaleChange}
  >
    {() => null}
  </CartesianChart>
);

/** A pan and zoom state whose matrix is zoomed 2× and panned. */
export const createTransformState = (): ChartTransformState => ({
  panActive: makeMutable(false),
  zoomActive: makeMutable(false),
  origin: makeMutable({ x: 0, y: 0 }),
  matrix: makeMutable(setTranslate(setScale(identity4, 2, 2), -40, -30)),
  offset: makeMutable(identity4),
  window: makeMutable<{ x: [number, number]; y: [number, number] }>({
    x: [0, 1],
    y: [0, 1],
  }),
  phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
});

const LINE_DATA = [
  { x: 0, y: 2 },
  { x: 1, y: 5 },
  { x: 2, y: 3 },
  { x: 3, y: 8 },
];

/** A line chart under `transformState`, reporting its scales. */
export const transformedChart = ({
  transformState,
  onScaleChange,
  onChartBoundsChange,
  actionsRef,
  transformConfig,
}: {
  transformState?: ChartTransformState;
  transformConfig?: {
    zoomLimits?: { x?: { min?: number; max?: number } };
    panBounds?: { x?: "data"; y?: "data" };
    overscroll?: "clamp" | "rubberBand";
  };
  onScaleChange?: ScaleCallback;
  onChartBoundsChange?: (bounds: ChartBounds) => void;
  actionsRef?: CartesianActionsRef;
}) => (
  <CartesianChart
    data={LINE_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={MOUNTED_SIZE}
    headless
    transformState={transformState}
    transformConfig={transformConfig}
    actionsRef={actionsRef}
    onScaleChange={onScaleChange}
    onChartBoundsChange={onChartBoundsChange}
  >
    {() => null}
  </CartesianChart>
);

/**
 * A consumer that sets state from an inline `onScaleChange`, so each call
 * re-renders with a new callback. The cap keeps a regression from looping
 * forever; `log.calls` counts every call.
 */
export function StateSettingTransformedChart({
  transformState,
  log,
}: {
  transformState: ChartTransformState;
  log: { calls: number; renders: number };
}) {
  const [, setCalls] = React.useState(0);
  log.renders += 1;
  return transformedChart({
    transformState,
    onScaleChange: () => {
      log.calls += 1;
      if (log.calls < 50) setCalls((calls) => calls + 1);
    },
  });
}

/** Linear `y` on the left, `z` on a factory axis on the right. */
export const SECONDARY_DATA = [
  { x: 0, y: 0, z: 0 },
  { x: 1, y: 50, z: 25 },
  { x: 2, y: 100, z: 100 },
];

type RenderArgCallback = (
  arg: CartesianChartRenderArg<(typeof SECONDARY_DATA)[number], "y" | "z">,
) => void;

/** Two y axes: the primary linear, the secondary on `secondaryScale`. */
export const secondaryFactoryChart = ({
  secondaryScale,
  onRender,
  onScaleChange,
}: {
  secondaryScale: ChartScaleFactory;
  onRender: RenderArgCallback;
  onScaleChange?: ScaleCallback;
}) => (
  <CartesianChart
    data={SECONDARY_DATA}
    xKey="x"
    yKeys={["y", "z"]}
    yAxis={[
      { yKeys: ["y"] },
      { yKeys: ["z"], axisSide: "right", scale: secondaryScale },
    ]}
    explicitSize={MOUNTED_SIZE}
    headless
    onScaleChange={onScaleChange}
  >
    {(arg) => {
      onRender(arg);
      return null;
    }}
  </CartesianChart>
);

/** A line chart whose y axis takes `scale`, inline in every render. */
export const factoryLineChart = ({
  scale,
  domainY,
  onRender,
  onScaleChange,
}: {
  scale: ChartScaleFactory | "linear";
  domainY?: [number, number];
  onRender?: () => void;
  onScaleChange?: ScaleCallback;
}) => (
  <CartesianChart
    data={SECONDARY_DATA}
    xKey="x"
    yKeys={["z"]}
    yAxis={[{ scale }]}
    domain={domainY ? { y: domainY } : undefined}
    explicitSize={MOUNTED_SIZE}
    headless
    onScaleChange={onScaleChange}
  >
    {() => {
      onRender?.();
      return null;
    }}
  </CartesianChart>
);

/**
 * Horizontal stacked bars with the value axis (x) on `scale` over
 * [0, 1000], segments ending at 10, 100 and 1000.
 */
export const horizontalFactoryStackedChart = ({
  pressRef,
  scale,
  onScaleChange,
}: {
  pressRef: PressRef;
  scale: ChartScaleFactory;
  onScaleChange?: ScaleCallback;
}) => (
  <CartesianChart
    data={STACK_DATA}
    xKey="cat"
    yKeys={[...STACK_KEYS]}
    orientation="horizontal"
    domain={{ x: [0, 1000] }}
    xAxis={{ scale }}
    explicitSize={MOUNTED_SIZE}
    headless
    ref={pressRef}
    onScaleChange={onScaleChange}
  >
    {() => null}
  </CartesianChart>
);

export const LIVE_CATEGORY_LABEL = "#00aa00";

/**
 * A pan and zoom state at identity, or panned by `panX`, `panY` px and
 * scaled by `kx`, `ky`.
 */
export const createIdentityTransformState = (
  panX = 0,
  panY = 0,
  kx = 1,
  ky = 1,
): ChartTransformState => ({
  ...createTransformState(),
  matrix: makeMutable(setTranslate(setScale(identity4, kx, ky), panX, panY)),
});

const CATEGORY_DATA = "abcdefghijkl"
  .split("")
  .map((x, i) => ({ x, y: (i % 5) + 1 }));

/**
 * Twelve categories under a static `viewport.x` [2.5, 7.5] (or none, with
 * `viewportX: null`) and a live transform at identity, or panned by `panX`
 * px and scaled by `zoomX`, with `enableRescaling` on x.
 */
export const liveCategoryChart = (
  font: SkFont,
  {
    tickCount,
    panX = 0,
    zoomX = 1,
    viewportX = [2.5, 7.5],
    formatXLabel,
  }: {
    tickCount?: number;
    panX?: number;
    zoomX?: number;
    viewportX?: [number, number] | null;
    formatXLabel?: (label: string) => string;
  } = {},
) => (
  <CartesianChart
    data={CATEGORY_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={MOUNTED_SIZE}
    headless
    viewport={viewportX ? { x: viewportX } : undefined}
    transformState={createIdentityTransformState(panX, 0, zoomX)}
    xAxis={{
      font,
      labelColor: LIVE_CATEGORY_LABEL,
      enableRescaling: true,
      tickCount,
      formatXLabel,
    }}
  >
    {() => null}
  </CartesianChart>
);

/**
 * Twelve categories on a horizontal chart's y axis under a static
 * `viewport.y` [2.5, 7.5] and a live transform, panned by `panY` px
 * and scaled by `zoomY`. `onBounds` gets the chart bounds.
 */
export const liveCategoryYChart = (
  font: SkFont,
  {
    panY = 0,
    zoomY = 1,
    tickCount,
    onBounds,
  }: {
    panY?: number;
    zoomY?: number;
    tickCount?: number;
    onBounds?: (bounds: ChartBounds) => void;
  } = {},
) => (
  <CartesianChart
    data={CATEGORY_DATA}
    xKey="x"
    yKeys={["y"]}
    orientation="horizontal"
    explicitSize={MOUNTED_SIZE}
    headless
    viewport={{ y: [2.5, 7.5] }}
    transformState={createIdentityTransformState(0, panY, 1, zoomY)}
    yAxis={[{ font, labelColor: LIVE_CATEGORY_LABEL, tickCount }]}
  >
    {({ chartBounds }) => {
      onBounds?.(chartBounds);
      return null;
    }}
  </CartesianChart>
);

// /y-viewport-debug's zigzag, hitting 3 and 97 exactly.
const ZIGZAG_DATA = Array.from({ length: 25 }, (_, x) => ({
  x,
  y: 3 + (94 * ((x * 7) % 13)) / 12,
}));

/** Draws each label's text at the bottom of a 20 × 10 box. */
const boxLabelRenderer = (font: SkFont): AxisLabelRenderer => ({
  measure: () => ({ width: 20, height: 10 }),
  render: ({ text, x, y, height, color }) => (
    <Text text={text} x={x} y={y + height} font={font} color={color} />
  ),
});

/**
 * /y-viewport-debug's chart: data 3..97 under a static `viewport.y`
 * [20, 80] (or none, with `viewportY: null`), with a live transform at
 * identity unless `live` is false, and `boxLabelRenderer` labels
 * with `customLabels`.
 */
export const linearYViewportChart = (
  font: SkFont,
  {
    live = true,
    enableRescaling = true,
    viewportY = [20, 80],
    customLabels = false,
  }: {
    live?: boolean;
    enableRescaling?: boolean;
    viewportY?: [number, number] | null;
    customLabels?: boolean;
  } = {},
) => (
  <CartesianChart
    data={ZIGZAG_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={{ width: 300, height: 260 }}
    headless
    padding={{ left: 8, right: 16, top: 16, bottom: 16 }}
    viewport={viewportY ? { y: viewportY } : undefined}
    transformState={live ? createIdentityTransformState() : undefined}
    yAxis={[
      {
        font,
        labelColor: LIVE_CATEGORY_LABEL,
        tickCount: 6,
        enableRescaling,
        labelRenderer: customLabels ? boxLabelRenderer(font) : undefined,
      },
    ]}
  >
    {() => null}
  </CartesianChart>
);

const YEAR_DATA = Array.from({ length: 365 }, (_, i) => ({
  x: `D${i + 1}`,
  y: (i % 5) + 1,
}));

/**
 * 365 categories under a static 7-day `viewport.x` [0, 6] and a live
 * transform panned by `panX` px, with `enableRescaling`.
 */
export const liveCategoryYearChart = (
  font: SkFont,
  { panX = 0 }: { panX?: number } = {},
) => (
  <CartesianChart
    data={YEAR_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={MOUNTED_SIZE}
    headless
    viewport={{ x: [0, 6] }}
    transformState={createIdentityTransformState(panX)}
    xAxis={{
      font,
      labelColor: LIVE_CATEGORY_LABEL,
      enableRescaling: true,
      tickCount: 7,
    }}
  >
    {() => null}
  </CartesianChart>
);
