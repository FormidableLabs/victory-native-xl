import { afterEach, describe, expect, it, vi } from "vitest";
import { transformInputData } from "../../src/cartesian/utils/data/transformInputData";
import { type ChartOverrides, verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// Axis props written inline are new objects on every render. The chart compares
// them by value, so a render with no prop change does not run the data
// transform again.

vi.mock(
  "../../src/cartesian/utils/data/transformInputData",
  async (original) => {
    const actual =
      await original<
        typeof import("../../src/cartesian/utils/data/transformInputData")
      >();
    return { ...actual, transformInputData: vi.fn(actual.transformInputData) };
  },
);

const DATA = [
  { x: 0, y: 10 },
  { x: 1, y: 30 },
];
// Module constant, so the first test checks the axis props alone.
const Y_KEYS: "y"[] = ["y"];
type Overrides = ChartOverrides<(typeof DATA)[number], "x", "y">;

const chart = (yKeys = Y_KEYS, props: Overrides = {}) =>
  verticalChart({
    data: DATA,
    xKey: "x",
    yKeys,
    explicitSize: { width: 200, height: 200 },
    headless: true,
    xAxis: { tickCount: 4, lineColor: "#cccccc", tickValues: [0, 1] },
    yAxis: [{ tickCount: 3, domain: [0, 40] }],
    frame: { lineWidth: 1 },
    children: () => null,
    ...props,
  });

afterEach(() => {
  vi.mocked(transformInputData).mockClear();
});

describe("CartesianChart with inline axis props", () => {
  it("runs the transform once over a render with no prop change", async () => {
    const mounted = await mountHeadless(chart());
    const first = vi.mocked(transformInputData).mock.calls.length;
    await mounted.rerender(chart());

    expect(first).toBeGreaterThan(0);
    expect(vi.mocked(transformInputData).mock.calls.length).toBe(first);
    await mounted.unmount();
  });

  it("compares an inline yKeys by its elements", async () => {
    const mounted = await mountHeadless(chart(["y"]));
    const first = vi.mocked(transformInputData).mock.calls.length;
    await mounted.rerender(chart(["y"]));

    expect(first).toBeGreaterThan(0);
    expect(vi.mocked(transformInputData).mock.calls.length).toBe(first);
    await mounted.unmount();
  });

  // Each case builds a new object with equal content on every call.
  it.each<{ prop: string; value: () => Overrides }>([
    { prop: "padding", value: () => ({ padding: { left: 10, top: 5 } }) },
    {
      prop: "domainPadding",
      value: () => ({ domainPadding: { left: 8, right: 8 } }),
    },
    { prop: "domain", value: () => ({ domain: { x: [0, 1], y: [0, 40] } }) },
    { prop: "viewport", value: () => ({ viewport: { x: [0, 0.5] } }) },
  ])("compares an inline $prop by value", async ({ value }) => {
    const mounted = await mountHeadless(chart(Y_KEYS, value()));
    const first = vi.mocked(transformInputData).mock.calls.length;
    await mounted.rerender(chart(Y_KEYS, value()));

    expect(first).toBeGreaterThan(0);
    expect(vi.mocked(transformInputData).mock.calls.length).toBe(first);
    await mounted.unmount();
  });
});
