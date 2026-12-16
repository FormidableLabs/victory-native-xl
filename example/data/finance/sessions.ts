/**
 * One year of daily trading sessions for a synthetic stock, "VNXL".
 * Source: synthetic (seed 4105). Units: price in USD, volume in shares.
 * Size: about 250 sessions, 1 Dec 2025 to 27 Nov 2026, weekdays only, with
 * ten exchange-style holidays left out. `index` is the session number, so
 * an x axis on `index` has no weekend or holiday gaps.
 */
import { itemAt } from "../../utils/arrays";
import { createRandom } from "../seeded";

export type Session = {
  /** Session number, 0 = the first session. */
  index: number;
  /** "2026-03-04". */
  date: string;
  /** Midnight UTC of the session date, epoch ms. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

const HOLIDAYS = new Set([
  "2025-12-25",
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
]);

const FIRST = Date.UTC(2025, 11, 1);
const LAST = Date.UTC(2026, 10, 27);
const DAY_MS = 86_400_000;

const random = createRandom(4105);
const cents = (value: number) => Math.round(value * 100) / 100;

function buildSessions() {
  const sessions: Session[] = [];
  let close = 148.2;
  // Slow regimes: a drift and a volatility that change every few weeks.
  let drift = 0.0008;
  let volatility = 0.014;
  for (let time = FIRST; time <= LAST; time += DAY_MS) {
    const weekday = new Date(time).getUTCDay();
    const date = new Date(time).toISOString().slice(0, 10);
    if (weekday === 0 || weekday === 6 || HOLIDAYS.has(date)) continue;
    if (random() < 0.05) {
      drift = random.normal(0.0006, 0.0025);
      volatility = random.range(0.009, 0.024);
    }
    const open = close * (1 + random.normal(0, volatility * 0.35));
    const next = open * (1 + random.normal(drift, volatility));
    const high =
      Math.max(open, next) * (1 + Math.abs(random.normal(0, volatility * 0.5)));
    const low =
      Math.min(open, next) * (1 - Math.abs(random.normal(0, volatility * 0.5)));
    const move = Math.abs(next / close - 1) / volatility;
    const volume = Math.round(
      (18e6 + 9e6 * move + random.normal(0, 2.5e6)) / 1_000,
    );
    sessions.push({
      index: sessions.length,
      date,
      time,
      open: cents(open),
      high: cents(high),
      low: cents(low),
      close: cents(next),
      volume: Math.max(4_000, volume) * 1_000,
    });
    close = next;
  }
  return sessions;
}

export const sessions = buildSessions();

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** "Mar 4" for a session date. */
export function formatSessionDay(session: Session) {
  const date = new Date(session.time);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** The session index of the first session of each month after the first. */
export const monthStarts = sessions
  .filter((session, index) => {
    const previous = sessions[index - 1];
    return (
      previous !== undefined &&
      session.date.slice(5, 7) !== previous.date.slice(5, 7)
    );
  })
  .map((session) => session.index);

/** Short month names, to label a month-start tick. */
export function formatSessionMonth(session: Session) {
  const date = new Date(session.time);
  const month = itemAt(MONTHS, date.getUTCMonth());
  return date.getUTCMonth() === 0
    ? `${month} ’${String(date.getUTCFullYear()).slice(2)}`
    : month;
}
