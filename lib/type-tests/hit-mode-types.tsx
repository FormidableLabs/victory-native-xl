import React from "react";
import {
  CartesianChart,
  type ChartHitMode,
  type ChartTapTarget,
  PolarChart,
  Pie,
} from "victory-native";

const DATA = [{ x: 1, y: 2, label: "a", value: 1, color: "red" }];

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const exactTypes: [
  Equal<ChartHitMode, "category" | "nearest">,
  Equal<ChartTapTarget, "lane" | "mark">,
] = [true, true];

const HIT_MODES: ChartHitMode[] = ["category", "nearest"];
const TAP_TARGETS: ChartTapTarget[] = ["lane", "mark"];

// @ts-expect-error "point" is now "nearest"
const oldHitMode: ChartHitMode = "point";
// @ts-expect-error a tap target is not a hit mode
const targetAsMode: ChartHitMode = "mark";
// @ts-expect-error there is no "any" target: leave it unset
const anyTarget: ChartTapTarget = "any";

// chartPressConfig.hitMode and tap.target on the Cartesian chart only.
export function HitModeTypes() {
  return (
    <>
      {HIT_MODES.map((hitMode) =>
        TAP_TARGETS.map((target) => (
          <CartesianChart
            key={`${hitMode}-${target}`}
            data={DATA}
            xKey="x"
            yKeys={["y"]}
            chartPressConfig={{ tap: { maxDistance: 8, target }, hitMode }}
          >
            {() => null}
          </CartesianChart>
        )),
      )}
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error "lane" is a tap.target, not a hitMode
        chartPressConfig={{ tap: true, hitMode: "lane" }}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        data={DATA}
        xKey="x"
        yKeys={["y"]}
        // @ts-expect-error there is no "any" target: leave it unset
        chartPressConfig={{ tap: { target: "any" } }}
      >
        {() => null}
      </CartesianChart>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        // @ts-expect-error PolarChart has no hitMode
        chartPressConfig={{ tap: true, hitMode: "nearest" }}
      >
        <Pie.Chart />
      </PolarChart>
    </>
  );
}

export const unused = [oldHitMode, targetAsMode, anyTarget, exactTypes];
