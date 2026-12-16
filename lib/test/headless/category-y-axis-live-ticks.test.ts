import { makeMutable } from "react-native-reanimated";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChartTransformState } from "../../src/shared/viewport/useChartTransformState";
import { getYAxisGeometry } from "../../src/cartesian/utils/axis/getCartesianAxisLayout";
import { identity4, setScale, setTranslate } from "../../src/utils/transform";
import { horizontalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";

// The horizontal chart's category axis, as x-axis-live-ticks.test.ts does
// for XAxis: under a live transform the plot keeps the layout measured from
// the static category list, so the drawn axis takes its label width from
// that list too, even when a zoom and a far pan render no category.

vi.mock(
  "../../src/cartesian/utils/axis/getCartesianAxisLayout",
  async (original) => {
    const actual =
      await original<
        typeof import("../../src/cartesian/utils/axis/getCartesianAxisLayout")
      >();
    return { ...actual, getYAxisGeometry: vi.fn(actual.getYAxisGeometry) };
  },
);

const DATA = Array.from({ length: 10 }, (_, i) => ({
  x: `category ${i}`,
  y: i + 1,
}));
const Y_KEYS: "y"[] = ["y"];

const zoomedState = (k: number, ty: number): ChartTransformState => ({
  panActive: makeMutable(false),
  zoomActive: makeMutable(false),
  origin: makeMutable({ x: 0, y: 0 }),
  matrix: makeMutable(setTranslate(setScale(identity4, 1, k), 0, ty)),
  offset: makeMutable(identity4),
  window: makeMutable<{ x: [number, number]; y: [number, number] }>({
    x: [0, 1],
    y: [0, 1],
  }),
  phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
});

afterEach(() => {
  vi.mocked(getYAxisGeometry).mockClear();
});

describe("CategoryYAxis under a live zoom that pans past every category", () => {
  it("keeps the label width and tick space the layout reserved", async () => {
    const chart = await mountHeadless(
      horizontalChart({
        data: DATA,
        xKey: "x",
        yKeys: Y_KEYS,
        orientation: "horizontal",
        explicitSize: { width: 300, height: 200 },
        headless: true,
        viewport: { y: [0, 4] },
        transformState: zoomedState(2, -100_000),
        yAxis: [
          {
            font: loadTestFont(),
            enableRescaling: true,
            title: { text: "Kind" },
          },
        ],
        children: () => null,
      }),
    );
    const calls = vi
      .mocked(getYAxisGeometry)
      .mock.calls.map(([{ hasTicks, labelWidth }]) => ({
        hasTicks,
        labelWidth,
      }));

    // The transform's layout first, then the drawn axis.
    expect(calls.length).toBeGreaterThan(1);
    expect(calls[0]!.hasTicks).toBe(true);
    expect(calls[0]!.labelWidth).toBeGreaterThan(0);
    for (const call of calls.slice(1)) expect(call).toEqual(calls[0]);
    await chart.unmount();
  });
});
