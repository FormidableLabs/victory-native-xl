import { describe, expect, it } from "vitest";
import { fakeSharedValue } from "../../../../test/utils/fakeSharedValue";
import type { ChartPressLayout } from "./applyChartPressTouch";
import { createCartesianPressAdapter } from "./cartesianPressAdapter";
import { DEFAULT_CHART_PRESS_OPTIONS } from "./chartPressSelection";
import type { ChartHitShape } from "./getChartShapeTapHit";

// The press machine calls every adapter member from gesture callbacks and
// from runOnUI. A function reached only through an object is not
// workletized by the plugin, so each member needs its own directive;
// check-worklets does not see these.
const WORKLET = /^[^{]*\{\s*"worklet";/;
// The members are only printed, not run, so the values are placeholders.
const layout: ChartPressLayout = {
  orientation: "vertical",
  yKeys: [],
  valueAxis: { range: [0, 1], domain: [0, 1], type: "linear" },
};

describe("press adapters", () => {
  it("marks every Cartesian adapter member as a worklet", () => {
    const adapter = createCartesianPressAdapter({
      tData: fakeSharedValue({ ix: [], ox: [], y: {} }),
      pressLayout: fakeSharedValue(layout),
      pressOptions: fakeSharedValue(DEFAULT_CHART_PRESS_OPTIONS),
      hitShapes: fakeSharedValue<ChartHitShape[]>([]),
    });
    const members = Object.entries(adapter);
    expect(members.map(([name]) => name).sort()).toEqual([
      "applyOutputs",
      "applySelections",
      "dataLength",
      "getContext",
      "getSelection",
    ]);
    for (const [name, member] of members) {
      expect(String(member), name).toMatch(WORKLET);
    }
  });
});
