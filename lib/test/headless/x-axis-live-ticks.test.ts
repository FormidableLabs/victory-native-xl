import { makeMutable } from "react-native-reanimated";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChartTransformState } from "../../src/shared/viewport/useChartTransformState";
import { getXAxisGeometry } from "../../src/cartesian/utils/axis/getCartesianAxisLayout";
import { identity4, setScale, setTranslate } from "../../src/utils/transform";
import { verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";

// Under a live transform the plot keeps the layout measured from the static
// tick list, so the drawn x axis must take `hasTicks` and its label size
// from that list too, even when a zoom and a far pan render no tick.

vi.mock(
  "../../src/cartesian/utils/axis/getCartesianAxisLayout",
  async (original) => {
    const actual =
      await original<
        typeof import("../../src/cartesian/utils/axis/getCartesianAxisLayout")
      >();
    return { ...actual, getXAxisGeometry: vi.fn(actual.getXAxisGeometry) };
  },
);

const DATA = Array.from({ length: 10 }, (_, i) => ({
  x: `c${i}`,
  y: i + 1,
}));
const Y_KEYS: "y"[] = ["y"];

const zoomedState = (k: number, tx: number): ChartTransformState => ({
  panActive: makeMutable(false),
  zoomActive: makeMutable(false),
  origin: makeMutable({ x: 0, y: 0 }),
  matrix: makeMutable(setTranslate(setScale(identity4, k, 1), tx, 0)),
  offset: makeMutable(identity4),
  window: makeMutable<{ x: [number, number]; y: [number, number] }>({
    x: [0, 1],
    y: [0, 1],
  }),
  phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
});

afterEach(() => {
  vi.mocked(getXAxisGeometry).mockClear();
});

describe("XAxis under a live zoom that pans past every category", () => {
  it("keeps the tick and label space the layout reserved", async () => {
    const chart = await mountHeadless(
      verticalChart({
        data: DATA,
        xKey: "x",
        yKeys: Y_KEYS,
        explicitSize: { width: 300, height: 200 },
        headless: true,
        viewport: { x: [0, 4] },
        transformState: zoomedState(2, -100_000),
        xAxis: { font: loadTestFont(), enableRescaling: true },
        children: () => null,
      }),
    );
    const calls = vi
      .mocked(getXAxisGeometry)
      .mock.calls.map(([{ hasTicks, labelHeight }]) => ({
        hasTicks,
        labelHeight,
      }));

    // The transform's layout first, then the drawn axis.
    expect(calls.length).toBeGreaterThan(1);
    expect(calls[0]!.hasTicks).toBe(true);
    expect(calls[0]!.labelHeight).toBeGreaterThan(0);
    for (const call of calls.slice(1)) expect(call).toEqual(calls[0]);
    await chart.unmount();
  });
});
