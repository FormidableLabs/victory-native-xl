import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scaleLinear, scaleLog } from "d3-scale";
import {
  getTouchDomainEndpoints,
  getTouchDomainValue,
  getValueAxisInverse,
  getValueAxisValue,
} from "./getTouchDomainValue";

describe("getTouchDomainValue", () => {
  it("inverts a linear scale", () => {
    expect(
      getTouchDomainValue({
        position: 25,
        range: [0, 100],
        domain: [0, 10],
        type: "linear",
      }),
    ).toBe(2.5);
  });

  it("inverts a reversed range, where canvas y grows downward", () => {
    const range = [300, 20] as const;
    const domain = [0, 100] as const;

    expect(
      getTouchDomainValue({ position: 300, range, domain, type: "linear" }),
    ).toBe(0);
    expect(
      getTouchDomainValue({ position: 20, range, domain, type: "linear" }),
    ).toBe(100);
    expect(
      getTouchDomainValue({ position: 160, range, domain, type: "linear" }),
    ).toBe(50);
  });

  it("keeps a domain that does not start at zero", () => {
    expect(
      getTouchDomainValue({
        position: 300,
        range: [300, 20],
        domain: [50, 100],
        type: "linear",
      }),
    ).toBe(50);
  });

  it("extrapolates outside the range like the scale does", () => {
    expect(
      getTouchDomainValue({
        position: 320,
        range: [300, 100],
        domain: [0, 100],
        type: "linear",
      }),
    ).toBe(-10);
  });

  it("inverts a log scale", () => {
    const range = [300, 0] as const;
    const domain = [1, 1000] as const;

    expect(
      getTouchDomainValue({ position: 200, range, domain, type: "log" }),
    ).toBeCloseTo(10);
    expect(
      getTouchDomainValue({ position: 100, range, domain, type: "log" }),
    ).toBeCloseTo(100);
  });

  it("returns NaN when the endpoints cannot be inverted", () => {
    expect(
      getTouchDomainValue({
        position: 10,
        range: [20, 20],
        domain: [0, 10],
        type: "linear",
      }),
    ).toBeNaN();
    expect(
      getTouchDomainValue({
        position: 10,
        range: [0, 20],
        domain: [0, 10],
        type: "log",
      }),
    ).toBeNaN();
  });

  const endpoint = fc.double({ min: -1000, max: 1000, noNaN: true });
  const distinctPair = fc
    .tuple(endpoint, endpoint)
    .filter(([a, b]) => Math.abs(a - b) > 1e-3);

  it("round trips values through random linear scales", () => {
    fc.assert(
      fc.property(
        distinctPair,
        distinctPair,
        fc.double({ min: 0, max: 1, noNaN: true }),
        (range, domain, t) => {
          const scale = scaleLinear().domain(domain).range(range);
          const value = domain[0] + t * (domain[1] - domain[0]);

          const inverted = getTouchDomainValue({
            position: scale(value),
            range,
            domain,
            type: "linear",
          });

          const tolerance = 1e-6 * Math.max(1, Math.abs(value));
          expect(Math.abs(inverted - value)).toBeLessThanOrEqual(tolerance);
        },
      ),
    );
  });

  it("round trips values through random log scales", () => {
    const positive = fc.double({ min: 1e-3, max: 1e6, noNaN: true });

    fc.assert(
      fc.property(
        fc
          .tuple(positive, positive)
          .filter(([a, b]) => Math.abs(Math.log(a / b)) > 1e-3),
        distinctPair,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        ([d0, d1], range, t, negative) => {
          const domain: [number, number] = negative ? [-d0, -d1] : [d0, d1];
          const scale = scaleLog().domain(domain).range(range);
          const value = domain[0] * Math.pow(domain[1] / domain[0], t);

          const inverted = getTouchDomainValue({
            position: scale(value),
            range,
            domain,
            type: "log",
          });

          expect(Math.abs(inverted - value)).toBeLessThanOrEqual(
            1e-6 * Math.abs(value),
          );
        },
      ),
    );
  });
});

describe("getTouchDomainEndpoints", () => {
  it("reads linear and log scale endpoints", () => {
    expect(
      getTouchDomainEndpoints(
        scaleLinear().domain([110, 50]).range([20, 300]),
        {
          kind: "linear",
        },
      ),
    ).toEqual({ range: [20, 300], domain: [110, 50], type: "linear" });
    expect(
      getTouchDomainEndpoints(scaleLog().domain([1000, 1]).range([0, 300]), {
        kind: "log",
      }),
    ).toEqual({ range: [0, 300], domain: [1000, 1], type: "log" });
  });
});

describe("getValueAxisInverse", () => {
  const chartBounds = { left: 20, right: 300, top: 20, bottom: 300 };
  const xScale = scaleLog().domain([1, 1000]).range([20, 300]);
  const yScale = scaleLinear().domain([110, 50]).range([20, 300]);

  it("follows the y axis's scale on a vertical chart", () => {
    expect(
      getValueAxisInverse({
        orientation: "vertical",
        chartBounds,
        xScale,
        xScaleType: { kind: "log" },
        yScale,
        yScaleType: { kind: "linear" },
      }),
    ).toEqual({
      valueAxis: { range: [20, 300], domain: [110, 50], type: "linear" },
    });
  });

  it("follows the x axis's scale on a horizontal chart", () => {
    const { valueAxis: endpoints } = getValueAxisInverse({
      orientation: "horizontal",
      chartBounds,
      xScale,
      xScaleType: { kind: "log" },
      yScale,
      yScaleType: { kind: "linear" },
    });

    expect(endpoints).toEqual({
      range: [20, 300],
      domain: [1, 1000],
      type: "log",
    });
    expect(getValueAxisValue(xScale(50), endpoints)).toBeCloseTo(50, 9);
  });
});
