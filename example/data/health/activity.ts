/**
 * Active minutes by activity for one week.
 * Source: synthetic (seed 2104). Units: minutes. Size: 5 activities.
 */
import { createRandom } from "../seeded";

const random = createRandom(2104);

export const activityMinutes = [
  { activity: "Walking", minutes: random.int(180, 260) },
  { activity: "Running", minutes: random.int(90, 140) },
  { activity: "Cycling", minutes: random.int(60, 120) },
  { activity: "Strength", minutes: random.int(40, 90) },
  { activity: "Yoga", minutes: random.int(20, 60) },
];
