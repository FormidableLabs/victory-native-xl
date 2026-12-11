import { describe, expect, it, vi } from "vitest";
import { createLazyRecord } from "./createLazyRecord";

describe("createLazyRecord", () => {
  it("builds each value on first access and caches it", () => {
    const build = vi.fn((key: string) => key.toUpperCase());
    const record = createLazyRecord(["high", "low"], build);

    expect(build).not.toHaveBeenCalled();
    expect(record.high).toBe("HIGH");
    expect(record.high).toBe("HIGH");
    expect(build).toHaveBeenCalledTimes(1);
  });

  it("behaves like a plain object when enumerated (#533)", () => {
    const record = createLazyRecord(["high", "low"], (key) => key.length);

    expect(Object.keys(record)).toEqual(["high", "low"]);
    expect(Object.entries(record)).toEqual([
      ["high", 4],
      ["low", 3],
    ]);
    expect({ ...record }).toEqual({ high: 4, low: 3 });
    expect(JSON.stringify(record)).toBe('{"high":4,"low":3}');
    expect("high" in record).toBe(true);
    expect("close" in record).toBe(false);
  });

  it("returns undefined for keys it does not own", () => {
    const record = createLazyRecord<string, number>(["high"], () => 1);

    expect(record.close).toBeUndefined();
  });

  it("tolerates repeated keys", () => {
    const record = createLazyRecord(["high", "high"], () => 1);

    expect(Object.keys(record)).toEqual(["high"]);
  });
});
