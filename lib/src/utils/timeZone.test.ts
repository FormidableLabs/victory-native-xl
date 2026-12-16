import { describe, expect, it } from "vitest";

describe("test time zone", () => {
  it("is pinned to UTC by the vitest config", () => {
    expect(process.env.TZ).toBe("UTC");
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("UTC");
    expect(new Date(0).getTimezoneOffset()).toBe(0);
    // A zone with summer time would differ in July.
    expect(new Date(Date.UTC(2026, 6, 1)).getTimezoneOffset()).toBe(0);
  });
});
