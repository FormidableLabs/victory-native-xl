import { describe, expect, it } from "vitest";
import { makeScale } from "../scales/makeScale";
import {
  getAnchoredCategoryTicks,
  getCategoryStrideTicks,
  getCategoryWindowTicks,
  getCoveredWindow,
  getPlotWindow,
} from "./plotWindow";

const PLOT: [number, number] = [20, 320];

describe("getPlotWindow", () => {
  it("is the viewport when the axis has no padding", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: PLOT,
      viewport: [2, 6],
    });
    const window = getPlotWindow(scale, PLOT)!;
    expect(window[0]).toBeCloseTo(2, 7);
    expect(window[1]).toBeCloseTo(6, 7);
    // A tick exactly at an edge is inside, whatever invert's float error.
    expect(window[0]).toBeLessThanOrEqual(2);
    expect(window[1]).toBeGreaterThanOrEqual(6);
  });

  it("reaches into the domain as far as the padding does", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: PLOT,
      viewport: [2, 6],
      padStart: 30,
      padEnd: 30,
    });
    // 4 units over 240 px: 30 px is 0.5.
    const window = getPlotWindow(scale, PLOT)!;
    expect(window[0]).toBeCloseTo(1.5, 7);
    expect(window[1]).toBeCloseTo(6.5, 7);
  });

  it("keeps domain order on a reversed range (y)", () => {
    const scale = makeScale({
      inputBounds: [20, 0],
      outputBounds: [0, 200],
      viewport: [12, 5],
    });
    const window = getPlotWindow(scale, [200, 0])!;
    expect(window[0]).toBeCloseTo(12, 7);
    expect(window[1]).toBeCloseTo(5, 7);
  });

  it("inverts a log scale at the plot ends", () => {
    const scale = makeScale({
      inputBounds: [1, 1024],
      outputBounds: PLOT,
      viewport: [4, 64],
      axisScale: "log",
    });
    const window = getPlotWindow(scale, PLOT)!;
    expect(window[0]).toBeCloseTo(4, 6);
    expect(window[1]).toBeCloseTo(64, 6);
  });

  it("is undefined when padding took the plot", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: PLOT,
      viewport: [2, 6],
      padStart: 200,
      padEnd: 200,
    });
    expect(getPlotWindow(scale, PLOT)).toBeUndefined();
  });
});

describe("getCategoryWindowTicks", () => {
  it("keeps the indexes inside the window", () => {
    expect(getCategoryWindowTicks(12, 5, [2.5, 7.5])).toEqual([3, 4, 5, 6, 7]);
    expect(getCategoryWindowTicks(12, 5, [7.5, 2.5])).toEqual([3, 4, 5, 6, 7]);
  });

  it("downsamples the indexes inside the window", () => {
    expect(getCategoryWindowTicks(12, 3, [0, 11])).toEqual([0, 6, 11]);
  });

  it("stays inside the categories", () => {
    expect(getCategoryWindowTicks(4, 5, [-3, 9])).toEqual([0, 1, 2, 3]);
    expect(getCategoryWindowTicks(4, 5, [1.2, 1.8])).toEqual([]);
  });
});

