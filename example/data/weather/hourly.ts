/**
 * A 24-hour forecast: temperature and chance of rain each hour.
 * Source: synthetic (seed 2203). Units: °C, percent. Size: 24 hours.
 * A front passes in the afternoon.
 */
import { createRandom } from "../seeded";

const random = createRandom(2203);

export const hourlyForecast = Array.from({ length: 24 }, (_, hour) => {
  const daily = -Math.cos(((hour - 3) / 24) * 2 * Math.PI);
  const front = Math.exp(-(((hour - 15) / 2.5) ** 2));
  return {
    hour,
    temperature: Math.round(
      14 + 5 * daily - 4 * front + random.range(-0.4, 0.4),
    ),
    rainChance: Math.round(Math.min(100, 10 + 80 * front + random.range(0, 8))),
  };
});
