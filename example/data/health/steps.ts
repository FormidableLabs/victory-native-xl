/**
 * Daily step counts for four weeks, ending on a Sunday.
 * Source: synthetic (seed 2101). Units: steps per day. Size: 28 days.
 */
import { itemAt } from "../../utils/arrays";
import { createRandom } from "../seeded";

export const STEP_GOAL = 10_000;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const random = createRandom(2101);

export const dailySteps = Array.from({ length: 28 }, (_, index) => {
  const weekday = itemAt(WEEKDAYS, index % 7);
  const weekend = weekday === "Sat" || weekday === "Sun";
  const base = weekend ? 7_500 : 9_200;
  const steps = Math.round(
    Math.max(2_400, random.normal(base + index * 40, 2_300)),
  );
  return { day: index + 1, weekday, steps };
});

/** The last seven days, Monday to Sunday. */
export const weekSteps = dailySteps.slice(-7);
