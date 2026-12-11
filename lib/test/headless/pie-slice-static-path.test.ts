import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Pie } from "victory-native";
import { useSlicePath } from "../../src/pie/hooks/useSlicePath";
import { pieChart, polarChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// An animated slice draws the path it tweens each frame, so it builds no
// static path.

vi.mock("../../src/pie/hooks/useSlicePath", async (original) => {
  const actual =
    await original<typeof import("../../src/pie/hooks/useSlicePath")>();
  return { ...actual, useSlicePath: vi.fn(actual.useSlicePath) };
});

const DATA = [
  { label: "a", value: 1, color: "#E45756" },
  { label: "b", value: 2, color: "#4C78A8" },
];

const chart = (animate: boolean) =>
  polarChart({
    data: DATA,
    labelKey: "label",
    valueKey: "value",
    colorKey: "color",
    explicitSize: { width: 200, height: 200 },
    headless: true,
    children: pieChart({
      children: () =>
        createElement(
          Pie.Slice,
          animate ? { animate: { type: "timing", duration: 300 } } : null,
        ),
    }),
  });

afterEach(() => {
  vi.mocked(useSlicePath).mockClear();
});

describe("Pie.Slice", () => {
  it("builds no static path when it animates", async () => {
    const mounted = await mountHeadless(chart(true));
    expect(vi.mocked(useSlicePath)).not.toHaveBeenCalled();
    await mounted.unmount();
  });

  it("builds the static path when it does not animate", async () => {
    const mounted = await mountHeadless(chart(false));
    expect(vi.mocked(useSlicePath)).toHaveBeenCalled();
    await mounted.unmount();
  });
});
