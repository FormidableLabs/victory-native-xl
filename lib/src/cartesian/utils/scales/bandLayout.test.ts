import { describe, expect, it } from "vitest";
import { scaleLinear, scaleUtc } from "d3-scale";
import { getBandDomain, getBandStepPx } from "./bandLayout";
import { widenByOne } from "./getXScaleInputBounds";
import { widenTimeDomain } from "./timeScale";

const DAY = 86_400_000;

// The category axis's domain and step in band mode.
describe("getBandDomain", () => {
  it("gives a categorical axis one unit per category, half a unit past each end", () => {
    expect(
      getBandDomain({
        categorical: true,
        inputs: [0, 1, 2],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [-0.5, 2.5], step: 1 });
    expect(
      getBandDomain({ categorical: true, inputs: [0], widen: widenByOne }),
    ).toEqual({ domain: [-0.5, 0.5], step: 1 });
  });

  it("ignores a user domain on a categorical axis, as point mode does", () => {
    expect(
      getBandDomain({
        categorical: true,
        inputs: [0, 1, 2, 3],
        domain: [1, 2],
        tickDomain: [0, 9],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [-0.5, 3.5], step: 1 });
  });

  it("steps uniform numeric data by its gap and widens each end by half of it", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [10, 20, 30, 40],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [5, 45], step: 10 });
  });

  it("steps non-uniform numeric data by the smallest positive gap", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [0, 1, 3, 7],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [-0.5, 7.5], step: 1 });
  });

  it("counts distinct finite inputs only", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [4, 2, 2, NaN, 8, Infinity, 4],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [1, 9], step: 2 });
  });

  it("keeps today's widening for a single value, and steps by the whole span", () => {
    expect(
      getBandDomain({ categorical: false, inputs: [5, 5], widen: widenByOne }),
    ).toEqual({ domain: [4, 6], step: 2 });
    const t = Date.UTC(2026, 0, 10);
    expect(
      getBandDomain({
        categorical: false,
        inputs: [t],
        widen: (value) => widenTimeDomain("utc", value),
      }),
    ).toEqual({ domain: [t - DAY, t + DAY], step: 2 * DAY });
  });

  it("steps epoch ms by the smallest gap in ms", () => {
    const start = Date.UTC(2026, 0, 1);
    const days = [0, 1, 2, 4].map((day) => start + day * DAY);
    expect(
      getBandDomain({
        categorical: false,
        inputs: days,
        widen: (value) => widenTimeDomain("utc", value),
      }),
    ).toEqual({
      domain: [start - DAY / 2, start + 4.5 * DAY],
      step: DAY,
    });
  });

  // An explicit domain end is kept exactly; only derived ends widen.
  it("keeps explicit domain.x ends exactly", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [10, 20, 30],
        domain: [0, 100],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [0, 100], step: 10 });
    expect(
      getBandDomain({
        categorical: false,
        inputs: [10, 20, 30],
        domain: [12],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [12, 35], step: 10 });
  });

  it("widens ends that come from tickValues", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [10, 20, 30],
        tickDomain: [0, 40],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [-5, 45], step: 10 });
  });

  it("gives a single value under an explicit domain the whole domain as its step", () => {
    expect(
      getBandDomain({
        categorical: false,
        inputs: [5],
        domain: [0, 10],
        widen: widenByOne,
      }),
    ).toEqual({ domain: [0, 10], step: 10 });
  });

  it("has no band without inputs", () => {
    expect(
      getBandDomain({ categorical: true, inputs: [], widen: widenByOne }),
    ).toBeUndefined();
    expect(
      getBandDomain({ categorical: false, inputs: [NaN], widen: widenByOne }),
    ).toBeUndefined();
  });
});

describe("getBandStepPx", () => {
  it("reads the step in pixels from the final scale", () => {
    const scale = scaleLinear().domain([-0.5, 3.5]).range([0, 200]);
    expect(getBandStepPx(scale, { domain: [-0.5, 3.5], step: 1 })).toBe(50);
  });

  it("is positive on a reversed range", () => {
    const scale = scaleLinear().domain([-0.5, 3.5]).range([200, 0]);
    expect(getBandStepPx(scale, { domain: [-0.5, 3.5], step: 1 })).toBe(50);
  });

  it("grows with a zoomed range", () => {
    const scale = scaleLinear().domain([-0.5, 3.5]).range([-200, 400]);
    expect(getBandStepPx(scale, { domain: [-0.5, 3.5], step: 1 })).toBe(150);
  });

  it("works over epoch ms", () => {
    const start = Date.UTC(2026, 0, 1);
    const scale = scaleUtc()
      .domain([start, start + 10 * DAY])
      .range([0, 300]);
    expect(
      getBandStepPx(scale, {
        domain: [start, start + 10 * DAY],
        step: DAY,
      }),
    ).toBeCloseTo(30, 9);
  });
});
