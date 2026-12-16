import { afterEach, describe, expect, it, vi } from "vitest";
import { useChartViewport } from "../../src/shared/viewport/useChartViewport";
import { createTransformState } from "./fixtures/mountedCharts";
import { horizontalChart, verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// `snap: "category"` follows where the chart places its categories: a
// horizontal chart places its rows by index whatever their labels, so
// numeric labels snap like string ones.

vi.mock("../../src/shared/viewport/useChartViewport", async (original) => {
  const actual =
    await original<
      typeof import("../../src/shared/viewport/useChartViewport")
    >();
  return { ...actual, useChartViewport: vi.fn(actual.useChartViewport) };
});

afterEach(() => {
  vi.mocked(useChartViewport).mockClear();
  vi.restoreAllMocks();
});

/** The snap lattices the chart last gave its viewport. */
const lastSnap = () => {
  const calls = vi.mocked(useChartViewport).mock.calls;
  return calls[calls.length - 1]?.[0]?.settings?.snap;
};

const rows = <X>(labels: X[]) => labels.map((x, i) => ({ x, y: (i + 1) * 3 }));

describe("category snapping on a horizontal chart", () => {
  const mountWith = async (labels: (number | string)[]) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chart = await mountHeadless(
      horizontalChart({
        data: rows(labels),
        xKey: "x",
        yKeys: ["y"],
        orientation: "horizontal",
        categoryLayout: "band",
        explicitSize: { width: 300, height: 200 },
        headless: true,
        transformState: createTransformState(),
        transformConfig: {
          pan: { dimensions: ["y"] },
          snap: { y: "category" },
        },
        children: () => null,
      }),
    );
    const snap = lastSnap();
    const warnings = warn.mock.calls.map(([message]) => String(message));
    await chart.unmount();
    warn.mockRestore();
    return { snap, warnings };
  };

  it("snaps numeric labels to the same band starts as string labels", async () => {
    const numeric = await mountWith([10, 20, 40]);
    const strings = await mountWith(["10", "20", "40"]);
    expect(strings.snap?.y).toHaveLength(3);
    expect(numeric.snap).toEqual(strings.snap);
    expect(numeric.warnings.filter((w) => w.includes("snap"))).toEqual([]);
  });
});

describe("category snapping on a vertical numeric axis", () => {
  it("is ignored, with a warning, where the values place the points", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chart = await mountHeadless(
      verticalChart({
        data: rows([10, 20, 40]),
        xKey: "x",
        yKeys: ["y"],
        explicitSize: { width: 300, height: 200 },
        headless: true,
        transformState: createTransformState(),
        transformConfig: {
          pan: { dimensions: ["x"] },
          snap: { x: "category" },
        },
        children: () => null,
      }),
    );
    expect(lastSnap()?.x).toBeNull();
    expect(
      warn.mock.calls.some(([message]) => String(message).includes("snap.x")),
    ).toBe(true);
    await chart.unmount();
  });

  it("keeps a numeric step", async () => {
    const chart = await mountHeadless(
      verticalChart({
        data: rows([10, 20, 40]),
        xKey: "x",
        yKeys: ["y"],
        explicitSize: { width: 300, height: 200 },
        headless: true,
        transformState: createTransformState(),
        transformConfig: { pan: { dimensions: ["x"] }, snap: { x: 10 } },
        children: () => null,
      }),
    );
    expect(lastSnap()?.x?.length).toBeGreaterThan(1);
    await chart.unmount();
  });
});
