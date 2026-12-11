import { describe, expect, it, vi } from "vitest";
import type { Matrix4 } from "react-native-skia";
import { identity4 } from "../../utils/transform";
import type { ViewportLayout } from "./viewportMath";
import { readChartMatrix } from "./useChartViewport";
import { fakeSharedValue as value } from "../../../test/utils/fakeSharedValue";

// The hook file loads the native module; only the pure reader is under test.
vi.mock("react-native-reanimated", () => ({}));

const plotValue = (initial: ViewportLayout | null) => value(initial);

describe("readChartMatrix", () => {
  const A: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
  const B: ViewportLayout = { left: 90, top: 30, width: 500, height: 260 };
  // x [0.4, 0.5] and y [0.25, 0.75] on A: kx = 10, tx = 50 · −9 − 10 · 0.4 ·
  // 400; ky = 2, ty = 20 · −1 − 2 · 0.25 · 300.
  // prettier-ignore
  const onA: Matrix4 = [
    10, 0, 0, -2050,
    0, 2, 0, -170,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];

  it("is the identity without a transformState", () => {
    expect(
      readChartMatrix({
        state: undefined,
        plot: undefined,
        applied: plotValue(A),
      }),
    ).toBe(identity4);
  });

  it("is the state's matrix object on the plot the matrix is made for", () => {
    const state = value(onA);
    expect(
      readChartMatrix({
        state,
        plot: plotValue(A),
        applied: plotValue({ ...A }),
      }),
    ).toBe(onA);
    expect(
      readChartMatrix({ state, plot: plotValue(null), applied: plotValue(B) }),
    ).toBe(onA);
    expect(
      readChartMatrix({ state, plot: plotValue(A), applied: plotValue(null) }),
    ).toBe(onA);
  });

  it("shows the same window on the chart's own plot", () => {
    const applied = plotValue(B);
    const plot = plotValue(A);
    const sources = { state: value(onA), plot, applied };
    const onB = readChartMatrix(sources);
    // On B: tx = 90 · −9 − 10 · 0.4 · 500, ty = 30 · −1 − 2 · 0.25 · 260.
    expect(onB[0]).toBeCloseTo(10, 9);
    expect(onB[3]).toBeCloseTo(-2810, 9);
    expect(onB[5]).toBeCloseTo(2, 9);
    expect(onB[7]).toBeCloseTo(-160, 9);
    // It reads its sources at each call.
    applied.value = A;
    expect(readChartMatrix(sources)).toBe(onA);
  });
});
