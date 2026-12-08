import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABEL_GAP,
  getCollidingEdgeTicks,
  getFittedCategoryStride,
  getLabelFootprint,
} from "./fitCategoryTicks";
import { getXAxisLabelPosition } from "./getXAxisLabelPosition";
import { getCategoryStrideIndexes } from "./plotWindow";

const indexes = (count: number, from = 0) =>
  Array.from({ length: count }, (_, i) => from + i);

/** The drawn centres of the labels at `ticks`, as XAxis places them. */
const centres = (
  ticks: number[],
  position: (index: number) => number,
  labelWidth: number,
  plot: readonly [number, number],
) =>
  ticks.map(
    (index) =>
      getXAxisLabelPosition({
        tickPosition: position(index),
        labelWidth,
        chartBounds: { left: plot[0], right: plot[1] },
      }).labelCenterX,
  );

const expectGap = (points: number[], need: number) => {
  for (let i = 1; i < points.length; i++) {
    expect(points[i]! - points[i - 1]!).toBeGreaterThanOrEqual(need - 1e-6);
  }
};

describe("getLabelFootprint", () => {
  it("is the width for upright labels and the line height when steep", () => {
    expect(getLabelFootprint(40, 10)).toBe(40);
    expect(getLabelFootprint(40, 10, 90)).toBeCloseTo(10);
    expect(getLabelFootprint(40, 10, -45)).toBeCloseTo(
      10 / Math.sin(Math.PI / 4),
    );
  });
});

describe("getCategoryStrideIndexes", () => {
  it("keeps the multiples of the stride", () => {
    expect(getCategoryStrideIndexes(indexes(12), 2)).toEqual([
      0, 2, 4, 6, 8, 10,
    ]);
    expect(getCategoryStrideIndexes(indexes(6, 5), 3)).toEqual([6, 9]);
    expect(getCategoryStrideIndexes(indexes(4), 1)).toEqual([0, 1, 2, 3]);
  });
});

