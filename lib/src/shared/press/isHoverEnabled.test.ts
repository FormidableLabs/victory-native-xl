import { afterEach, describe, expect, it, vi } from "vitest";
import { isHoverEnabled } from "./isHoverEnabled";

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));

/** A browser whose primary pointer can (a mouse) or cannot (a finger) hover. */
const stubPrimaryPointer = (hovers: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(hover: hover)" && hovers,
  }));

describe("isHoverEnabled", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is on by default on the web only", () => {
    stubPrimaryPointer(true);
    expect(isHoverEnabled(undefined, "web")).toBe(true);
    expect(isHoverEnabled(undefined, "ios")).toBe(false);
    expect(isHoverEnabled(undefined, "android")).toBe(false);
    expect(isHoverEnabled(undefined)).toBe(false);
  });

  it("is off by default in a browser whose primary pointer cannot hover", () => {
    stubPrimaryPointer(false);
    expect(isHoverEnabled(undefined, "web")).toBe(false);
    expect(isHoverEnabled(true, "web")).toBe(true);
  });

  it("follows an explicit value on every platform", () => {
    expect(isHoverEnabled(false, "web")).toBe(false);
    expect(isHoverEnabled(true, "ios")).toBe(true);
    expect(isHoverEnabled(true, "android")).toBe(true);
  });
});
