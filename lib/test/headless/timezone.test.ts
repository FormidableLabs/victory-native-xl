import { describe, expect, it } from "vitest";

describe("headless test time zone", () => {
  it("is pinned to UTC by the vitest config", () => {
    expect(process.env.TZ).toBe("UTC");
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("UTC");
    expect(new Date(0).getTimezoneOffset()).toBe(0);
    expect(new Date(Date.UTC(2026, 6, 1)).getTimezoneOffset()).toBe(0);
  });
});
