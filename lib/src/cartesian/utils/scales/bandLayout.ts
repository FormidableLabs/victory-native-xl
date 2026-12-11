import { getXScaleInputBounds } from "./getXScaleInputBounds";

/** How marks lay out along the `xKey` axis. */
export type CategoryLayout = "point" | "band";

/** A band axis's domain and step, both in data units. */
export type BandDomain = { domain: [number, number]; step: number };

/**
 * The category axis's domain and step in band mode. A categorical axis
 * takes one unit per category and half a unit
 * past each end. Numeric data steps by its smallest positive gap, and each
 * end the chart derives (from the data or from `tickValues`) widens by half
 * a step; an explicit `domain` end is kept exactly. A single value
 * keeps today's widening and steps by the whole domain. `undefined` when
 * there is nothing to lay out (point mode).
 */
export const getBandDomain = ({
  categorical,
  inputs,
  domain,
  tickDomain,
  widen,
}: {
  categorical: boolean;
  /** The x inputs: indexes for a categorical axis, otherwise numbers or ms. */
  inputs: number[];
  domain?: [number] | [number, number];
  tickDomain?: [number, number];
  /** Spreads a one-value domain, as in point mode. */
  widen: (value: number) => [number, number];
}): BandDomain | undefined => {
  if (categorical) {
    return inputs.length
      ? { domain: [-0.5, inputs.length - 0.5], step: 1 }
      : undefined;
  }

  const values = [...new Set(inputs.filter(Number.isFinite))].sort(
    (a, b) => a - b,
  );
  const first = values[0];
  const last = values.at(-1);
  if (first === undefined || last === undefined) return undefined;

  let step = Infinity;
  for (let i = 1; i < values.length; i++) {
    const previous = values[i - 1];
    const value = values[i];
    if (previous === undefined || value === undefined) continue;
    step = Math.min(step, value - previous);
  }
  if (step !== Infinity) {
    const start = domain?.[0] ?? (tickDomain?.[0] ?? first) - step / 2;
    const end = domain?.[1] ?? (tickDomain?.[1] ?? last) + step / 2;
    if (start !== end) return { domain: [start, end], step };
  }

  const bounds = getXScaleInputBounds({
    isNumericalData: true,
    ixNum: values,
    domain,
    tickDomain,
    widen,
  });
  return { domain: bounds, step: Math.abs(bounds[1] - bounds[0]) };
};

/** The band step in pixels, read from the final scale. */
export const getBandStepPx = (
  scale: (value: number) => number,
  { domain, step }: BandDomain,
) => Math.abs(scale(domain[0] + step) - scale(domain[0]));

export const getBandIgnoredWarning = () =>
  'CartesianChart: `categoryLayout="band"` is ignored on a log or factory x axis, which has no uniform step, so marks keep point layout.';
