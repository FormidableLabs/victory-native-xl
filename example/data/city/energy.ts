/**
 * A city's electricity supply by source for each hour of one spring day.
 * Source: synthetic (seed 3101). Units: megawatts (MW). Size: 24 hours ×
 * 4 sources.
 */
import { createRandom } from "../seeded";

const random = createRandom(3101);

export const ENERGY_SOURCES = ["solar", "wind", "hydro", "gas"] as const;
export type EnergySource = (typeof ENERGY_SOURCES)[number];

export const ENERGY_LABELS: Record<EnergySource, string> = {
  solar: "Solar",
  wind: "Wind",
  hydro: "Hydro",
  gas: "Gas",
};

export type EnergyHour = { hour: number } & Record<EnergySource, number>;

export const energyMix: EnergyHour[] = Array.from({ length: 24 }, (_, hour) => {
  // Demand: low at night, a morning rise and an evening peak.
  const demand =
    620 +
    180 * Math.exp(-((hour - 8.5) ** 2) / 6) +
    260 * Math.exp(-((hour - 19) ** 2) / 5) +
    random.normal(0, 12);
  const daylight = Math.max(0, Math.sin(((hour - 6) / 13) * Math.PI));
  const solar = Math.round(
    daylight * 340 + (daylight > 0 ? random.range(0, 20) : 0),
  );
  const wind = Math.round(150 + 60 * Math.cos(hour / 4) + random.normal(0, 15));
  const hydro = Math.round(180 + random.range(-10, 10));
  const gas = Math.max(40, Math.round(demand - solar - wind - hydro));
  return { hour, solar, wind, hydro, gas };
});

export const energyTotal = (row: EnergyHour) =>
  ENERGY_SOURCES.reduce((sum, source) => sum + row[source], 0);
