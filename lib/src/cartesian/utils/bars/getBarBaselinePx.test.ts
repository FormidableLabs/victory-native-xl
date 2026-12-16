import { scaleLinear, scaleLog } from "d3-scale";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { getBarBaselinePx } from "./getBarBaselinePx";

const PLOT_Y = [10, 190] as const;
const PLOT_X = [20, 280] as const;

describe("getBarBaselinePx", () => {
  it("is scale(0) by default, as before", () => {
    const y = scaleLinear().domain([-20, 25]).range([190, 10]);
    expect(getBarBaselinePx(y, PLOT_Y, "end")).toBe(y(0));
  });

  it("is scale(baseline) wherever the scale places it", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        fc.boolean(),
        (baseline, inverted) => {
          const y = scaleLinear()
            .domain(inverted ? [25, -20] : [-20, 25])
            .range([190, 10]);
          expect(getBarBaselinePx(y, PLOT_Y, "end", baseline)).toBe(
            y(baseline),
          );
        },
      ),
    );
  });

  describe("falls back to the domain-minimum plot edge", () => {
    it("bottom on a vertical log axis", () => {
      const y = scaleLog().domain([1, 1e4]).range([190, 10]);
      expect(getBarBaselinePx(y, PLOT_Y, "end")).toBe(190);
      expect(getBarBaselinePx(y, PLOT_Y, "end", -5)).toBe(190);
    });

    it("top when the y domain is inverted", () => {
      const y = scaleLog().domain([1, 1e4]).range([10, 190]);
      expect(getBarBaselinePx(y, PLOT_Y, "end")).toBe(10);
    });

    it("left on a horizontal log axis, right when inverted", () => {
      const x = scaleLog().domain([3, 2000]).range([20, 280]);
      expect(getBarBaselinePx(x, PLOT_X, "start")).toBe(20);
      const inverted = scaleLog().domain([3, 2000]).range([280, 20]);
      expect(getBarBaselinePx(inverted, PLOT_X, "start")).toBe(280);
    });

    it("the given edge when the scale cannot place the domain", () => {
      const broken = Object.assign(() => Number.NaN, {
        domain: () => [1, 10],
      });
      expect(getBarBaselinePx(broken, PLOT_Y, "end")).toBe(190);
      expect(getBarBaselinePx(broken, PLOT_X, "start")).toBe(20);
    });

    it("never returns NaN", () => {
      fc.assert(
        fc.property(
          fc.double({ min: -1e6, max: 0, noNaN: true }),
          fc.boolean(),
          (baseline, inverted) => {
            const y = scaleLog()
              .domain([1, 1e4])
              .range(inverted ? [10, 190] : [190, 10]);
            const px = getBarBaselinePx(y, PLOT_Y, "end", baseline);
            expect(px).toBe(inverted ? 10 : 190);
          },
        ),
      );
    });
  });
});
