import { scaleLinear } from "d3-scale";
import { describe, expect, it } from "vitest";
import type { TickGenerator } from "../../../types";
import { getXAxisTicks } from "./getXAxisTicks";
import { makeScale } from "../scales/makeScale";
import { getPlotWindow } from "./plotWindow";
import { scaleTicks, timeTicks, utcTicks } from "./tickGenerator";

// Under a static viewport the list is the generator over the plot window,
// and every tick lies in it.
describe("getXAxisTicks under a static viewport", () => {
  const PLOT: [number, number] = [18, 300];
  const DAY = 86_400_000;
  const START = Date.UTC(2026, 0, 1);
  const cases: {
    name: string;
    bounds: [number, number];
    viewport: [number, number];
    generate: TickGenerator;
    axisScale?: "log";
  }[] = [
    { name: "linear", bounds: [0, 10], viewport: [2, 6], generate: scaleTicks },
    {
      name: "log",
      bounds: [1, 1024],
      viewport: [4, 64],
      generate: scaleTicks,
      axisScale: "log",
    },
    {
      name: "utc",
      bounds: [START, START + 364 * DAY],
      viewport: [START + 100 * DAY, START + 107 * DAY],
      generate: utcTicks,
    },
    {
      name: "time",
      bounds: [START, START + 364 * DAY],
      viewport: [START + 100 * DAY, START + 107 * DAY],
      generate: timeTicks,
    },
  ];

  it.each(cases)(
    "$name: the generator over the window",
    ({ bounds, viewport, generate, axisScale }) => {
      const xScale = makeScale({
        inputBounds: bounds,
        outputBounds: PLOT,
        viewport,
        axisScale,
      });
      const window = getPlotWindow(xScale, PLOT)!;
      const ticks = getXAxisTicks({
        isNumericalData: true,
        ix: [],
        tickCount: 5,
        xScale,
        generateTicks: generate,
        window,
      });
      expect(ticks).toEqual(generate(xScale, window, 5));
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      for (const tick of ticks) {
        expect(xScale(tick)).toBeGreaterThanOrEqual(PLOT[0] - 1e-6);
        expect(xScale(tick)).toBeLessThanOrEqual(PLOT[1] + 1e-6);
      }
    },
  );

  it("takes the categories inside the window", () => {
    expect(
      getXAxisTicks({
        isNumericalData: false,
        ix: "abcdefghijkl".split(""),
        tickCount: 5,
        xScale: scaleLinear([0, 11], [0, 100]),
        window: [2.5, 7.5],
      }),
    ).toEqual([3, 4, 5, 6, 7]);
  });

  it("keeps tickValues as they are", () => {
    expect(
      getXAxisTicks({
        isNumericalData: true,
        ix: [],
        tickCount: 5,
        tickValues: [0, 2.5, 5, 7.5, 10],
        xScale: scaleLinear([0, 10], [0, 100]),
        window: [2, 6],
      }),
    ).toEqual([0, 2.5, 5, 7.5, 10]);
  });
});

describe("getXAxisTicks", () => {
  it("uses scale ticks for numerical data without explicit tick values", () => {
    const ticks = getXAxisTicks({
      isNumericalData: true,
      ix: [0, 1, 2],
      tickCount: 3,
      xScale: scaleLinear([0, 2], [0, 100]),
    });

    expect(ticks).toEqual([0, 0.5, 1, 1.5, 2]);
  });

  it("derives numerical ticks from the scale supplied by the axis caller", () => {
    const fixedViewportTicks = getXAxisTicks({
      isNumericalData: true,
      ix: Array.from({ length: 12 }, (_, index) => index),
      tickCount: 3,
      xScale: scaleLinear([5, 11], [0, 300]),
    });

    const rescaledViewportTicks = getXAxisTicks({
      isNumericalData: true,
      ix: Array.from({ length: 12 }, (_, index) => index),
      tickCount: 3,
      xScale: scaleLinear([0, 6], [0, 300]),
    });

    expect(fixedViewportTicks).toEqual([6, 8, 10]);
    expect(rescaledViewportTicks).toEqual([0, 2, 4, 6]);
  });

  it("downsamples explicit tick values", () => {
    const ticks = getXAxisTicks({
      isNumericalData: true,
      ix: [0, 1, 2],
      tickCount: 3,
      tickValues: [0, 1, 2, 3, 4],
      xScale: scaleLinear([0, 4], [0, 100]),
    });

    expect(ticks).toEqual([0, 2, 4]);
  });

  it("uses data indexes for ordinal data instead of scale ticks", () => {
    const ticks = getXAxisTicks({
      isNumericalData: false,
      ix: ["alpha", "beta", "gamma"],
      tickCount: 3,
      xScale: scaleLinear([0, 2], [0, 100]),
    });

    expect(ticks).toEqual([0, 1, 2]);
  });

  it("returns no ordinal ticks when tick count is zero", () => {
    const ticks = getXAxisTicks({
      isNumericalData: false,
      ix: ["alpha", "beta", "gamma"],
      tickCount: 0,
      xScale: scaleLinear([0, 2], [0, 100]),
    });

    expect(ticks).toEqual([]);
  });

  it("downsamples ordinal indexes to tick count", () => {
    const ticks = getXAxisTicks({
      isNumericalData: false,
      ix: ["alpha", "beta", "gamma", "delta", "epsilon"],
      tickCount: 3,
      xScale: scaleLinear([0, 4], [0, 100]),
    });

    expect(ticks).toEqual([0, 2, 4]);
  });
});
