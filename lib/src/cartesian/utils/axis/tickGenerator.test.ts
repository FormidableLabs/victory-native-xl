import {
  type ScaleContinuousNumeric,
  scaleLinear,
  scaleLog,
  scalePow,
  scaleSqrt,
  scaleSymlog,
} from "d3-scale";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { getCoveredTicks } from "./axisTransform";
import { getYScaleTicks } from "./getYAxisTicks";
import { makeScale } from "../scales/makeScale";
import { scaleTicks } from "./tickGenerator";

// Generated ticks are thinned by the scale's own tickFormat; ticks it
// formats as "" are dropped.
describe("log tick thinning", () => {
  it.each([
    { domain: [1, 1024], before: 28, after: [1, 10, 100, 1000] },
    { domain: [1, 100], before: 19, after: [1, 2, 10, 20, 100] },
    { domain: [3, 40], before: 11, after: [3, 4, 10, 20, 30, 40] },
    {
      domain: [1, 1e6],
      before: 7,
      after: [1, 10, 100, 1000, 10000, 100000, 1000000],
    },
  ])("keeps $after of $domain", ({ domain, before, after }) => {
    const scale = scaleLog();
    expect(scale.copy().domain(domain).ticks(5)).toHaveLength(before);
    expect(scaleTicks(scale, domain, 5)).toEqual(after);
  });

  it("thins a reversed log y axis, in its order", () => {
    const y = makeScale({
      inputBounds: [1024, 1],
      outputBounds: [0, 200],
      axisScale: "log",
    });
    expect(getYScaleTicks(y, 5)).toEqual([1000, 100, 10, 1]);
  });

  it("thins each covered window", () => {
    const scale = scaleLog([1, 100], [0, 300]);
    const covered = getCoveredTicks(scale, 5);
    expect(covered).toContain(20);
    expect(covered).not.toContain(3);
  });

  it("keeps subsets of the unthinned ticks, at least 2 of them", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1e-3, max: 1e3, noNaN: true }),
        fc.double({ min: 1.01, max: 1e8, noNaN: true }),
        fc.integer({ min: 1, max: 12 }),
        (start, ratio, count) => {
          const domain = [start, start * ratio];
          const all = scaleLog().domain(domain).ticks(count);
          const kept = scaleTicks(scaleLog(), domain, count);
          for (const tick of kept) expect(all).toContain(tick);
          if (all.length >= 2) expect(kept.length).toBeGreaterThanOrEqual(2);
          else expect(kept).toEqual(all);
        },
      ),
    );
  });

  it("leaves the linear family unchanged", () => {
    const families: (() => ScaleContinuousNumeric<number, number>)[] = [
      () => scaleLinear(),
      () => scalePow().exponent(2),
      () => scaleSqrt(),
      () => scaleSymlog(),
    ];
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: families.length - 1 }),
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: 1e-6, max: 1e6, noNaN: true }),
        fc.integer({ min: 0, max: 12 }),
        (family, start, span, count) => {
          const create = families[family]!;
          const domain = [start, start + span];
          expect(scaleTicks(create(), domain, count)).toEqual(
            create().domain(domain).ticks(count),
          );
        },
      ),
    );
  });

  it("keeps every tick of a scale without tickFormat", () => {
    const base = scaleLog();
    const bare = {
      copy: () => {
        const scale = base.copy();
        return {
          domain: (domain: number[]) => {
            scale.domain(domain);
            return { ticks: (count?: number) => scale.ticks(count) };
          },
        };
      },
    };
    expect(scaleTicks(bare, [1, 1024], 5)).toHaveLength(28);
  });
});