describe("getFittedCategoryStride", () => {
  // 10 categories 20 px apart, half a step inside a -10–190 plot.
  const position = (index: number) => index * 20;
  const plot = [-10, 190] as const;

  it("is 1 when every label fits", () => {
    expect(
      getFittedCategoryStride({
        indexes: indexes(10),
        position,
        plot,
        labelWidth: 20 - CATEGORY_LABEL_GAP,
        footprint: 20 - CATEGORY_LABEL_GAP,
      }),
    ).toBe(1);
  });

  it("is the smallest stride whose labels leave the gap", () => {
    // 12 months 30 px apart need 2 steps each: every 2nd month.
    const months = (index: number) => 15 + index * 30;
    const stride = getFittedCategoryStride({
      indexes: indexes(12),
      position: months,
      plot: [0, 360],
      labelWidth: 40,
      footprint: 40,
    });
    expect(stride).toBe(2);
    const ticks = getCategoryStrideIndexes(indexes(12), stride);
    expectGap(centres(ticks, months, 40, [0, 360]), 40 + CATEGORY_LABEL_GAP);
  });

  it("leaves the gap between rotated labels that the axis clamps at the edges", () => {
    // 30 categories across a 0–300 plot; 60 px labels turned upright.
    const at = (index: number) => (index * 300) / 29;
    const footprint = getLabelFootprint(60, 12, 90);
    const stride = getFittedCategoryStride({
      indexes: indexes(30),
      position: at,
      plot: [0, 300],
      labelWidth: 60,
      footprint,
    });
    const ticks = getCategoryStrideIndexes(indexes(30), stride);
    expect(ticks.length).toBeGreaterThan(1);
    expectGap(centres(ticks, at, 60, [0, 300]), footprint + CATEGORY_LABEL_GAP);
  });

  /** The stride search from before it skipped strides: every stride in turn. */
  const everyStride = ({
    indexes: list,
    position: at,
    plot: [from, to],
    labelWidth,
    footprint,
  }: Parameters<typeof getFittedCategoryStride>[0]) => {
    if (list.length <= 1 || !(footprint > 0)) return 1;
    const placed = (index: number) =>
      getXAxisLabelPosition({
        tickPosition: at(index),
        labelWidth,
        chartBounds: { left: Math.min(from, to), right: Math.max(from, to) },
      }).labelCenterX;
    for (let stride = 1; stride < list.length; stride++) {
      const ticks = getCategoryStrideIndexes(list, stride);
      const fits = ticks.every(
        (tick, i) =>
          i === 0 ||
          placed(tick) - placed(ticks[i - 1]!) >=
            footprint + CATEGORY_LABEL_GAP - 1e-6,
      );
      if (fits) return stride;
    }
    return list.length;
  };

  /**
   * `count` category indexes and a position for them, both counting how
   * often the search reads them.
   */
  const counted = (count: number, at: (index: number) => number) => {
    const work = { reads: 0 };
    const list = new Proxy(indexes(count), {
      get(target, key, receiver) {
        if (typeof key === "string" && /^\d+$/.test(key)) work.reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    const position = (index: number) => {
      work.reads++;
      return at(index);
    };
    return { list, position, work };
  };

  it("does linear work when the plot has no width yet", () => {
    // Before layout every label sits at the same place: one label stays.
    const { list, position: at, work } = counted(2000, () => 0);
    const fit = {
      indexes: list,
      position: at,
      plot: [0, 0] as const,
      labelWidth: 30,
      footprint: 30,
    };
    expect(getFittedCategoryStride(fit)).toBe(2000);
    expect(work.reads).toBeLessThan(4 * 2000);
  });

  it("does linear work on a long axis in a narrow plot", () => {
    const {
      list,
      position: at,
      work,
    } = counted(2000, (index) => (index * 100) / 1999);
    const fit = {
      indexes: list,
      position: at,
      plot: [0, 100] as const,
      labelWidth: 20,
      footprint: 20,
    };
    const stride = getFittedCategoryStride(fit);
    expect(work.reads).toBeLessThan(4 * 2000);
    expect(stride).toBe(everyStride({ ...fit, indexes: indexes(2000) }));
    expect(getCategoryStrideIndexes(indexes(2000), stride).length).toBe(3);
  });

  it("finds the stride that trying every stride finds", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 60 }),
        fc.integer({ min: 0, max: 40 }),
        fc.double({ min: 0, max: 400, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.double({ min: 1, max: 80, noNaN: true }),
        fc.double({ min: 0.5, max: 1.5, noNaN: true }),
        (count, from, width, inset, labelWidth, turn) => {
          const window = indexes(count, from);
          const span = Math.max(1, from + count - 1);
          const fit = {
            indexes: window,
            position: (index: number) => inset + (index * width) / span,
            plot: [0, width] as const,
            labelWidth,
            footprint: labelWidth * turn,
          };
          expect(getFittedCategoryStride(fit)).toBe(everyStride(fit));
        },
      ),
    );
  });

  it("keeps one label in the window when one does not leave room for two", () => {
    const window = indexes(5, 3);
    const stride = getFittedCategoryStride({
      indexes: window,
      position,
      plot,
      labelWidth: 150,
      footprint: 150,
    });
    expect(getCategoryStrideIndexes(window, stride)).toHaveLength(1);
  });
});

