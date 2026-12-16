import fc from "fast-check";
import {
  scaleLinear,
  scaleLog,
  scalePow,
  scaleRadial,
  scaleSqrt,
  scaleSymlog,
  type ScaleLinear,
  type ScaleSymLog,
} from "d3-scale";
import type { ChartScale, ChartScaleFactory } from "../../src/types";

// Hand-written (non-d3) ChartScale implementations for custom scale tests.

type Transform = { t: (x: number) => number; tInv: (u: number) => number };
type NumberValue = number | { valueOf(): number };

/** The first two values, as a scale's domain or range ends. */
const endsOf = (values: number[]): [number, number] => [values[0]!, values[1]!];

/**
 * A continuous scale `range ∘ normalize ∘ t` written against ChartScale
 * only: no clamp, unknown, nice or interpolate members.
 */
export const createTransformScale = (
  { t, tInv }: Transform,
  domain: [number, number] = [0, 1],
  range: [number, number] = [0, 1],
): ChartScale => {
  let [d0, d1] = domain;
  let [r0, r1] = range;
  function domainOf(): number[];
  function domainOf(next: Iterable<NumberValue>): ChartScale;
  function domainOf(next?: Iterable<NumberValue>) {
    if (next === undefined) return [d0, d1];
    [d0, d1] = endsOf(Array.from(next, Number));
    return scale;
  }
  function rangeOf(): number[];
  function rangeOf(next: Iterable<number>): ChartScale;
  function rangeOf(next?: Iterable<number>) {
    if (next === undefined) return [r0, r1];
    [r0, r1] = endsOf(Array.from(next));
    return scale;
  }
  const scale: ChartScale = Object.assign(
    (value: NumberValue) => {
      const u0 = t(d0);
      return r0 + ((t(+value) - u0) / (t(d1) - u0)) * (r1 - r0);
    },
    {
      domain: domainOf,
      range: rangeOf,
      invert: (value: NumberValue) => {
        const u0 = t(d0);
        // A collapsed range inverts to the middle, as d3's do.
        const k = r1 === r0 ? 0.5 : (+value - r0) / (r1 - r0);
        return tInv(u0 + k * (t(d1) - u0));
      },
      ticks: (count?: number) => scaleLinear().domain([d0, d1]).ticks(count),
      copy: () => createTransformScale({ t, tInv }, [d0, d1], [r0, r1]),
    },
  );
  return scale;
};

/** asinh: defined everywhere, like symlog; not a d3 scale. */
export const asinhScale = () =>
  createTransformScale({ t: Math.asinh, tInv: Math.sinh });

/**
 * tanh: monotone but with a bounded image, so `invert` is not finite beyond
 * the image (the padding extension fallback case).
 */
export const tanhScale = () =>
  createTransformScale({ t: Math.tanh, tInv: Math.atanh });

/**
 * Passes the end-point and round-trip checks on [1, 2] (the wiggle is 0 at
 * 1, 1.5 and 2) but is not monotone between them.
 */
export const wigglyScale = () =>
  createTransformScale({
    t: (x) => x + 0.5 * Math.sin(6 * Math.PI * (x - 1)),
    tInv: (u) => u,
  });

/** d3's symlog, with the `interpolate` member that it has at run time. */
export const symlogScale = () =>
  // d3's types leave `interpolate` out of symlog.
  scaleSymlog() as ScaleSymLog<number, number> &
    Pick<ScaleLinear<number, number>, "interpolate">;

/**
 * Wraps a scale in a Proxy that records every member read, on it and on
 * every copy, so a test can check which members the library uses.
 */
export const recordAccess = <S extends ChartScale>(
  scale: S,
  accessed: Set<string>,
): S =>
  new Proxy(scale, {
    apply: (target, thisArg, args) => {
      accessed.add("(call)");
      return Reflect.apply(target, thisArg, args);
    },
    get: (target, key, receiver) => {
      accessed.add(String(key));
      const value = Reflect.get(target, key, receiver);
      if (key === "copy") {
        return () => recordAccess(target.copy(), accessed);
      }
      if (typeof value !== "function") return value;
      // Setters return the scale itself: keep returning the proxy.
      return (...args: unknown[]) => {
        const result = value.apply(target, args);
        return result === target ? receiver : result;
      };
    },
  });

export type ScaleFamily = {
  name: string;
  factory: ChartScaleFactory;
  domain: [number, number];
  /** The image is bounded: padding may not extend the domain (tanh). */
  bounded: boolean;
  /**
   * The inverse is Lipschitz over the domain, so `invert(scale(v)) ≈ v`
   * holds to a relative 1e-9. Other families invert what they scale in
   * pixels only: d3's pow with exponent > 1 is flat near 0 and inverts
   * imprecisely there.
   */
  lipschitzInverse: boolean;
  /** The member names the scale was read through (Proxy-wrapped only). */
  accessed?: Set<string>;
};

const distinct = (min: number, max: number, gap: number) =>
  fc
    .tuple(
      fc.double({ min, max, noNaN: true }),
      fc.double({ min, max, noNaN: true }),
    )
    .filter(([a, b]) => Math.abs(a - b) > gap);
const linearDomain = distinct(-1000, 1000, 1e-3);
const logDomain = distinct(1e-3, 1e6, 0).filter(
  ([a, b]) => Math.abs(Math.log10(a / b)) > 1e-3,
);

const family = (
  name: string,
  factory: fc.Arbitrary<ChartScaleFactory>,
  domain: fc.Arbitrary<[number, number]>,
  { bounded = false, lipschitzInverse = true } = {},
): fc.Arbitrary<ScaleFamily> =>
  fc.tuple(factory, domain).map(([create, d]) => ({
    name,
    factory: create,
    domain: d,
    bounded,
    lipschitzInverse,
  }));

/**
 * The custom scale family generator: linear, log (base 2, e, 10, positive
 * domains), pow (exponent 0.2 to 3), sqrt, symlog (constant 0.1 to 100),
 * radial, a Proxy-wrapped hand-written asinh, and a bounded tanh.
 */
export const scaleFamily: fc.Arbitrary<ScaleFamily> = fc.oneof(
  family(
    "linear",
    fc.constant(() => scaleLinear()),
    linearDomain,
  ),
  family(
    "log",
    fc.constantFrom(2, Math.E, 10).map((base) => () => scaleLog().base(base)),
    logDomain,
  ),
  fc
    .tuple(fc.double({ min: 0.2, max: 3, noNaN: true }), linearDomain)
    .map(([exponent, domain]) => ({
      name: "pow",
      factory: () => scalePow().exponent(exponent),
      domain,
      bounded: false,
      lipschitzInverse: exponent <= 1,
    })),
  family(
    "sqrt",
    fc.constant(() => scaleSqrt()),
    linearDomain,
  ),
  family(
    "symlog",
    fc
      .double({ min: 0.1, max: 100, noNaN: true })
      .map((constant) => () => scaleSymlog().constant(constant)),
    linearDomain,
  ),
  family(
    "radial",
    fc.constant(() => scaleRadial()),
    linearDomain,
  ),
  linearDomain.map((domain) => {
    const accessed = new Set<string>();
    return {
      name: "asinh (Proxy)",
      factory: () => recordAccess(asinhScale(), accessed),
      domain,
      bounded: false,
      lipschitzInverse: false,
      accessed,
    };
  }),
  family("tanh", fc.constant(tanhScale), distinct(-3, 3, 0.1), {
    bounded: true,
    lipschitzInverse: false,
  }),
);
