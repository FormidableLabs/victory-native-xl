import type { Color, SkPoint } from "react-native-skia";
import type { PieSliceData } from "../PieSlice";

const FULL_CIRCLE_DEGREES = 360;

/** A laid-out slice always knows its datum's index. */
type ChartPieSlice = PieSliceData & { index: number };

const isPositive = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0;
};

// Typed data gives numbers, number or string labels, and colours. The
// readers keep those as they are and turn anything else (from untyped
// data) into a value of the slice's type.

/** A slice value: the number the layout divides by. */
const toSliceValue = (value: unknown): number => Number(value);

/** A slice label: a string as it is, anything else as its text. */
const toSliceLabel = (value: unknown): string =>
  typeof value === "string" ? value : String(value);

const isColor = (value: unknown): value is Color =>
  typeof value === "string" ||
  typeof value === "number" ||
  value instanceof Float32Array ||
  Array.isArray(value);

/** A slice colour; a value that is no colour draws black, Skia's default. */
const toSliceColor = (value: unknown): Color =>
  isColor(value) ? value : "black";

type PieSliceLayoutArgs = {
  data: readonly Record<string, unknown>[];
  valueKey: string;
  labelKey: string;
  colorKey: string;
  startAngle: number;
  circleSweepDegrees: number;
  /** Inner radius in pixels. */
  innerRadius: number;
  radius: number;
  center: SkPoint;
  padAngle?: number;
};

/**
 * Splits `circleSweepDegrees`, starting at `startAngle`, into one slice per
 * datum in proportion to its value.
 *
 * With `padAngle` (degrees) and at least two positive values, each positive
 * slice's slot also holds a pad of `pa = min(padAngle, |sweep| / n)`, half at
 * each end, and the drawn angles stay proportional to the values (d3 pie).
 * Other slices get a zero-width slot.
 */
const layoutPieSlices = ({
  data,
  valueKey,
  labelKey,
  colorKey,
  startAngle,
  circleSweepDegrees,
  innerRadius,
  radius,
  center,
  padAngle = 0,
}: PieSliceLayoutArgs): ChartPieSlice[] => {
  const positive = data.filter((datum) => isPositive(datum[valueKey]));
  const n = positive.length;
  const pa = Math.min(padAngle, Math.abs(circleSweepDegrees) / n);
  // A pad that is not finite and positive is no pad (`pa > 0` is false for
  // NaN); then the output stays exactly as it was.
  if (n >= 2 && Number.isFinite(padAngle) && pa > 0) {
    const positiveTotal = positive.reduce(
      (sum, datum) => sum + Number(datum[valueKey]),
      0,
    );
    // At pa = |sweep| / n the difference can round below zero; a negative k
    // would draw slices backwards.
    const k = Math.max(
      0,
      (Math.abs(circleSweepDegrees) - n * pa) / positiveTotal,
    );
    const direction = Math.sign(circleSweepDegrees);
    let angle = startAngle;

    return data.map((datum, index) => {
      const value = toSliceValue(datum[valueKey]);
      const slicePadAngle = isPositive(value) ? pa : 0;
      const sweepAngle = isPositive(value) ? direction * (value * k + pa) : 0;
      const sliceStartAngle = angle;
      angle += sweepAngle;

      return {
        index,
        value,
        label: toSliceLabel(datum[labelKey]),
        color: toSliceColor(datum[colorKey]),
        innerRadius,
        startAngle: sliceStartAngle,
        endAngle: angle,
        sweepAngle,
        sliceIsEntireCircle: Math.abs(sweepAngle) >= FULL_CIRCLE_DEGREES,
        radius,
        center,
        padAngle: slicePadAngle,
      };
    });
  }

  const total = data.reduce((sum, datum) => sum + Number(datum[valueKey]), 0);
  // With nothing to divide (all zeros, or a value that is not a number), every
  // slice gets an empty sweep instead of NaN angles.
  const canDivide = Number.isFinite(total) && total !== 0;
  let angle = startAngle;

  return data.map((datum, index) => {
    const value = toSliceValue(datum[valueKey]);
    const sweepAngle = canDivide ? (value / total) * circleSweepDegrees : 0;
    const sliceStartAngle = angle;
    angle += sweepAngle;

    return {
      index,
      value,
      label: toSliceLabel(datum[labelKey]),
      color: toSliceColor(datum[colorKey]),
      innerRadius,
      startAngle: sliceStartAngle,
      endAngle: angle,
      sweepAngle,
      sliceIsEntireCircle: Math.abs(sweepAngle) >= FULL_CIRCLE_DEGREES,
      radius,
      center,
    };
  });
};

/**
 * The slices of a `Pie.Chart`. A positive `cornerRadius` (pixels) is
 * carried on every slice for `buildSlicePath`; otherwise the slices are
 * exactly the layout's.
 */
export const computePieSlices = ({
  cornerRadius = 0,
  ...args
}: PieSliceLayoutArgs & { cornerRadius?: number }): ChartPieSlice[] => {
  const slices = layoutPieSlices(args);
  return cornerRadius > 0
    ? slices.map((slice) => ({ ...slice, cornerRadius }))
    : slices;
};
