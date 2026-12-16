import React from "react";
import { makeMutable } from "react-native-reanimated";
import type { SkFont } from "react-native-skia";
import {
  Area,
  AreaRange,
  Bar,
  BarGroup,
  Candlestick,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
  HorizontalStackedBar,
  Line,
  Scatter,
  StackedArea,
  StackedBar,
} from "victory-native";
import type { ChartTransformState } from "../../../src/shared/viewport/useChartTransformState";
import {
  identity4,
  setScale,
  setTranslate,
} from "../../../src/utils/transform";

export const FIXED_GEOMETRY_SIZE = { width: 300, height: 200 };

const DATA = [
  { x: 0, high: 6, low: 2, a: 1, b: 2 },
  { x: 1, high: 8, low: 3, a: 2, b: 1 },
  { x: 2, high: 7, low: 1, a: 3, b: 2 },
  { x: 3, high: 9, low: 4, a: 1, b: 3 },
];

/** A transform state at rest, zoomed by `kx`, `ky` and panned by `tx`, `ty`. */
export const fixedGeometryState = ({
  kx = 1,
  ky = 1,
  tx = 0,
  ty = 0,
}: { kx?: number; ky?: number; tx?: number; ty?: number } = {}) =>
  ({
    panActive: makeMutable(false),
    zoomActive: makeMutable(false),
    origin: makeMutable({ x: 0, y: 0 }),
    matrix: makeMutable(setTranslate(setScale(identity4, kx, ky), tx, ty)),
    offset: makeMutable(identity4),
    window: makeMutable<{ x: [number, number]; y: [number, number] }>({
      x: [0, 1],
      y: [0, 1],
    }),
    phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
  }) satisfies ChartTransformState;

/**
 * The path marks, one color each: Line red (stroke 3), Area
 * blue, AreaRange green, StackedArea purple and orange.
 */
export const pathMarksChart = ({
  transformState,
  geometry,
}: {
  transformState: ChartTransformState;
  geometry?: "scale" | "fixed";
}) => (
  <CartesianChart
    data={DATA}
    xKey="x"
    yKeys={["high", "low", "a", "b"]}
    domain={{ y: [0, 10] }}
    explicitSize={FIXED_GEOMETRY_SIZE}
    headless
    transformState={transformState}
    transformConfig={geometry ? { geometry } : undefined}
  >
    {({ points, chartBounds }) => (
      <>
        <Area points={points.low} y0={chartBounds.bottom} color="blue" />
        <AreaRange
          upperPoints={points.high}
          lowerPoints={points.low}
          color="green"
          opacity={0.5}
        />
        <StackedArea
          points={[points.a, points.b]}
          y0={chartBounds.bottom}
          colors={["purple", "orange"]}
        />
        <Line points={points.high} color="red" strokeWidth={3} />
      </>
    )}
  </CartesianChart>
);

/** The corner radius of every bar in the shape fixtures, in pixels. */
export const FIXED_CORNER = 4;
const CORNERS = {
  topLeft: FIXED_CORNER,
  topRight: FIXED_CORNER,
  bottomRight: FIXED_CORNER,
  bottomLeft: FIXED_CORNER,
};

/** Scatter radii in the shape fixture, by color. */
export const FIXED_POINT_RADII = { red: 5, blue: 4, cyan: 6 } as const;

const SHAPE_DATA = [
  { x: 0, a: 6, b: 2, c: 3, open: 3, high: 8, low: 2, close: 6 },
  { x: 1, a: 8, b: 3, c: 2, open: 6, high: 7, low: 3, close: 4 },
  { x: 2, a: 7, b: 1, c: 4, open: 4, high: 9, low: 4, close: 8 },
  { x: 3, a: 9, b: 4, c: 1, open: 8, high: 9, low: 5, close: 6 },
];

/**
 * The shape marks of a vertical chart, one color each:
 * Scatter red (circle), blue (square) and cyan (star); Bar green;
 * BarGroup purple and orange; StackedBar teal and navy (one path per
 * segment); Candlestick #26a69a (up) and #ef5350 (down), wick and body.
 * Every bar rounds all four corners by `FIXED_CORNER`.
 */
