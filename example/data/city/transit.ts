/**
 * Transit trips by mode for each month of the first half of the year, and
 * one line-by-line ridership report against targets.
 * Source: synthetic (seed 3102). Units: thousand trips per weekday (modes),
 * thousand trips per weekday (lines). Size: 6 months × 3 modes; 6 lines.
 */
import { createRandom } from "../seeded";

const random = createRandom(3102);

export const TRANSIT_MODES = ["bus", "rail", "bike"] as const;
export type TransitMode = (typeof TRANSIT_MODES)[number];

export const TRANSIT_LABELS: Record<TransitMode, string> = {
  bus: "Bus",
  rail: "Rail",
  bike: "Bike share",
};

export type TransitMonth = { month: string } & Record<TransitMode, number>;

export const transitByMonth: TransitMonth[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
].map((month, index) => ({
  month,
  bus: Math.round(212 + index * 3 + random.normal(0, 6)),
  rail: Math.round(168 + index * 5 + random.normal(0, 5)),
  // Bike share grows with the weather.
  bike: Math.round(18 + index * index * 2.4 + random.range(0, 6)),
}));

export type LineReport = {
  line: string;
  /** Weekday trips this quarter. */
  actual: number;
  /** The quarter's target. */
  target: number;
  /** Upper edges of the "poor" and "fair" bands; "good" runs to `max`. */
  poor: number;
  fair: number;
  max: number;
};

export const lineReports: LineReport[] = [
  { line: "Red", target: 92 },
  { line: "Blue", target: 78 },
  { line: "Green", target: 64 },
  { line: "Orange", target: 51 },
  { line: "Purple", target: 40 },
  { line: "Yellow", target: 28 },
].map(({ line, target }) => ({
  line,
  target,
  actual: Math.round(target * random.range(0.78, 1.12)),
  poor: Math.round(target * 0.7),
  fair: Math.round(target * 0.9),
  max: Math.round(target * 1.25),
}));
