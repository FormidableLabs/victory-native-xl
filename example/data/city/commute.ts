/**
 * How residents commute (share of trips by mode), first and last service
 * by line, and door-to-door travel times by car and by transit.
 * Source: synthetic (seed 3103). Units: percent of trips; hours after
 * midnight (25 is 1 am the next day); minutes. Size: 6 modes; 6 lines;
 * 8 routes.
 */
import { createRandom } from "../seeded";

const random = createRandom(3103);

export type CommuteShare = { mode: string; share: number };

const rawShares = [
  { mode: "Car", weight: random.range(36, 42) },
  { mode: "Bus", weight: random.range(16, 20) },
  { mode: "Rail", weight: random.range(14, 18) },
  { mode: "Walk", weight: random.range(10, 13) },
  { mode: "Bike", weight: random.range(6, 9) },
  { mode: "Other", weight: random.range(3, 5) },
];
const weightTotal = rawShares.reduce((sum, s) => sum + s.weight, 0);

/** Shares in percent, rounded to one decimal; sorted largest first. */
export const commuteShares: CommuteShare[] = rawShares
  .map(({ mode, weight }) => ({
    mode,
    share: Math.round((weight / weightTotal) * 1000) / 10,
  }))
  .sort((a, b) => b.share - a.share);

export type ServiceHours = {
  line: string;
  /** First departure, in hours after midnight. */
  first: number;
  /** Last arrival, in hours after midnight; above 24 is after midnight. */
  last: number;
};

const quarterHour = (hours: number) => Math.round(hours * 4) / 4;

export const serviceHours: ServiceHours[] = [
  "Red",
  "Blue",
  "Green",
  "Orange",
  "Purple",
  "Yellow",
].map((line, index) => ({
  line,
  first: quarterHour(4.75 + index * 0.25 + random.range(0, 0.5)),
  last: quarterHour(25.5 - index * 0.5 - random.range(0, 0.75)),
}));

export type TravelTime = {
  route: string;
  /** Door-to-door minutes at 8 am. */
  car: number;
  transit: number;
};

export const travelTimes: TravelTime[] = [
  { route: "Airport", km: 24 },
  { route: "University", km: 9 },
  { route: "Harbour", km: 6 },
  { route: "Stadium", km: 12 },
  { route: "Hospital", km: 7 },
  { route: "Tech park", km: 18 },
  { route: "Old town", km: 3 },
  { route: "Beach", km: 15 },
]
  .map(({ route, km }) => ({
    route,
    car: Math.round(8 + km * random.range(1.6, 2.4)),
    transit: Math.round(12 + km * random.range(1.4, 2.8)),
  }))
  .sort((a, b) => a.transit - b.transit);
