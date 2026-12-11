import type { CartesianChartOrientation, InputFieldType } from "../../../types";

/**
 * `Date` x values never reach a shared value or a worklet: Worklets cannot
 * copy a `Date`, and `tData`, press state and `points` all cross to the UI
 * thread. A `Date` becomes its epoch ms in `tData.ix` (an Invalid Date
 * becomes `NaN`), and only the label edges rebuild a `Date`.
 */
export const toBoundaryX = (value: InputFieldType | Date): InputFieldType =>
  value instanceof Date ? value.getTime() : value;

/**
 * A `number | Date` input (`domain.x`, `viewport.x`,
 * `transformConfig.panBounds.x`) as epoch ms, on the JS thread before any
 * shared value.
 */
export const toMs = (value: number | Date | undefined) =>
  value instanceof Date ? value.getTime() : value;

/** A column with any `Date` in it labels every value as a `Date`. */
export const isDateColumn = (values: readonly unknown[]) =>
  values.some((value) => value instanceof Date);

/**
 * The value a label edge (`formatXLabel`, `labelRenderer`) receives: the
 * column's own type, so a `Date` again for a `Date` column.
 */
export const toLabelValue = <T>(value: T, dateColumn: boolean): T | Date =>
  dateColumn && typeof value === "number" ? new Date(value) : value;

/**
 * The development warning for a `Date` x column without a time scale, which
 * keeps index spacing. `null` when there is nothing to warn about.
 */
export const getDateColumnWarning = ({
  isDateColumn: dateColumn,
  orientation,
  timeScale,
}: {
  isDateColumn: boolean;
  orientation: CartesianChartOrientation;
  /** `xAxis.scale` is `"time"` or `"utc"`. */
  timeScale: boolean;
}) =>
  dateColumn && orientation === "vertical" && !timeScale
    ? 'CartesianChart: the x column holds Date values, which are spaced by index. Set `xAxis.scale: "utc"` (or "time") to space them by time. Press state and `points` hold them as epoch ms.'
    : null;
