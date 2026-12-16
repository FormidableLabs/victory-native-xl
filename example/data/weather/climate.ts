/**
 * A synthetic temperate city: monthly climate normals.
 * Source: synthetic (seed 2201). Units: °C, mm, % relative humidity.
 * Size: 12 months.
 */
import { createRandom } from "../seeded";

const random = createRandom(2201);
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const monthlyClimate = MONTHS.map((label, index) => {
  // Coldest at the turn of the year, warmest at the start of July.
  const season = -Math.cos(((index + 0.5) / 12) * 2 * Math.PI);
  const mean = 11 + 10 * season + random.normal(0, 0.6);
  const range = 8 + 2.5 * season;
  return {
    month: index + 1,
    label,
    mean: Math.round(mean * 10) / 10,
    high: Math.round((mean + range / 2) * 10) / 10,
    low: Math.round((mean - range / 2) * 10) / 10,
    precipitation: Math.round(
      55 +
        30 * Math.cos(((index - 10) / 12) * 2 * Math.PI) +
        random.range(-12, 12),
    ),
    humidity: Math.round(72 - 12 * season + random.range(-3, 3)),
  };
});
