/**
 * Road congestion by weekday and two-hour block, and the air quality index
 * at three monitoring stations.
 * Source: synthetic (seed 3104). Units: congestion index 0–100 (extra
 * travel time over free flow, percent); US AQI. Size: 7 days × 12 blocks;
 * 3 stations.
 */
import { createRandom } from "../seeded";

const random = createRandom(3104);

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Start hour of each two-hour block. */
export const BLOCKS = Array.from({ length: 12 }, (_, i) => i * 2);

/** `congestion[day][block]`, 0–100. */
export const congestion: number[][] = WEEKDAYS.map((_, day) => {
  const weekend = day >= 5;
  return BLOCKS.map((start) => {
    const hour = start + 1;
    const rush = weekend
      ? 38 * Math.exp(-((hour - 14) ** 2) / 14)
      : 70 * Math.exp(-((hour - 8) ** 2) / 3) +
        78 * Math.exp(-((hour - 17.5) ** 2) / 4);
    // Friday evenings run long; Monday mornings run heavy.
    const extra = day === 4 && hour >= 15 ? 10 : day === 0 && hour < 11 ? 6 : 0;
    const value = 6 + rush + extra + random.range(-4, 4);
    return Math.max(0, Math.min(100, Math.round(value)));
  });
});

export type AqiStation = { station: string; aqi: number };

export const aqiStations: AqiStation[] = [
  { station: "Downtown", aqi: random.int(88, 118) },
  { station: "Riverside", aqi: random.int(40, 62) },
  { station: "Port", aqi: random.int(150, 172) },
];

/** US AQI categories: upper edge and name. */
export const AQI_BANDS = [
  { max: 50, label: "Good" },
  { max: 100, label: "Moderate" },
  { max: 150, label: "Unhealthy for sensitive groups" },
  { max: 200, label: "Unhealthy" },
  { max: 300, label: "Very unhealthy" },
] as const;

export const AQI_MAX = 300;
