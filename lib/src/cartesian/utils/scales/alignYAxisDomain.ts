import type { ChartScale } from "../../../types";
import { domainEnds } from "../../../utils/tuples";

const NICE_MANTISSAS = [1, 2, 5];
const EPSILON = 1e-9;

/**
 * Nice steps (1, 2 and 5 times a power of 10) from `min` up, ascending. None
 * when `min` is not a positive finite number, as when the data's span
 * overflows or its step underflows.
 */
const niceStepsFrom = (min: number): number[] => {
  if (!(min > 0) || !Number.isFinite(min)) return [];
  const exponent = Math.floor(Math.log10(min));
  const steps: number[] = [];
  for (let offset = 0; offset < 4; offset++) {
    for (const mantissa of NICE_MANTISSAS) {
      const step = Number(
        (mantissa * 10 ** (exponent + offset)).toPrecision(12),
      );
      if (Number.isFinite(step) && step >= min * (1 - EPSILON)) {
        steps.push(step);
      }
    }
  }
  return steps;
};

/** The common gap of evenly spaced, ascending `ticks`, or null. */
const getEvenStep = (ticks: readonly number[]): number | null => {
  const first = ticks[0];
  const second = ticks[1];
  if (first === undefined || second === undefined) return null;
  const step = second - first;
  if (!(step > 0) || !Number.isFinite(step)) return null;
  const even = ticks.every(
    (tick, i) => Math.abs(tick - (first + i * step)) <= step * 1e-6,
  );
  return even ? step : null;
};

/**
 * The domain for a secondary linear y scale that draws the same pixels as
 * `primary.scale`, chosen so the values at the primary's ticks are round:
 * evenly stepped by a nice step and multiples of it. `dataMin` and
 * `dataMax` are the secondary's data extent; they must fit inside
 * `innerRange` (the plot range less `domainPadding`). Non-negative data
 * keeps non-negative ticks, and non-positive data non-positive ticks.
 *
 * Returns the domain in the order of `primary.scale.domain()`, or null when
 * the primary ticks are not evenly spaced, the data extent is empty, or no
 * nice step gives a finite domain.
 */
export const getAlignedYDomain = ({
  primary,
  innerRange,
  dataMin,
  dataMax,
}: {
  primary: { ticks: readonly number[]; scale: ChartScale };
  innerRange: readonly [number, number];
  dataMin: number;
  dataMax: number;
}): [number, number] | null => {
  const ticks = [...primary.ticks].sort((a, b) => a - b);
  const tickStep = getEvenStep(ticks);
  const first = ticks[0];
  if (tickStep === null || first === undefined) return null;
  if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) return null;
  if (!(dataMax > dataMin)) return null;

  // Positions in primary-tick units: tick i is at i.
  const toUnits = (value: number) => (value - first) / tickStep;
  const innerEnds = innerRange.map((px) => toUnits(primary.scale.invert(px)));
  const u0 = Math.min(...innerEnds);
  const u1 = Math.max(...innerEnds);
  if (!(u1 > u0) || !Number.isFinite(u0) || !Number.isFinite(u1)) return null;
  const last = ticks.length - 1;

  for (const step of niceStepsFrom((dataMax - dataMin) / (u1 - u0))) {
    // The first tick's value is k * step; the data must fit the inner range.
    let kLow = Math.ceil(dataMax / step - u1 - EPSILON);
    let kHigh = Math.floor(dataMin / step - u0 + EPSILON);
    if (dataMin >= 0) kLow = Math.max(kLow, 0);
    if (dataMax <= 0) kHigh = Math.min(kHigh, -last);
    if (kLow > kHigh) continue;
    const centred = Math.round((dataMin + dataMax) / 2 / step - (u0 + u1) / 2);
    const k = Math.min(Math.max(centred, kLow), kHigh);
    const toSecondary = (value: number) => (k + toUnits(value)) * step;
    const [d0, d1] = domainEnds(primary.scale);
    const aligned: [number, number] = [toSecondary(d0), toSecondary(d1)];
    if (aligned.every(Number.isFinite)) return aligned;
  }
  return null;
};