describe("getCategoryStrideTicks", () => {
  it("extends a stride-1 window list to every category", () => {
    expect(getCategoryStrideTicks(12, [3, 4, 5, 6, 7], [2.5, 7.5])).toEqual(
      Array.from({ length: 12 }, (_, i) => i),
    );
  });

  it("extends at the window list's stride, keeping its phase", () => {
    // Indexes 3..7 downsampled to 3 ticks: [3, 5, 7].
    const window = getCategoryWindowTicks(12, 3, [2.5, 7.5]);
    expect(window).toEqual([3, 5, 7]);
    expect(getCategoryStrideTicks(12, window, [2.5, 7.5])).toEqual([
      1, 3, 5, 7, 9, 11,
    ]);
  });

  it("keeps the window list itself when its stride is not uniform", () => {
    // Indexes 0..5 downsampled to 5 ticks round to [0, 1, 3, 4, 5].
    const window = getCategoryWindowTicks(12, 5, [0, 5]);
    expect(window).toEqual([0, 1, 3, 4, 5]);
    expect(getCategoryStrideTicks(12, window, [0, 5])).toEqual([
      0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it("strides a single tick by the window's index count", () => {
    // tickCount 1 over indexes 3..7 keeps d (3); the stride is the 5
    // indexes in the window, so only d is in the plot at identity.
    const window = getCategoryWindowTicks(12, 1, [2.5, 7.5]);
    expect(window).toEqual([3]);
    expect(getCategoryStrideTicks(12, window, [2.5, 7.5])).toEqual([3, 8]);
    // One index in the window: stride 1.
    expect(getCategoryStrideTicks(4, [2], [1.5, 2.5])).toEqual([0, 1, 2, 3]);
  });

  it("renders every category when the window holds no index", () => {
    expect(getCategoryWindowTicks(12, 5, [2.2, 2.8])).toEqual([]);
    expect(getCategoryStrideTicks(12, [], [2.2, 2.8])).toEqual(
      Array.from({ length: 12 }, (_, i) => i),
    );
  });

  it("keeps only the ticks inside the covered window", () => {
    // 365 days, a 7-day window at stride 1: 10 labels, not 365.
    const window: [number, number] = [0, 6];
    expect(
      getCategoryStrideTicks(365, [0, 1, 2, 3, 4, 5, 6], window, [-3, 9]),
    ).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Panned to days 100..106: the stride from the window list, both sides.
    expect(
      getCategoryStrideTicks(365, [100, 102, 104, 106], [100, 106], [97, 109]),
    ).toEqual([98, 100, 102, 104, 106, 108]);
    // A static window list far from the covered window (CategoryYAxis after
    // a long pan): the window list, then the stride lattice inside the
    // covered window.
    expect(
      getCategoryStrideTicks(365, [3, 5, 7], [2.5, 7.5], [96.5, 109]),
    ).toEqual([3, 5, 7, 97, 99, 101, 103, 105, 107, 109]);
    expect(
      getCategoryStrideTicks(365, [103, 105, 107], [102.5, 107.5], [2.5, 9]),
    ).toEqual([3, 5, 7, 9, 103, 105, 107]);
    // No index in the window: the covered indexes only.
    expect(getCategoryStrideTicks(12, [], [2.2, 2.8], [1.9, 3.1])).toEqual([
      2, 3,
    ]);
  });
});

describe("getCoveredWindow", () => {
  it("adds half a span on each side, in either order", () => {
    expect(getCoveredWindow([0, 6])).toEqual([-3, 9]);
    expect(getCoveredWindow([9, 3])).toEqual([0, 12]);
  });
});

describe("getAnchoredCategoryTicks under a committed transform", () => {
  // Twelve categories, a static window [2.5, 7.5] (indexes 3..7) at 3
  // ticks: W0 = d, f, h (3, 5, 7), stride 2. `XAxis` passes its windows in
  // domain order, ascending; `CategoryYAxis` may pass them descending.
  const at = (
    window: [number, number],
    staticWindow: readonly [number, number] = [2.5, 7.5],
  ) =>
    getAnchoredCategoryTicks({
      categoryCount: 12,
      tickCount: 3,
      staticTicks: [3, 5, 7],
      staticWindow,
      window,
    });
  const inside = (ticks: number[], window: readonly [number, number]) =>
    ticks.filter(
      (tick) =>
        tick >= Math.min(window[0], window[1]) &&
        tick <= Math.max(window[0], window[1]),
    );

  it("renders W0 and its lattice at identity, measured from W0", () => {
    expect(at([2.5, 7.5])).toEqual({
      ticks: [1, 3, 5, 7, 9],
      measured: [3, 5, 7],
    });
  });

  it("keeps the phase of W0 for a pan by 1, 2 and 3 bands", () => {
    for (const [bands, expected] of [
      [1, [5, 7]],
      [2, [5, 7, 9]],
      [3, [7, 9]],
    ] as const) {
      const window: [number, number] = [2.5 + bands, 7.5 + bands];
      const { ticks, measured } = at(window);
      expect(inside(ticks, window), `${bands} bands`).toEqual(expected);
      // Every rendered index stays on the lattice d, f, h, ...
      ticks.forEach((tick) =>
        expect(Math.abs(tick - 3) % 2, `${bands}: ${tick}`).toBe(0),
      );
      expect(measured).toEqual([3, 5, 7]);
    }
  });

  it("is the same for a descending window (CategoryYAxis)", () => {
    expect(at([8.5, 3.5], [7.5, 2.5])).toEqual(at([3.5, 8.5]));
  });

  it("keeps W0's stride while the span is within 10% of the static span", () => {
    expect(at([2.5, 7.9]).ticks).toEqual([1, 3, 5, 7, 9]);
    expect(at([2.75, 7.25]).ticks).toEqual([1, 3, 5, 7, 9]);
  });

  it("re-strides from the committed list on a zoom out (x0.5), anchored at W0[0]", () => {
    // The committed window [2.5, 12.5] holds 3..11; 3 ticks: 3, 7, 11.
    expect(at([2.5, 12.5])).toEqual({
      ticks: [3, 7, 11],
      measured: [3, 7, 11],
    });
    // Panned too: the committed list is 4, 8, 11 (stride 4), but the phase
    // stays at d (3 + 4j), not at the window's first index.
    expect(at([3.5, 13.5])).toEqual({ ticks: [3, 7, 11], measured: [7, 11] });
  });

  it("re-strides on a zoom in (x2)", () => {
    // [2.5, 5] holds 3..5 at stride 1; covered [1.25, 6.25].
    expect(at([2.5, 5])).toEqual({
      ticks: [2, 3, 4, 5, 6],
      measured: [3, 4, 5],
    });
    // A one-tick committed list: the stride is its index count.
    expect(
      getAnchoredCategoryTicks({
        categoryCount: 12,
        tickCount: 1,
        staticTicks: [3],
        staticWindow: [2.5, 7.5],
        window: [2.5, 5],
      }).ticks,
    ).toEqual([3, 6]);
  });

  it("renders every covered index with no W0 or no committed list", () => {
    expect(
      getAnchoredCategoryTicks({
        categoryCount: 12,
        tickCount: 3,
        staticTicks: [],
        staticWindow: [2.2, 2.8],
        window: [2.2, 2.8],
      }).ticks,
    ).toEqual([2, 3]);
    // Zoomed out from an empty W0: anchored at the committed list's first.
    expect(
      getAnchoredCategoryTicks({
        categoryCount: 12,
        tickCount: 3,
        staticTicks: [],
        staticWindow: [2.2, 2.8],
        window: [2.2, 7.2],
      }).ticks,
    ).toEqual([1, 3, 5, 7, 9]);
  });
});
