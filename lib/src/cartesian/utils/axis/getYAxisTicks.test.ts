import { describe, expect, it } from "vitest";
import { makeScale } from "../scales/makeScale";
import { getOwnYTicks, getYAxisTicks, getYScaleTicks } from "./getYAxisTicks";

const primaryScale = makeScale({
  inputBounds: [10, 0],
  outputBounds: [0, 300],
});
const scale = makeScale({ inputBounds: [7, 0], outputBounds: [0, 300] });
const primary = { ticks: [10, 5, 0], scale: primaryScale };

describe("getYAxisTicks", () => {
  it("keeps the first axis's own ticks", () => {
    expect(
      getYAxisTicks({ index: 0, tickCount: 5, ownTicks: [10, 5, 0], scale }),
    ).toEqual([10, 5, 0]);
  });

  it("moves the first axis's ticks onto a secondary axis's scale", () => {
    expect(
      getYAxisTicks({
        index: 1,
        tickCount: 5,
        ownTicks: [7, 6, 5],
        scale,
        primary,
      }),
    ).toEqual([7, 3.5, 0]);
  });

  it("keeps a secondary axis's own tickValues", () => {
    expect(
      getYAxisTicks({
        index: 1,
        tickValues: [0, 7],
        tickCount: 5,
        ownTicks: [0, 7],
        scale,
        primary,
      }),
    ).toEqual([0, 7]);
  });

  it("draws no ticks on any axis with tickCount 0", () => {
    expect(
      getYAxisTicks({ index: 0, tickCount: 0, ownTicks: [], scale }),
    ).toEqual([]);
    expect(
      getYAxisTicks({
        index: 1,
        tickCount: 0,
        ownTicks: [],
        scale,
        primary,
      }),
    ).toEqual([]);
  });
});

describe("getYScaleTicks", () => {
  it("ticks the domain without a plot range", () => {
    const y = makeScale({ inputBounds: [20, 0], outputBounds: [0, 200] });
    expect(getYScaleTicks(y, 5)).toEqual(y.ticks(5));
  });

  // Under a static viewport on y, the ticks of the visible window.
  it("ticks the window the plot shows under a viewport", () => {
    const y = makeScale({
      inputBounds: [20, 0],
      outputBounds: [0, 200],
      viewport: [12, 5],
    });
    expect(getYScaleTicks(y, 5, [0, 200])).toEqual([12, 11, 10, 9, 8, 7, 6, 5]);
  });
});

describe("getOwnYTicks", () => {
  // Domain [20, 0] on the plot, and the same scale zoomed in twice.
  const base = makeScale({ inputBounds: [20, 0], outputBounds: [0, 200] });
  const zoomed = makeScale({ inputBounds: [10, 0], outputBounds: [0, 200] });
  const args = { tickCount: 2, scale: base, rescaled: zoomed };

  it("thins tickValues to tickCount", () => {
    expect(
      getOwnYTicks({
        ...args,
        tickCount: 3,
        tickValues: [0, 1, 2, 3, 4],
        enableRescaling: true,
        transformed: true,
      }),
    ).toEqual([0, 2, 4]);
  });

  it("ticks the scale before the transform without rescaling", () => {
    expect(getOwnYTicks({ ...args, transformed: true })).toEqual([20, 10, 0]);
  });

  it("ticks the rescaled scale with rescaling", () => {
    expect(
      getOwnYTicks({ ...args, enableRescaling: true, transformed: false }),
    ).toEqual([10, 5, 0]);
  });

  it("ticks the window the plot shows under a static viewport", () => {
    expect(
      getOwnYTicks({ ...args, transformed: false, plot: [50, 150] }),
    ).toEqual([15, 10, 5]);
  });

  it("covers half a plot past each edge under a transformState", () => {
    expect(
      getOwnYTicks({ ...args, enableRescaling: true, transformed: true }),
    ).toEqual([-5, 0, 5, 10, 15]);
  });

  it("covers half the viewport window past each edge under both", () => {
    expect(
      getOwnYTicks({
        ...args,
        enableRescaling: true,
        transformed: true,
        plot: [50, 150],
      }),
    ).toEqual([0, 2, 4, 6, 8, 10]);
  });
});