export const shapeMarksChart = ({
  transformState,
  geometry,
}: {
  transformState: ChartTransformState;
  geometry?: "scale" | "fixed";
}) => (
  <CartesianChart
    data={SHAPE_DATA}
    xKey="x"
    yKeys={["a", "b", "c", "open", "high", "low", "close"]}
    domain={{ y: [0, 10] }}
    explicitSize={FIXED_GEOMETRY_SIZE}
    headless
    transformState={transformState}
    transformConfig={geometry ? { geometry } : undefined}
  >
    {({ points, chartBounds }) => (
      <>
        <Bar
          points={points.a}
          chartBounds={chartBounds}
          roundedCorners={CORNERS}
          color="green"
        />
        <BarGroup chartBounds={chartBounds} roundedCorners={CORNERS}>
          <BarGroup.Bar points={points.b} color="purple" />
          <BarGroup.Bar points={points.c} color="orange" />
        </BarGroup>
        <StackedBar
          points={[points.b, points.c]}
          chartBounds={chartBounds}
          colors={["teal", "navy"]}
          barOptions={() => ({ roundedCorners: CORNERS })}
        />
        <Candlestick
          openPoints={points.open}
          highPoints={points.high}
          lowPoints={points.low}
          closePoints={points.close}
          chartBounds={chartBounds}
          wickStrokeWidth={2}
        />
        <Scatter points={points.a} radius={FIXED_POINT_RADII.red} color="red" />
        <Scatter
          points={points.b}
          radius={FIXED_POINT_RADII.blue}
          shape="square"
          color="blue"
        />
        <Scatter
          points={points.c}
          radius={FIXED_POINT_RADII.cyan}
          shape="star"
          color="cyan"
        />
      </>
    )}
  </CartesianChart>
);

/**
 * The horizontal bars: HorizontalBar green, HorizontalBarGroup
 * purple and orange, HorizontalStackedBar teal and navy (one path per
 * segment). Every bar rounds all four corners by `FIXED_CORNER`.
 */
export const horizontalShapeMarksChart = ({
  transformState,
  geometry,
}: {
  transformState: ChartTransformState;
  geometry?: "scale" | "fixed";
}) => (
  <CartesianChart
    data={SHAPE_DATA}
    xKey="x"
    yKeys={["a", "b", "c"]}
    orientation="horizontal"
    domain={{ x: [0, 10] }}
    explicitSize={FIXED_GEOMETRY_SIZE}
    headless
    transformState={transformState}
    transformConfig={geometry ? { geometry } : undefined}
  >
    {({ points, chartBounds }) => (
      <>
        <HorizontalBar
          points={points.a}
          chartBounds={chartBounds}
          roundedCorners={CORNERS}
          color="green"
        />
        <HorizontalBarGroup chartBounds={chartBounds} roundedCorners={CORNERS}>
          <HorizontalBarGroup.Bar points={points.b} color="purple" />
          <HorizontalBarGroup.Bar points={points.c} color="orange" />
        </HorizontalBarGroup>
        <HorizontalStackedBar
          points={[points.b, points.c]}
          chartBounds={chartBounds}
          colors={["teal", "navy"]}
          barOptions={() => ({ roundedCorners: CORNERS })}
        />
      </>
    )}
  </CartesianChart>
);

/**
 * Bar labels: a Bar with labels on top (vertical) or a
 * HorizontalBar with labels on the right, in black, both green.
 */
export const barLabelsChart = ({
  transformState,
  geometry,
  font,
  horizontal = false,
}: {
  transformState: ChartTransformState;
  geometry?: "scale" | "fixed";
  font: SkFont;
  horizontal?: boolean;
}) => (
  <CartesianChart
    data={SHAPE_DATA}
    xKey="x"
    yKeys={["a"]}
    orientation={horizontal ? "horizontal" : "vertical"}
    domain={horizontal ? { x: [0, 12] } : { y: [0, 12] }}
    explicitSize={FIXED_GEOMETRY_SIZE}
    headless
    transformState={transformState}
    transformConfig={geometry ? { geometry } : undefined}
  >
    {({ points, chartBounds }) =>
      horizontal ? (
        <HorizontalBar
          points={points.a}
          chartBounds={chartBounds}
          color="green"
          labels={{ position: "right", font, color: "black" }}
        />
      ) : (
        <Bar
          points={points.a}
          chartBounds={chartBounds}
          color="green"
          labels={{ position: "top", font, color: "black" }}
        />
      )
    }
  </CartesianChart>
);
