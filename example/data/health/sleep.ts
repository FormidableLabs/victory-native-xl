/**
 * Sleep stages for the last seven nights.
 * Source: synthetic (seed 2103). Units: minutes per stage. Size: 7 nights.
 */
import { createRandom } from "../seeded";

const random = createRandom(2103);
const NIGHTS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const SLEEP_STAGES = ["deep", "core", "rem", "awake"] as const;
export type SleepStage = (typeof SLEEP_STAGES)[number];

export const sleepStages = NIGHTS.map((night) => {
  const total = random.range(380, 500);
  const deep = Math.round(total * random.range(0.12, 0.2));
  const rem = Math.round(total * random.range(0.18, 0.25));
  const awake = Math.round(random.range(10, 40));
  const core = Math.round(total - deep - rem - awake);
  return { night, deep, core, rem, awake };
});
