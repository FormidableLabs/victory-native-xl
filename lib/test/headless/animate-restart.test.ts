import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  __advanceTime,
  __animateTimings,
  __copyPathsToUI,
  __flushDerived,
  __lagDerivedValues,
  __markSharedValues,
} from "./stubs/react-native-reanimated";
import {
  animatedFixedBarChart,
  animatedLineChart,
  easedFixedBarChart,
  easedPieChart,
  toData,
  toSlices,
} from "./fixtures/animateRestartCharts";
import { fixedGeometryState } from "./fixtures/fixedGeometryCharts";
import { mountHeadless } from "./utils/mountHeadless";
import type { SceneNode } from "./utils/skiaInternals";
import { readBoxed } from "./utils/readBoxed";
import { scenePath } from "./utils/sceneProps";

// An animation that a new target interrupts must go on from what is on
// screen: the first frame after the restart is the last frame before it.

/** The SVG of every path drawn in `color`, read as the UI thread draws it. */
const drawnPaths = (node: SceneNode, color: string): string[] => {
  const props = node.props ?? {};
  const own = readBoxed(props.color);
  const out: string[] = [];
  if (node.type === "skPath" && own === color) {
    out.push(scenePath(readBoxed(props.path)).toSVGString());
  }
  for (const child of node.children ?? [])
    out.push(...drawnPaths(child, color));
  return out;
};

/** One UI frame: the clock moves, then every mapper runs (chains settle). */
const frame = (ms: number) => {
  __advanceTime(ms);
  for (let i = 0; i < 3; i++) __flushDerived();
};

// Skia 3 copies the plain objects of a node's props, so the scene only follows
// a shared value that is marked as one.
beforeEach(() => {
  __lagDerivedValues(true);
  __markSharedValues(true);
  __animateTimings(true);
  __copyPathsToUI(true);
});
afterEach(() => {
  __lagDerivedValues(false);
  __markSharedValues(false);
  __animateTimings(false);
});

describe.each([
  ["Line", animatedLineChart, "red"],
  ["Bar with fixed geometry", animatedFixedBarChart, "blue"],
] as const)("%s with animate, interrupted", (_, chart, color) => {
  it("goes on from the shape on screen", async () => {
    const mounted = await mountHeadless(chart([10, 10, 10, 10, 10], 300));
    const drawn = () => drawnPaths(mounted.scene(), color);
    frame(16);
    const start = drawn();

    await mounted.rerender(chart([50, 50, 50, 50, 50], 300));
    frame(150);
    const before = drawn();
    expect(before).not.toEqual(start);

    await mounted.rerender(chart([90, 90, 90, 90, 90], 300));
    frame(0);
    expect(drawn()).toEqual(before);

    // It then reaches the new target.
    frame(300);
    const end = drawn();
    const atRest = await mountHeadless(chart([90, 90, 90, 90, 90], 300));
    frame(16);
    expect(end).toEqual(drawnPaths(atRest.scene(), color));

    await atRest.unmount();
    await mounted.unmount();
  });

  it("never jumps at a restart, whatever the update times and durations", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 50, max: 800 }),
        fc.array(
          fc.record({
            wait: fc.integer({ min: 0, max: 900 }),
            y: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 2, maxLength: 5 },
        ),
        async (duration, updates) => {
          const mounted = await mountHeadless(
            chart([20, 40, 60, 40, 20], duration),
          );
          try {
            const drawn = () => drawnPaths(mounted.scene(), color);
            frame(16);
            for (const { wait, y } of updates) {
              frame(wait);
              const before = drawn();
              await mounted.rerender(
                chart([y, 100 - y, y, 100 - y, y], duration),
              );
              frame(0);
              expect(drawn()).toEqual(before);
            }
          } finally {
            await mounted.unmount();
          }
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe("Bar with fixed geometry and an easing made while rendering", () => {
  it("keeps its animation over a render with the same data, and eases the next change with the newest easing", async () => {
    const low = toData([10, 10, 10, 10, 10]);
    const mid = toData([50, 50, 50, 50, 50]);
    const high = toData([90, 90, 90, 90, 90]);
    const square = (t: number) => t * t;

    const state = fixedGeometryState();
    const mounted = await mountHeadless(easedFixedBarChart(low, state));
    const drawn = () => drawnPaths(mounted.scene(), "blue");
    frame(16);
    await mounted.rerender(easedFixedBarChart(mid, state));
    frame(150);

    // The parent renders again with a new data array of the same values and
    // a new easing function: the animation ends on time.
    await mounted.rerender(
      easedFixedBarChart(toData([50, 50, 50, 50, 50]), state, square),
    );
    frame(150);
    const onTime = drawn();

    // The next change eases with that newest easing: half its time, a
    // quarter of the way.
    await mounted.rerender(easedFixedBarChart(high, state, square));
    frame(150);
    const halfTime = drawn();

    // The stub's clock moves every mounted chart, so the references are
    // mounted after the frames above are read.
    const midAtRest = await mountHeadless(
      easedFixedBarChart(mid, fixedGeometryState()),
    );
    frame(16);
    expect(onTime).toEqual(drawnPaths(midAtRest.scene(), "blue"));

    const linearState = fixedGeometryState();
    const linear = await mountHeadless(easedFixedBarChart(mid, linearState));
    frame(16);
    await linear.rerender(easedFixedBarChart(high, linearState));
    frame(75);
    expect(halfTime).toEqual(drawnPaths(linear.scene(), "blue"));

    await linear.unmount();
    await midAtRest.unmount();
    await mounted.unmount();
  });
});

describe("Pie.Slice with an easing made while rendering", () => {
  it("keeps its animation over a render with the same data, and eases the next change with the newest easing", async () => {
    const first = toSlices([1, 1, 2]);
    const second = toSlices([2, 1, 1]);
    const third = toSlices([1, 3, 1]);
    const square = (t: number) => t * t;

    const mounted = await mountHeadless(easedPieChart(first));
    const drawn = () => drawnPaths(mounted.scene(), "red");
    frame(16);
    await mounted.rerender(easedPieChart(second));
    frame(150);

    // The parent renders again with the same data and a new easing function:
    // the animation ends on time.
    await mounted.rerender(easedPieChart(second, square));
    frame(150);
    const onTime = drawn();

    // The next change eases with that newest easing: half its time, a
    // quarter of the way.
    await mounted.rerender(easedPieChart(third, square));
    frame(150);
    const halfTime = drawn();

    // The stub's clock moves every mounted chart, so the references are
    // mounted after the frames above are read.
    const secondAtRest = await mountHeadless(easedPieChart(second));
    frame(16);
    expect(onTime).toEqual(drawnPaths(secondAtRest.scene(), "red"));

    const linear = await mountHeadless(easedPieChart(second));
    frame(16);
    await linear.rerender(easedPieChart(third));
    frame(75);
    expect(halfTime).toEqual(drawnPaths(linear.scene(), "red"));

    await linear.unmount();
    await secondAtRest.unmount();
    await mounted.unmount();
  });
});
