import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  __advanceTime,
  __animateTimings,
  __copyPathsToUI,
  __flushDerived,
  __lagDerivedValues,
} from "./stubs/react-native-reanimated";
import {
  animatedFixedBarChart,
  animatedLineChart,
} from "./fixtures/animateRestartCharts";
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

beforeEach(() => {
  __lagDerivedValues(true);
  __animateTimings(true);
  __copyPathsToUI(true);
});
afterEach(() => {
  __lagDerivedValues(false);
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
