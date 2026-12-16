/**
 * Daily high and low temperature for one year.
 * Source: synthetic (seed 2202). Units: °C. Size: 365 days of 2025,
 * x as UTC milliseconds at midnight.
 */
import { createRandom } from "../seeded";

const random = createRandom(2202);
const START = Date.UTC(2025, 0, 1);
const DAY = 24 * 60 * 60 * 1000;

let anomaly = 0;
export const dailyTemperature = Array.from({ length: 365 }, (_, day) => {
  // Weather systems: a slowly wandering anomaly on top of the season.
  anomaly = anomaly * 0.8 + random.normal(0, 1.6);
  const season = -Math.cos(((day + 10) / 365) * 2 * Math.PI);
  const mean = 11 + 10 * season + anomaly;
  const range = 7 + 3 * season + random.range(-1.5, 1.5);
  return {
    date: START + day * DAY,
    high: Math.round((mean + range / 2) * 10) / 10,
    low: Math.round((mean - range / 2) * 10) / 10,
  };
});
