import * as React from "react";
import {
  scaleBand,
  scaleIdentity,
  scaleLinear,
  scaleLog,
  scaleOrdinal,
  scalePow,
  scaleQuantize,
  scaleRadial,
  scaleSequential,
  scaleSqrt,
  scaleSymlog,
  scaleTime,
  scaleUtc,
} from "d3-scale";
import {
  CartesianChart,
  type ChartScaleFactory,
  type XAxisScaleType,
} from "victory-native";

// `xAxis.scale` and `yAxis[i].scale` take a preset or a ChartScaleFactory.

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const expectType = <T extends true>(value: T) => value;

// The exported preset union is unchanged: the props widen, not the union.
expectType<Equal<XAxisScaleType, "linear" | "log" | "time" | "utc">>(true);

const DATA = [
  { x: 1, y: 10, z: 100 },
  { x: 2, y: 12, z: 400 },
];

/** A chart with `scale` on x and on both y axes. */
function Scaled({ scale }: { scale: ChartScaleFactory }) {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y", "z"]}
      xAxis={{ scale }}
      yAxis={[
        { yKeys: ["y"], scale },
        { yKeys: ["z"], scale, axisSide: "right" },
      ]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function AcceptedFactories() {
  return (
    <>
      <Scaled scale={() => scaleLinear()} />
      <Scaled scale={() => scaleLinear().clamp(true)} />
      <Scaled scale={() => scaleLinear().nice()} />
      <Scaled scale={() => scaleLog()} />
      <Scaled scale={() => scaleLog().base(2)} />
      <Scaled scale={() => scaleLog().base(Math.E)} />
      <Scaled scale={() => scalePow().exponent(0.5)} />
      <Scaled scale={() => scaleSqrt()} />
      <Scaled scale={() => scaleSymlog().constant(10)} />
      <Scaled scale={() => scaleRadial()} />
      {/* Passes the type; rejected at runtime (one array for domain and range). */}
      <Scaled scale={() => scaleIdentity()} />
    </>
  );
}

export function FactoriesInline() {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y"]}
      xAxis={{ scale: () => scaleSymlog().constant(10) }}
      yAxis={[{ scale: () => scaleSqrt() }]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function PresetsStillAccepted() {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y", "z"]}
      xAxis={{ scale: "utc" }}
      yAxis={[
        { yKeys: ["y"], scale: "linear" },
        { yKeys: ["z"], scale: "log", axisSide: "right" },
      ]}
    >
      {() => null}
    </CartesianChart>
  );
}

export function RejectedOnX() {
  return (
    <>
      {/* @ts-expect-error a time scale's domain is Dates; use "time". */}
      <Scaled scale={() => scaleTime()} />
      {/* @ts-expect-error a utc scale's domain is Dates; use "utc". */}
      <Scaled scale={() => scaleUtc()} />
      {/* @ts-expect-error band scales have no invert. */}
      <Scaled scale={() => scaleBand()} />
      {/* @ts-expect-error ordinal scales have no invert. */}
      <Scaled scale={() => scaleOrdinal<number, number>()} />
      {/* @ts-expect-error quantize scales are not continuous. */}
      <Scaled scale={() => scaleQuantize()} />
      {/* @ts-expect-error sequential scales have no invert or settable range. */}
      <Scaled scale={() => scaleSequential()} />
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error an instance, not a factory: pass () => scaleSqrt().
        xAxis={{ scale: scaleSqrt() }}
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

export function RejectedOnY() {
  return (
    <>
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error an instance, not a factory: pass () => scaleSqrt().
        yAxis={[{ scale: scaleSqrt() }]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error a time scale's domain is Dates.
        yAxis={[{ scale: () => scaleTime() }]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error band scales have no invert.
        yAxis={[{ scale: () => scaleBand() }]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error time presets apply to the x axis only.
        yAxis={[{ scale: "time" }]}
      >
        {() => null}
      </CartesianChart>
    </>
  );
}
