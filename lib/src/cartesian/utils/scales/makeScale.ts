import { scaleLinear, scaleLog } from "d3-scale";
import type { AxisScaleType, ChartScale } from "../../../types";
import type { ResolvedAxisScale } from "./resolveAxisScale";
import { domainEnds } from "../../../utils/tuples";

/** A preset name, or a resolved axis scale (which may be a factory). */
export type AxisScaleInput = AxisScaleType | ResolvedAxisScale;

const toResolved = (axisScale: AxisScaleInput): ResolvedAxisScale =>
  typeof axisScale === "string" ? { kind: axisScale } : axisScale;

/**
 * A fresh scale for an axis: d3 log for log, a prepared copy of the
 * factory's scale for a factory, d3 linear otherwise (time and utc axes
 * place epoch ms linearly). Every chart scale is built here.
 */
export const createScale = (
  axisScale: AxisScaleInput = "linear",
): ChartScale => {
  const resolved = toResolved(axisScale);
  if (resolved.kind === "factory") return resolved.create();
  return resolved.kind === "log" ? scaleLog() : scaleLinear();
};

/**
 * Whether an axis's scale can place `domain`: both ends finite and
 * distinct, mapped to finite, distinct pixels.
 */
export const isUsableDomain = (
  axisScale: AxisScaleInput,
  domain: [number, number],
) => {
  const [d0, d1] = domain;
  if (!Number.isFinite(d0) || !Number.isFinite(d1) || d0 === d1) return false;
  const scale = createScale(axisScale).domain(domain).range([0, 1]);
  const [r0, r1] = [scale(d0), scale(d1)];
  return Number.isFinite(r0) && Number.isFinite(r1) && r0 !== r1;
};

const toPadding = (value: number | undefined) =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : 0;

/**
 * The range left for the domain once `padStart` and `padEnd` pixels are
 * taken from the ends of `outputBounds`. Negative or non-finite padding counts
 * as 0. Padding that does not fit is scaled down proportionally, so the inner
 * range shrinks to a single point and never inverts.
 */
export const getPaddedRange = (
  outputBounds: [number, number],
  padStart?: number,
  padEnd?: number,
): [number, number] => {
  const [r0, r1] = outputBounds;
  const start = toPadding(padStart);
  const end = toPadding(padEnd);
  const direction = r1 < r0 ? -1 : 1;
  const width = Math.abs(r1 - r0);
  const total = start + end;

  if (total > 0 && total >= width) {
    const point = r0 + direction * width * (start / total);
    return [point, point];
  }

  return [r0 + direction * start, r1 - direction * end];
};

/** The smallest positive normal double: below it, values lose precision. */
const MIN_NORMAL = 2 ** -1022;

/**
 * The single-value domain a scale that cannot place 0 takes, as the log y
 * preset does: a decade either side of a value other than 0, with its sign,
 * in ascending order. Where that decade is not a normal finite number, the
 * domain ends at the value itself. Null when the value is not a normal
 * finite number.
 */
export const getSingleValueLogDomain = (
  value: number,
): [number, number] | null => {
  const size = Math.abs(value);
  if (!(size >= MIN_NORMAL) || !Number.isFinite(size)) return null;
  const inner = size / 10 >= MIN_NORMAL ? size / 10 : size;
  const outer = Number.isFinite(size * 10) ? size * 10 : size;
  return value > 0 ? [inner, outer] : [-outer, -inner];
};

/**
 * The first of `candidates` the axis's scale can place, or `null`.
 */
export const getUsableDomain = (
  axisScale: AxisScaleInput,
  candidates: [number, number][],
) => candidates.find((domain) => isUsableDomain(axisScale, domain)) ?? null;

const hasNice = (
  scale: ChartScale,
): scale is ChartScale & { nice: () => unknown } =>
  "nice" in scale && typeof scale.nice === "function";

/**
 * Nices the ends of `inputBounds` that `isNice` selects (both, or one flag
 * per end in input order) and returns the others exactly as given. An end
 * that would nice to an infinite value keeps its value.
 */
const niceDomain = (
  axisScale: AxisScaleInput,
  inputBounds: [number, number],
  isNice: boolean | readonly [boolean, boolean],
): [number, number] => {
  const [niceStart, niceEnd] =
    typeof isNice === "boolean" ? [isNice, isNice] : isNice;
  if (!niceStart && !niceEnd) return inputBounds;

  // A factory's scale nices only if it has `nice`.
  const scale = createScale(axisScale).domain(inputBounds);
  if (!hasNice(scale)) return inputBounds;
  scale.nice();
  const [nicedStart, nicedEnd] = domainEnds(scale);
  return [
    niceStart && Number.isFinite(nicedStart) ? nicedStart : inputBounds[0],
    niceEnd && Number.isFinite(nicedEnd) ? nicedEnd : inputBounds[1],
  ];
};

/**
 * Builds a chart scale. The domain is `inputBounds`, with the ends `isNice`
 * selects niced first. `padStart` and `padEnd` are exact pixels at the ends of
 * `outputBounds`: without a viewport, the domain ends map exactly to the
 * padded range and the domain is extended to cover the padding, so the
 * scale's range stays `outputBounds`. With a viewport, the viewport fills the
 * padded range and the domain stays the full (niced) input domain.
 *
 * A factory's scale that cannot extend over the padding (its invert is not
 * finite at an outer range end, for example a bounded `tanh`) keeps the
 * padded range instead, and `onPaddingFallback` is called.
 */
export const makeScale = ({
  inputBounds,
  outputBounds,
  padStart,
  padEnd,
  viewport,
  isNice = false,
  axisScale = "linear",
  onPaddingFallback,
}: {
  inputBounds: [number, number];
  outputBounds: [number, number];
  viewport?: [number, number];
  padStart?: number;
  padEnd?: number;
  isNice?: boolean | readonly [boolean, boolean];
  axisScale?: AxisScaleInput;
  onPaddingFallback?: () => void;
}): ChartScale => {
  const scale = createScale(axisScale).domain(
    niceDomain(axisScale, inputBounds, isNice),
  );

  const innerRange = getPaddedRange(outputBounds, padStart, padEnd);
  // Padding took the whole range: everything sits at one point.
  if (innerRange[0] === innerRange[1]) return scale.range(innerRange);

  if (viewport !== undefined) {
    // The viewport fills the padded range; the full domain is placed around
    // it, so content outside the viewport is still drawn (and clipped).
    const viewScale = createScale(axisScale).domain(viewport).range(innerRange);
    const [domainStart, domainEnd] = domainEnds(scale);
    return scale.range([viewScale(domainStart), viewScale(domainEnd)]);
  }

  scale.range(innerRange);
  const isPadded =
    innerRange[0] !== outputBounds[0] || innerRange[1] !== outputBounds[1];
  if (!isPadded) return scale;

  // Extend the domain over the padding so the scale maps outputBounds, as
  // readers of scale.domain() expect.
  const extended = [
    scale.invert(outputBounds[0]),
    scale.invert(outputBounds[1]),
  ];
  if (
    toResolved(axisScale).kind === "factory" &&
    !extended.every(Number.isFinite)
  ) {
    onPaddingFallback?.();
    return scale;
  }
  return scale.domain(extended).range(outputBounds);
};
