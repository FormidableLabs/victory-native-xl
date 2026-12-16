/**
 * Forty runs: distance, average pace and average heart rate.
 * Source: synthetic (seed 2105). Units: km, minutes per km, bpm. Size: 40.
 * Longer runs are a little slower; faster runs have a higher heart rate.
 */
import { createRandom } from "../seeded";

const random = createRandom(2105);

export const runs = Array.from({ length: 40 }, (_, index) => {
  const distance = Math.round(random.range(3, 21) * 10) / 10;
  const pace =
    Math.round((4.6 + distance * 0.035 + random.normal(0, 0.25)) * 100) / 100;
  const heartRate = Math.round(178 - pace * 6 + random.normal(0, 4));
  return { run: index + 1, distance, pace, heartRate };
});
