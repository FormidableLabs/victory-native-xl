import { scaleTime, scaleUtc } from "d3-scale";
import type { ChartScaleFactory, XAxisScaleType } from "../../../types";

export type TimeScaleKind = "time" | "utc";

export const isTimeScaleType = (
  scale: XAxisScaleType | ChartScaleFactory | undefined,
): scale is TimeScaleKind => scale === "time" || scale === "utc";

const DAY_MS = 86_400_000;

/**
 * A one-value time domain spans a calendar day each side: fixed ms in UTC,
 * the local calendar day in time (23 or 25 h across a DST change).
 */
export const widenTimeDomain = (
  kind: TimeScaleKind,
  value: number,
): [number, number] => {
  if (kind === "utc") return [value - DAY_MS, value + DAY_MS];
  const start = new Date(value);
  start.setDate(start.getDate() - 1);
  const end = new Date(value);
  end.setDate(end.getDate() + 1);
  return [start.getTime(), end.getTime()];
};

export const isTemporalValue = (value: unknown) =>
  value instanceof Date
    ? !Number.isNaN(value.getTime())
    : typeof value === "number" && Number.isFinite(value);

/**
 * The index of the first x value a time scale cannot place (not a valid
 * `Date` or finite number), or -1 when the column is temporal.
 */
export const getNonTemporalIndex = (values: readonly unknown[]) =>
  values.findIndex((value) => !isTemporalValue(value));

// d3's multi-scale formats ("March", "Mar 08", "06 PM", "2026"), built once.
const utcTickFormat = scaleUtc().tickFormat();
const timeTickFormat = scaleTime().tickFormat();

// An invalid date keeps String(label) ("Invalid Date", "NaN"), as without a
// time scale; d3's format would give "0NaN".
const toFormattable = (label: unknown) => {
  if (!(label instanceof Date) && typeof label !== "number") return null;
  const date = new Date(label);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Default x label under a `"utc"` scale. */
export const formatUtcLabel = (label: unknown) => {
  const date = toFormattable(label);
  return date ? utcTickFormat(date) : String(label);
};

/** Default x label under a `"time"` scale. */
export const formatTimeLabel = (label: unknown) => {
  const date = toFormattable(label);
  return date ? timeTickFormat(date) : String(label);
};

export const getTimeScaleWarning = ({
  scale,
  orientation,
  nonTemporalIndex,
}: {
  scale: XAxisScaleType | ChartScaleFactory | undefined;
  orientation: "vertical" | "horizontal";
  nonTemporalIndex: number;
}) => {
  if (!isTimeScaleType(scale)) return null;
  if (orientation === "horizontal") {
    return `CartesianChart: \`xAxis.scale: "${scale}"\` applies to vertical charts only and is ignored on a horizontal chart.`;
  }
  if (nonTemporalIndex >= 0) {
    return `CartesianChart: \`xAxis.scale: "${scale}"\` needs every x value to be a valid Date or a finite number (epoch ms); the value at index ${nonTemporalIndex} is not, so the x axis is not a time axis.`;
  }
  return null;
};
