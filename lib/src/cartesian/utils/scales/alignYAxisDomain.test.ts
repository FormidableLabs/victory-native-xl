import { scaleLinear } from "d3-scale";
import { describe, expect, it } from "vitest";
import { getAlignedYDomain } from "./alignYAxisDomain";

const RANGE: [number, number] = [200, 0];
const primary = {
  ticks: [0, 20, 40, 60, 80],
  scale: scaleLinear().domain([0, 90]).range(RANGE),
};

/** The secondary values at the primary ticks, and the data's pixel extent. */
const apply = (domain: [number, number], data: [number, number]) => {
  const secondary = scaleLinear().domain(domain).range(RANGE);
  const ticks = primary.ticks.map((tick) =>
    Number(secondary.invert(primary.scale(tick)).toPrecision(12)),
  );
  return { ticks, pixels: data.map((value) => secondary(value)) };
};

describe("getAlignedYDomain", () => {
  it("puts round values at the primary ticks and fits the data", () => {
    const domain = getAlignedYDomain({
      primary,
      innerRange: RANGE,
      dataMin: 61,
      dataMax: 84,
    })!;
    const { ticks, pixels } = apply(domain, [61, 84]);
    expect(ticks).toEqual([50, 60, 70, 80, 90]);
    pixels.forEach((px) => {
      expect(px).toBeGreaterThanOrEqual(0);
      expect(px).toBeLessThanOrEqual(200);
    });
  });

  it("keeps the data inside the padded range", () => {
    const innerRange: [number, number] = [190, 10];
    const domain = getAlignedYDomain({
      primary,
      innerRange,
      dataMin: 0.13,
      dataMax: 0.97,
    })!;
    const { ticks, pixels } = apply(domain, [0.13, 0.97]);
    const step = ticks[1]! - ticks[0]!;
    ticks.forEach((tick, i) => expect(tick).toBeCloseTo(ticks[0]! + i * step));
    expect([0.1, 0.2, 0.5]).toContain(Number(step.toPrecision(12)));
    expect(Math.max(...pixels)).toBeLessThanOrEqual(190 + 1e-9);
    expect(Math.min(...pixels)).toBeGreaterThanOrEqual(10 - 1e-9);
  });

  it("keeps ticks non-negative for non-negative data", () => {
    const domain = getAlignedYDomain({
      primary,
      innerRange: RANGE,
      dataMin: 0,
      dataMax: 3,
    })!;
    expect(apply(domain, [0, 3]).ticks[0]).toBeGreaterThanOrEqual(0);
  });

  it("keeps ticks non-positive for non-positive data", () => {
    const domain = getAlignedYDomain({
      primary,
      innerRange: RANGE,
      dataMin: -40,
      dataMax: -2,
    })!;
    const { ticks } = apply(domain, [-40, -2]);
    expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(0);
  });

  it("returns null for unevenly spaced primary ticks or empty data", () => {
    const uneven = { ...primary, ticks: [0, 10, 40] };
    expect(
      getAlignedYDomain({
        primary: uneven,
        innerRange: RANGE,
        dataMin: 1,
        dataMax: 5,
      }),
    ).toBeNull();
    expect(
      getAlignedYDomain({ primary, innerRange: RANGE, dataMin: 5, dataMax: 5 }),
    ).toBeNull();
  });

  it.each([
    [-1e308, 1e308],
    [0, 5e-324],
    [1e307, 1.7e308],
  ])("returns null when no nice step fits [%s, %s]", (dataMin, dataMax) => {
    expect(
      getAlignedYDomain({ primary, innerRange: RANGE, dataMin, dataMax }),
    ).toBeNull();
  });
});