describe("getCollidingEdgeTicks", () => {
  const fit = { plot: [0, 200] as const, labelWidth: 40, footprint: 40 };

  it("hides a label kept inside the plot that comes too close to its neighbour", () => {
    // In the plot: 2, 50, 100, 150, 198. The end labels are kept inside it
    // with centres 20 and 180, 30 px from their neighbours; they need 44.
    expect(
      getCollidingEdgeTicks(
        [1, 2, 3, 4, 5, 6, 7],
        [-10, 2, 50, 100, 150, 198, 260],
        fit,
      ),
    ).toEqual([2, 6]);
  });

  it("keeps end labels that leave the gap", () => {
    // Centres 20, 70, 120, 170: 50 px apart.
    expect(
      getCollidingEdgeTicks([1, 2, 3, 4], [16, 70, 120, 170], fit),
    ).toEqual([]);
  });

  it("hides the next label too while it is still too close", () => {
    // Rotated labels: 40 wide, 10 of room. Centres 20, 20, 24, 60.
    expect(
      getCollidingEdgeTicks([1, 2, 3, 4], [0, 10, 24, 60], {
        ...fit,
        footprint: 10,
      }),
    ).toEqual([1, 2]);
  });

  it("keeps labels the plot edge did not move, also when they are too close", () => {
    // A zoom out below the fitted stride: centres 60, 80, 100, 120, none
    // moved by the plot edge, 20 px apart where they need 44.
    expect(
      getCollidingEdgeTicks([1, 2, 3, 4], [60, 80, 100, 120], fit),
    ).toEqual([]);
  });

  it("keeps one label when two do not fit", () => {
    // Both are kept inside a 60 px plot: centres 20 and 40.
    expect(
      getCollidingEdgeTicks([1, 2], [10, 50], { ...fit, plot: [0, 60] }),
    ).toEqual([1]);
  });

  it("hides only a run at each end, each hidden label moved by the plot edge and too close to the next", () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -100, max: 300, noNaN: true }), {
          maxLength: 12,
        }),
        fc.double({ min: 5, max: 80, noNaN: true }),
        fc.double({ min: 5, max: 80, noNaN: true }),
        (raw, labelWidth, footprint) => {
          const positions = [...raw].sort((a, b) => a - b);
          const ticks = positions.map((_, i) => i);
          const options = { plot: [0, 200] as const, labelWidth, footprint };
          const hidden = getCollidingEdgeTicks(ticks, positions, options);
          const shown = ticks.filter(
            (i) => positions[i]! >= 0 && positions[i]! <= 200,
          );
          const at = centres(shown, (i) => positions[i]!, labelWidth, [0, 200]);
          const need = footprint + CATEGORY_LABEL_GAP;
          const firstKept = shown.findIndex((tick) => !hidden.includes(tick));
          const start = firstKept < 0 ? shown.length : firstKept;
          const kept = shown.filter((tick) => !hidden.includes(tick));
          // Every hidden tick is in the plot, at the start or end of it.
          expect(hidden.every((tick) => shown.includes(tick))).toBe(true);
          expect(shown.slice(start, start + kept.length)).toEqual(kept);
          // Whether the plot edge moved the label: half of it is outside.
          const moved = (i: number) =>
            positions[shown[i]!]! - labelWidth / 2 < 0 ||
            positions[shown[i]!]! + labelWidth / 2 > 200;
          // A hidden start label was moved and too close to the next label.
          for (let i = 0; i < start; i++) {
            expect(moved(i)).toBe(true);
            expect(at[i + 1]! - at[i]!).toBeLessThan(need);
          }
          for (let i = start + kept.length; i < shown.length; i++) {
            expect(moved(i)).toBe(true);
            expect(at[i]! - at[i - 1]!).toBeLessThan(need);
          }
          // The end labels left keep the gap or were not moved, unless only
          // one is left.
          if (kept.length > 1) {
            const end = start + kept.length - 1;
            if (moved(start)) {
              expect(at[start + 1]! - at[start]!).toBeGreaterThanOrEqual(
                need - 1e-6,
              );
            }
            if (moved(end)) {
              expect(at[end]! - at[end - 1]!).toBeGreaterThanOrEqual(
                need - 1e-6,
              );
            }
          } else {
            expect(kept.length).toBe(shown.length ? 1 : 0);
          }
        },
      ),
    );
  });
});
