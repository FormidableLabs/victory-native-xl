import * as React from "react";
import { scaleLinear, type ScaleLinear } from "d3-scale";
import { zoomIdentity } from "d3-zoom";
import {
  CartesianChart,
  useCartesianChartContext,
  type CartesianChartRenderArg,
  type ChartScale,
  type ChartScaleFactory,
  type Scale,
} from "victory-native";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const expectType = <T extends true>(value: T) => value;

const DATA = [
  { x: 1, y: 10 },
  { x: 2, y: 12 },
];

type Arg = CartesianChartRenderArg<(typeof DATA)[number], "y">;
expectType<Equal<Arg["xScale"], ChartScale>>(true);
expectType<Equal<Arg["yScale"], ChartScale>>(true);
expectType<Equal<Scale, ChartScale>>(true);
expectType<Equal<ReturnType<ChartScaleFactory>, ChartScale>>(true);

export function RenderArgScalesAreChartScale() {
  return (
    <CartesianChart data={DATA} xKey="x" yKeys={["y"]}>
      {(arg) => {
        // A d3 zoom transform rescales a ChartScale to a ChartScale.
        const rescaled: ChartScale = zoomIdentity.rescaleX(arg.xScale);
        const pixel: number = rescaled(1);
        const value: number = arg.yScale.invert(pixel);
        const ticks: number[] = arg.xScale.ticks(5);
        // @ts-expect-error tickFormat is d3-only; a d3 scale built from the
        // domain and range has it.
        arg.xScale.tickFormat(5);
        scaleLinear()
          .domain(arg.xScale.domain())
          .range(arg.xScale.range())
          .tickFormat(5);
        void value;
        void ticks;
        return null;
      }}
    </CartesianChart>
  );
}

export function ContextScalesAreChartScale() {
  const { xScale, yScale } = useCartesianChartContext();
  expectType<Equal<typeof xScale, ChartScale>>(true);
  expectType<Equal<typeof yScale, ChartScale>>(true);
  return null;
}

export function OnScaleChangeTakesChartScale() {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y"]}
      onScaleChange={(xScale: ChartScale, yScale: ChartScale) => {
        void xScale.domain();
        void yScale.range();
      }}
    >
      {() => null}
    </CartesianChart>
  );
}

// The v45 break: a callback annotated with d3's ScaleLinear no longer fits.
// Annotate with ChartScale instead.
export function OnScaleChangeRejectsScaleLinear() {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y"]}
      // @ts-expect-error onScaleChange passes ChartScale, not ScaleLinear.
      onScaleChange={(xScale: ScaleLinear<number, number>) => {
        void xScale.tickFormat();
      }}
    >
      {() => null}
    </CartesianChart>
  );
}
