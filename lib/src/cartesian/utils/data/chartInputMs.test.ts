import { describe, expect, it } from "vitest";
import { toBoundsMs, toDomainMs, toViewportMs } from "./chartInputMs";

const JAN_1 = new Date(Date.UTC(2026, 0, 1));
const JAN_2 = new Date(Date.UTC(2026, 0, 2));
const JAN_1_MS = 1767225600000;
const JAN_2_MS = 1767312000000;

describe("toDomainMs", () => {
  it("is undefined without a domain", () => {
    expect(toDomainMs(undefined)).toBeUndefined();
  });

  it("turns x Dates into epoch ms and keeps y", () => {
    expect(toDomainMs({ x: [JAN_1, JAN_2], y: [0, 10] })).toEqual({
      x: [JAN_1_MS, JAN_2_MS],
      y: [0, 10],
    });
  });

  it("keeps a one-value range as one value", () => {
    expect(toDomainMs({ x: [JAN_1], y: [5] })).toEqual({
      x: [JAN_1_MS],
      y: [5],
    });
  });

  it("leaves an omitted axis undefined", () => {
    expect(toDomainMs({ y: [0, 1] })).toEqual({ x: undefined, y: [0, 1] });
  });
});

describe("toViewportMs", () => {
  it("is undefined without a viewport", () => {
    expect(toViewportMs(undefined)).toBeUndefined();
  });

  it("turns x Dates into epoch ms and keeps y", () => {
    expect(toViewportMs({ x: [JAN_1, JAN_2], y: [2, 8] })).toEqual({
      x: [JAN_1_MS, JAN_2_MS],
      y: [2, 8],
    });
  });

  it("leaves an omitted axis undefined", () => {
    expect(toViewportMs({ x: [1, 3] })).toEqual({ x: [1, 3], y: undefined });
  });
});

describe("toBoundsMs", () => {
  it("keeps 'data' and undefined", () => {
    expect(toBoundsMs("data")).toBe("data");
    expect(toBoundsMs(undefined)).toBeUndefined();
  });

  it("turns Dates into epoch ms and keeps numbers", () => {
    expect(toBoundsMs([JAN_1, JAN_2])).toEqual([JAN_1_MS, JAN_2_MS]);
    expect(toBoundsMs([-1, 4])).toEqual([-1, 4]);
  });
});
