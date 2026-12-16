import { createElement } from "react";
import { describe, expect, it } from "vitest";
import type { ChartBounds } from "victory-native";
import { TwoSeriesHorizontalGroup } from "./fixtures/twoSeriesHorizontalGroup";
import { horizontalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// A horizontal chart puts its first and last categories on the plot's top
// and bottom edges when nothing pads them. Their labels show, kept inside
// the plot, as the x axis keeps its edge labels.

const CATEGORY_LABEL = "#000003";
const VALUE_LABEL = "#000004";
const NAMES = ["Ann", "Bob", "Cid", "Dee", "Eve"];
const rows = (names: string[]) =>
  names.map((name, i) => ({ name, a: 10 - i * 2, b: 9 - i * 2 }));

const render = async (
  categoryLayout: "point" | undefined,
  { names = NAMES, height = 250 }: { names?: string[]; height?: number } = {},
) => {
  const font = loadTestFont();
  let bounds: ChartBounds | undefined;
  const scene = await recordSceneGraph(
    horizontalChart({
      data: rows(names),
      xKey: "name",
      yKeys: ["a", "b"],
      orientation: "horizontal",
      categoryLayout,
      explicitSize: { width: 300, height },
      headless: true,
      xAxis: { font, labelColor: VALUE_LABEL },
      yAxis: [{ font, labelColor: CATEGORY_LABEL, tickCount: names.length }],
      children: ({ points, chartBounds }) => {
        bounds = chartBounds;
        return createElement(TwoSeriesHorizontalGroup, {
          a: points.a,
          b: points.b,
          chartBounds,
        });
      },
    }),
  );
  return { font, bounds, labels: scene.texts[CATEGORY_LABEL] ?? [] };
};

const EDGE_LAYOUTS: [string, "point" | undefined][] = [
  ["the default layout", undefined],
  ["the point layout", "point"],
];

describe("category labels on the plot edges of a horizontal chart", () => {
  it.each(EDGE_LAYOUTS)(
    "draws every label inside the plot in %s",
    async (_, layout) => {
      const { font, bounds, labels } = await render(layout);
      expect(bounds).toBeDefined();
      const { top, bottom } = bounds ?? { top: NaN, bottom: NaN };
      expect(labels.map(([text]) => text)).toEqual(NAMES);
      for (const [text, , baseline] of labels) {
        const glyphs = font.measureText(text);
        expect(baseline + glyphs.y).toBeGreaterThanOrEqual(top);
        expect(baseline + glyphs.y + glyphs.height).toBeLessThanOrEqual(bottom);
      }
    },
  );

  it("hides an edge label that would overlap its neighbour", async () => {
    // 13 labels about 15 px apart: a 12 px label kept inside the plot at
    // either end would cover part of the next one.
    const names = Array.from({ length: 13 }, (_, i) => `Jpy${i}`);
    const { font, bounds, labels } = await render("point", {
      names,
      height: 200,
    });
    const step = ((bounds?.bottom ?? 0) - (bounds?.top ?? 0)) / 12;
    expect(step).toBeGreaterThan(font.getSize());
    expect(step).toBeLessThan(1.5 * font.getSize());
    const drawn = labels.map(([text]) => text);
    expect(drawn).toEqual(expect.arrayContaining(names.slice(1, -1)));
    const glyphs = labels.map(([text, , baseline]) => {
      const box = font.measureText(text);
      return { top: baseline + box.y, bottom: baseline + box.y + box.height };
    });
    glyphs.reduce((above, below) => {
      expect(below.top).toBeGreaterThan(above.bottom);
      return below;
    });
  });
});
