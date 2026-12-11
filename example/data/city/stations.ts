/**
 * Average weekday entries at each rail station, largest first. The busiest
 * hub sees hundreds of times the traffic of the quietest halt, so a log
 * scale shows them all.
 * Source: synthetic (seed 3105). Units: entries per weekday. Size: 30
 * stations.
 */
import { createRandom } from "../seeded";

const random = createRandom(3105);

const NAMES = [
  "Central",
  "Market",
  "Union",
  "Harbour",
  "Civic",
  "Museum",
  "Park",
  "College",
  "Riverside",
  "Mill",
  "Bridge",
  "Garden",
  "Elm",
  "Oak Hill",
  "Lakeview",
  "Stadium",
  "Hospital",
  "Airport",
  "Westgate",
  "Northfield",
  "Quarry",
  "Orchard",
  "Meadow",
  "Fernway",
  "Pine",
  "Saltmarsh",
  "Hollow",
  "Ridge",
  "Old Ford",
  "Halt Lane",
];

export type StationEntries = { station: string; entries: number };

// Roughly Zipf: the n-th station sees about 1/n^1.6 of the busiest.
export const stationEntries: StationEntries[] = NAMES.map((station, index) => ({
  station,
  entries: Math.round(
    (62_000 / (index + 1) ** 1.6) * Math.exp(random.normal(0, 0.12)),
  ),
})).sort((a, b) => b.entries - a.entries);
