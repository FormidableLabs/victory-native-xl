import { describe, expect, it } from "vitest";
import {
  getDateColumnWarning,
  isDateColumn,
  toBoundaryX,
  toLabelValue,
} from "./dateColumn";

const JAN_1 = new Date(Date.UTC(2026, 0, 1));

describe("toBoundaryX", () => {
  it("turns a Date into epoch ms and an Invalid Date into NaN", () => {
    expect(toBoundaryX(JAN_1)).toBe(JAN_1.getTime());
    expect(toBoundaryX(new Date("nope"))).toBeNaN();
  });

  it("passes numbers and strings through", () => {
    expect(toBoundaryX(5)).toBe(5);
    expect(toBoundaryX("a")).toBe("a");
  });
});

describe("isDateColumn", () => {
  it("is true when any value is a Date", () => {
    expect(isDateColumn([JAN_1])).toBe(true);
    expect(isDateColumn([1, JAN_1])).toBe(true);
  });

  it("is false for numbers, strings and empty data", () => {
    expect(isDateColumn([1, 2])).toBe(false);
    expect(isDateColumn(["a"])).toBe(false);
    expect(isDateColumn([])).toBe(false);
  });
});

describe("toLabelValue", () => {
  it("rebuilds a Date from ms for a Date column", () => {
    const label = toLabelValue(JAN_1.getTime(), true);

    expect(label).toBeInstanceOf(Date);
    expect(label instanceof Date ? label.getTime() : label).toBe(
      JAN_1.getTime(),
    );
  });

  it("keeps numbers for a number column, and strings as they are", () => {
    expect(toLabelValue(5, false)).toBe(5);
    expect(toLabelValue("a", true)).toBe("a");
  });
});

describe("getDateColumnWarning", () => {
  it("warns for a Date column on a vertical chart and suggests utc", () => {
    expect(
      getDateColumnWarning({
        isDateColumn: true,
        orientation: "vertical",
        timeScale: false,
      }),
    ).toContain('xAxis.scale: "utc"');
  });

  it("is silent otherwise", () => {
    expect(
      getDateColumnWarning({
        isDateColumn: false,
        orientation: "vertical",
        timeScale: false,
      }),
    ).toBeNull();
    // A time scale is ignored on horizontal charts, so the hint would not help.
    expect(
      getDateColumnWarning({
        isDateColumn: true,
        orientation: "horizontal",
        timeScale: false,
      }),
    ).toBeNull();
  });
});
