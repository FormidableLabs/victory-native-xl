import { describe, expect, it } from "vitest";
import {
  scaleIdentity,
  scaleLinear,
  scaleLog,
  scalePow,
  scaleRadial,
  scaleSqrt,
  scaleSymlog,
  scaleTime,
  scaleUtc,
} from "d3-scale";
import type { ChartScale, ChartScaleFactory } from "../../../types";
import {
  asinhScale,
  createTransformScale,
  recordAccess,
  symlogScale,
  tanhScale,
  wigglyScale,
} from "../../../../test/scales/scaleFamilies";
import { resolveScaleFactory } from "./resolveAxisScale";

// Factory validation and the resolved scale descriptor.

// d3's interpolateRound, without importing d3-interpolate.
const interpolateRound = (a: number, b: number) => (t: number) =>
  Math.round(a * (1 - t) + b * t);

const accepted: [string, ChartScaleFactory, boolean][] = [
  ["linear", () => scaleLinear(), true],
  ["log", () => scaleLog(), false],
  ["log base 2", () => scaleLog().base(2), false],
  ["log base e", () => scaleLog().base(Math.E), false],
  ["log with its own domain", () => scaleLog().domain([5, 500]), false],
  ["pow 0.5", () => scalePow().exponent(0.5), true],
  ["pow 3", () => scalePow().exponent(3), true],
  ["sqrt", () => scaleSqrt(), true],
  ["symlog", () => scaleSymlog().constant(10), true],
  ["radial", () => scaleRadial(), true],
  ["clamped linear", () => scaleLinear().clamp(true), true],
  ["niced linear", () => scaleLinear().domain([0.3, 9.7]).nice(), true],
  [
    "interpolateRound",
    () => scaleLinear<number, number>().interpolate(interpolateRound),
    true,
  ],
  // Rounding interpolators on nonlinear scales: the round trip is checked
  // in pixels.
  [
    "sqrt with interpolateRound",
    () => scaleSqrt<number, number>().interpolate(interpolateRound),
    true,
  ],
  [
    "log with interpolateRound",
    () => scaleLog<number, number>().interpolate(interpolateRound),
    false,
  ],
  [
    "symlog with interpolateRound",
    () => symlogScale().interpolate(interpolateRound),
    true,
  ],
  [
    "pow 2 with interpolateRound",
    () => scalePow<number, number>().exponent(2).interpolate(interpolateRound),
    true,
  ],
  ["hand-written asinh", asinhScale, true],
  ["hand-written tanh", tanhScale, true],
];

describe("resolveScaleFactory accepts", () => {
  it.each(accepted)("%s", (_name, factory, zeroPlaceable) => {
    const result = resolveScaleFactory(factory);
    expect(result).toEqual({
      valid: true,
      resolved: {
        kind: "factory",
        create: expect.any(Function),
        zeroPlaceable,
      },
    });
  });
});

const missingInvert = () => {
  const scale = scaleLinear();
  return Object.assign((value: number) => scale(value), {
    domain: scale.domain,
    range: scale.range,
    ticks: scale.ticks,
    copy: scale.copy,
  });
};

// Values the type rejects, as a JavaScript user can pass them.
const untypedRejects: [string, unknown, string, RegExp][] = [
  ["undefined", () => undefined, "shape", /returned undefined/],
  ["an object missing invert", missingInvert, "shape", /invert/],
  // A JS user passing `scale: scaleSqrt()`: calling the instance gives
  // undefined.
  ["an instance passed as the factory", scaleSqrt(), "shape", /undefined/],
  ["scaleTime", () => scaleTime(), "readback", /domain/],
  ["scaleUtc", () => scaleUtc(), "readback", /domain/],
];

const typedRejects: [string, ChartScaleFactory, string, RegExp][] = [
  ["scaleIdentity", () => scaleIdentity(), "readback", /domain/],
  [
    "a scale whose invert does not round-trip",
    () => createTransformScale({ t: (x) => x, tInv: (u) => 2 * u }),
    "invert",
    /invert/,
  ],
  [
    "a scale with equal end outputs",
    () =>
      scaleLinear()
        .range([5, 5])
        .interpolate(() => () => 5),
    "invert",
    /distinct/,
  ],
  ["a non-monotone scale", wigglyScale, "monotone", /monotone/],
];

const expectRejected = (
  result: ReturnType<typeof resolveScaleFactory>,
  check: string,
  reason: RegExp,
) => {
  expect(result.valid).toBe(false);
  if (result.valid) return;
  expect(result.check).toBe(check);
  expect(result.reason).toMatch(reason);
};

describe("resolveScaleFactory rejects", () => {
  it.each(typedRejects)("%s", (_name, factory, check, reason) => {
    expectRejected(resolveScaleFactory(factory), check, reason);
  });

  it.each(untypedRejects)("%s", (_name, factory, check, reason) => {
    // @ts-expect-error a value the type rejects, as untyped JavaScript can pass
    const result = resolveScaleFactory(factory);
    expectRejected(result, check, reason);
  });
});

describe("factory descriptor", () => {
  const create = (factory: ChartScaleFactory) => {
    const result = resolveScaleFactory(factory);
    if (!result.valid) throw new Error(result.reason);
    return result.resolved.create;
  };

  it("calls the factory once and builds every scale from copies", () => {
    let calls = 0;
    const createScale = create(() => {
      calls += 1;
      return scaleSqrt();
    });
    const a = createScale();
    const b = createScale();

    expect(calls).toBe(1);
    expect(a).not.toBe(b);
    a.domain([0, 4]).range([0, 10]);
    expect(b.domain()).toEqual([0, 1]);
  });

  it("forces clamp off and unknown to undefined on its copies", () => {
    const scale = create(() => scaleLinear().clamp(true).unknown(0))().domain([
      0, 1,
    ]);

    expect(scale.range([0, 100])(2)).toBe(200);
    expect(scale(NaN)).toBeUndefined();
  });

  it("does not mutate the factory's instance", () => {
    const shared = scaleLinear().domain([3, 7]).range([10, 20]).clamp(true);
    const createScale = create(() => shared);
    createScale().domain([1, 2]).range([0, 5]);

    expect(shared.domain()).toEqual([3, 7]);
    expect(shared.range()).toEqual([10, 20]);
    expect(shared.clamp()).toBe(true);
  });

  it("reads only ChartScale members, and clamp and unknown when present", () => {
    const accessed = new Set<string>();
    const createScale = create(() => recordAccess(asinhScale(), accessed));
    createScale().domain([0, 10]).range([0, 1])(5);

    const allowed = new Set<string>([
      "(call)",
      "domain",
      "range",
      "invert",
      "ticks",
      "copy",
      "clamp",
      "unknown",
    ]);
    expect([...accessed].filter((key) => !allowed.has(key))).toEqual([]);
  });

  it("holds the shape it validated: the copies are ChartScales", () => {
    const scale: ChartScale = create(() => scaleSymlog())();
    expect(scale.domain([-10, 10]).range([0, 100])(0)).toBeCloseTo(50, 9);
  });
});
