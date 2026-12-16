/**
 * Heart rate through one day, summarised per hour.
 * Source: synthetic (seed 2102). Units: beats per minute. Size: 24 hours.
 * A run at 18:00 lifts the evening hours.
 */
import { createRandom } from "../seeded";

const random = createRandom(2102);

export const hourlyHeartRate = Array.from({ length: 24 }, (_, hour) => {
  const asleep = hour < 6 || hour >= 23;
  const workout = hour === 18 ? 1 : hour === 19 ? 0.35 : 0;
  const resting = asleep ? 54 : 66 + 6 * Math.sin(((hour - 9) / 24) * Math.PI);
  const avg = Math.round(resting + workout * 82 + random.range(-3, 3));
  const spread = asleep ? 6 : 14 + workout * 30;
  return {
    hour,
    avg,
    min: Math.round(avg - spread * random.range(0.5, 0.9)),
    max: Math.round(avg + spread * random.range(0.7, 1.2)),
  };
});

export const restingHeartRate = Math.min(...hourlyHeartRate.map((h) => h.min));
