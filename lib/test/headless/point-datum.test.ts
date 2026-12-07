import { makeMutable } from "react-native-reanimated";
import { describe, expect, it } from "vitest";
import type { CartesianChartRenderArg } from "victory-native";
import { getPointDatum } from "../../src/cartesian/utils/data/pointDatum";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import {
  hitModeChart,
  type HitModePressConfig,
  type HitModeRow,
  type HitModeState,
} from "./fixtures/mountedHitModeCharts";
import { mountHeadless } from "./utils/mountHeadless";

// Every point the chart builds carries its index in `data`: marks report it,
// and registered hit shapes map to it.

const ROWS: HitModeRow[] = [0, 1, 2].map((x) => ({ x, y: x, z: x }));

const renderedPoints = async (
  state?: HitModeState,
  chartPressConfig?: HitModePressConfig,
) => {
  let points: CartesianChartRenderArg<HitModeRow, "y" | "z">["points"];
  const mounted = await mountHeadless(
    hitModeChart({
      rows: ROWS,
      state,
      chartPressConfig,
      children: (arg) => {
        points = arg.points;
        return null;
      },
    }),
  );
  await mounted.unmount();
  return points!;
};

describe("point datum tags", () => {
  it("map each point to its datum when no mark registers hit shapes", async () => {
    const points = await renderedPoints();

    expect(points.y.map((point) => getPointDatum(point))).toEqual([0, 1, 2]);
  });

  it("map each point to its datum when marks register hit shapes", async () => {
    const state = createChartPressState(
      { x: 0, y: { y: 0, z: 0 } },
      makeMutable,
    );
    const points = await renderedPoints(state, { tap: { target: "mark" } });

    expect(points.y.map((point) => getPointDatum(point))).toEqual([0, 1, 2]);
  });
});
