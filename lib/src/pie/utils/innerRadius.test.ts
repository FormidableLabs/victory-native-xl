import { afterEach, describe, expect, it, vi } from "vitest";
import { handleTranslateInnerRadius } from "./innerRadius";

afterEach(() => vi.restoreAllMocks());

describe("handleTranslateInnerRadius", () => {
  it("reads a percentage of the radius and passes pixels through", () => {
    expect(handleTranslateInnerRadius("50%", 100)).toBe(50);
    expect(handleTranslateInnerRadius(30, 100)).toBe(30);
  });

  it("gives 0 for an inner radius at or past the radius", () => {
    expect(handleTranslateInnerRadius("100%", 100)).toBe(0);
    expect(handleTranslateInnerRadius(120, 100)).toBe(0);
  });

  it("gives 0 and warns once for a value that is not a number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(handleTranslateInnerRadius("wide", 100)).toBe(0);
    expect(handleTranslateInnerRadius(Number.NaN, 100)).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
