import { scaleTime, scaleUtc } from "d3-scale";
import type { TickGenerator } from "../../../types";
import type { ResolvedAxisScale } from "../scales/resolveAxisScale";

/**
 * Drops the ticks the scale's own `tickFormat(count)` formats as `""`: a d3
 * log scale over few decades leaves its in-between subdivisions unlabeled,
 * and drawing them overlaps labels. Other d3 scales never return `""`.
 * `tickFormat` is read at runtime (it is not part of `ChartScale`) and only
 * chooses ticks; labels still come from the axis formatter. Keeps every
 * tick when the scale has no `tickFormat` or fewer than 2 would remain.
 */
const thinByTickFormat = (scale: object, ticks: number[], count: number) => {
  const tickFormat = "tickFormat" in scale ? scale.tickFormat : undefined;
  if (typeof tickFormat !== "function") return ticks;
  const format: unknown = tickFormat.call(scale, count);
  if (typeof format !== "function") return ticks;
  const kept = ticks.filter((tick) => format(tick) !== "");
  return kept.length >= 2 ? kept : ticks;
};

/** The scale's own ticks, thinned by its own format: linear and log axes. */
export const scaleTicks: TickGenerator = (scale, domain, count) => {
  const scaleForDomain = scale.copy().domain(domain);
  return thinByTickFormat(scaleForDomain, scaleForDomain.ticks(count), count);
};

const toDates = (domain: number[]) => domain.map((value) => new Date(value));

/** Calendar ticks in UTC, as epoch ms. */
export const utcTicks: TickGenerator = (_scale, domain, count) =>
  scaleUtc().domain(toDates(domain)).ticks(count).map(Number);

/** Calendar ticks in the device's time zone, as epoch ms. */
export const timeTicks: TickGenerator = (_scale, domain, count) =>
  scaleTime().domain(toDates(domain)).ticks(count).map(Number);

export const getXTickGenerator = (resolved: ResolvedAxisScale) =>
  resolved.kind === "utc"
    ? utcTicks
    : resolved.kind === "time"
      ? timeTicks
      : scaleTicks;
