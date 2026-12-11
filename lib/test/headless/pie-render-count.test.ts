import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Pie } from "victory-native";
import { pieChart, polarChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// Pie.Chart keeps the previous slices to place entering ones. New values at the
// same indexes add no render pass of its own.

const data = (values: number[]) =>
  values.map((value, i) => ({ label: `s${i}`, value, color: "#E45756" }));

describe("Pie.Chart with new values at the same indexes", () => {
  it("renders its slices once per chart render", async () => {
    let calls = 0;
    const element = (values: number[]) =>
      polarChart({
        data: data(values),
        labelKey: "label",
        valueKey: "value",
        colorKey: "color",
        explicitSize: { width: 200, height: 200 },
        headless: true,
        children: pieChart({
          // A render function child, as Pie.Chart's children prop takes.
          children: () => {
            calls += 1;
            return createElement(Pie.Slice);
          },
        }),
      });
    const chart = await mountHeadless(element([1, 2, 3]));
    calls = 0;
    await chart.rerender(element([3, 2, 1]));
    expect(calls).toBe(3);
    await chart.unmount();
  });
});
