/**
 * A portfolio's daily value and a benchmark index over the same sessions as
 * `sessions.ts`.
 * Source: synthetic (seed 4106). Units: value in USD, benchmark in index
 * points. Size: one value per session.
 */
import { createRandom } from "../seeded";
import { sessions } from "./sessions";

const random = createRandom(4106);

function buildSeries() {
  let value = 48_250;
  let benchmark = 5_120;
  return sessions.map((session, index) => {
    const previous = sessions[index - 1];
    if (previous) {
      const market = random.normal(0.0004, 0.009);
      const stock = session.close / previous.close - 1;
      benchmark *= 1 + market;
      value *= 1 + 0.55 * market + 0.3 * stock + random.normal(0.0001, 0.003);
    }
    return {
      index: session.index,
      time: session.time,
      date: session.date,
      value: Math.round(value * 100) / 100,
      benchmark: Math.round(benchmark * 100) / 100,
    };
  });
}

export const portfolio = buildSeries();
