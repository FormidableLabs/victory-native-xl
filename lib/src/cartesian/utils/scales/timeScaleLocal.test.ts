import { scaleLinear } from "d3-scale";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatTimeLabel, formatUtcLabel, widenTimeDomain } from "./timeScale";
import { scaleTicks, timeTicks, utcTicks } from "../axis/tickGenerator";

// The config pins UTC. This file runs in its own worker and switches to a
// zone with a DST change (2026-03-08 02:00 EST -> 03:00 EDT) so `"time"`
// is checked against local calendar days. Node drops its zone cache when
// process.env.TZ is assigned.
const ZONE = "America/New_York";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const previousTz = process.env.TZ;
// The time generators ignore the scale; the linear one copies it.
const scaleTicksSource = scaleLinear();

beforeAll(() => {
  process.env.TZ = ZONE;
});

afterAll(() => {
  process.env.TZ = previousTz;
});

const local = (day: number, hour = 0) => new Date(2026, 2, day, hour).getTime();

describe("time scale in a zone with DST", () => {
  it("runs in America/New_York", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(ZONE);
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(300);
    expect(new Date(2026, 6, 15).getTimezoneOffset()).toBe(240);
  });

  it("widens a one-value time domain by the local calendar day across the change", () => {
    const value = local(8, 12);
    const [start, end] = widenTimeDomain("time", value);
    expect(start).toBe(local(7, 12));
    expect(end).toBe(local(9, 12));
    // Mar 7 noon EST -> Mar 8 noon EDT is a 23-hour day.
    expect(value - start).toBe(23 * HOUR);
    expect(end - value).toBe(DAY);
  });

  it("widens a one-value utc domain by fixed milliseconds in any zone", () => {
    const value = local(8, 12);
    expect(widenTimeDomain("utc", value)).toEqual([value - DAY, value + DAY]);
  });

  it("puts time day ticks on local midnight, with the 23-hour day between them", () => {
    const ticks = timeTicks(scaleTicksSource, [local(6), local(11)], 5);
    expect(ticks).toEqual([
      local(6),
      local(7),
      local(8),
      local(9),
      local(10),
      local(11),
    ]);
    for (const tick of ticks) expect(new Date(tick).getHours()).toBe(0);
    expect(local(9) - local(8)).toBe(23 * HOUR);
  });

  it("keeps utc day ticks on UTC midnight", () => {
    const ticks = utcTicks(scaleTicksSource, [local(6), local(11)], 5);
    expect(ticks.length).toBeGreaterThan(0);
    for (const tick of ticks) expect(new Date(tick).getUTCHours()).toBe(0);
    // Linear ticks are evenly spaced numbers, not calendar days.
    const linear = scaleTicks(scaleTicksSource, [local(6), local(11)], 5);
    expect(linear.some((tick) => new Date(tick).getUTCHours() !== 0)).toBe(
      true,
    );
  });

  it("formats the same instant by local and UTC calendar", () => {
    const midnight = local(8);
    // A Sunday midnight takes the week format.
    expect(formatTimeLabel(midnight)).toBe("Mar 08");
    // 05:00Z: not a UTC day boundary, so the hour format applies.
    expect(formatUtcLabel(midnight)).toBe("05 AM");
  });
});
