import { describe, expect, it } from "vitest";

// The runtime export list of "victory-native". A removed or renamed export is
// a breaking change; update this list only on purpose.
const RUNTIME_EXPORTS = [
  "AnimatedPath",
  "Area",
  "AreaRange",
  "Bar",
  "BarGroup",
  "Candlestick",
  "CartesianChart",
  "HorizontalBar",
  "HorizontalBarGroup",
  "HorizontalStackedBar",
  "Line",
  "Pie",
  "PolarChart",
  "Scatter",
  "StackedArea",
  "StackedBar",
  "binData",
  "buildAreaPath",
  "buildLinePath",
  "createParagraphLabelRenderer",
  "createRoundedRectPath",
  "getBarWidth",
  "getCandlestickGeometry",
  "getTransformComponents",
  "invert4",
  "setScale",
  "setTranslate",
  "useAnimatedPath",
  "useAreaPath",
  "useBarGroupPaths",
  "useBarPath",
  "useBarWidth",
  "useCandlestickPaths",
  "useCartesianChartContext",
  "useCartesianTransformContext",
  "useChartFollowState",
  "useChartPressState",
  "useChartTransformState",
  "useHorizontalBarGroupPaths",
  "useHorizontalBarPath",
  "useHorizontalStackedBarPaths",
  "useLinePath",
  "usePolarChartContext",
  "usePolarPressState",
  "usePrevious",
  "useSliceAngularInsetPath",
  "useSlicePath",
  "useStackedAreaPaths",
  "useStackedBarPaths",
];

describe("victory-native runtime exports", () => {
  it("match the published list", async () => {
    const exports = Object.keys(await import("victory-native")).sort();

    expect(exports).toEqual(RUNTIME_EXPORTS);
  });
});
