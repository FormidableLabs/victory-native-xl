/**
 * Seven-day trends for the "Today" tiles.
 * Source: synthetic (seed 2106). Units: kcal, bpm, hours, ms (per row).
 * Size: 4 metrics, 7 days each.
 */
import { createRandom } from "../seeded";

const random = createRandom(2106);

const walk = (start: number, step: number, digits = 0) => {
  let value = start;
  const scale = 10 ** digits;
  return Array.from({ length: 7 }, (_, day) => {
    value += random.normal(0, step);
    return { day, value: Math.round(value * scale) / scale };
  });
};

export const vitals = [
  { id: "energy", label: "Active energy", unit: "kcal", trend: walk(520, 60) },
  {
    id: "resting",
    label: "Resting heart rate",
    unit: "bpm",
    trend: walk(58, 1.5),
  },
  { id: "sleep", label: "Time asleep", unit: "h", trend: walk(7.2, 0.4, 1) },
  {
    id: "hrv",
    label: "Heart rate variability",
    unit: "ms",
    trend: walk(48, 4),
  },
] as const;
