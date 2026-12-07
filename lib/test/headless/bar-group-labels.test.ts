import { describe, expect, it } from "vitest";
import { getFontGlyphWidth } from "../../src/utils/getFontGlyphWidth";
import {
  BAR_DATA,
  type BarFeaturesCapture,
  LABEL_COLORS,
  renderBarFeaturesChart,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { getBarRects } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Group labels: `labels` on BarGroup.Bar and HorizontalBarGroup.Bar. Each label
// is centred on its own bar along the category axis, in point and band layout.
// In the label context of group children, `seriesIndex` is the child's order.

const font = loadTestFont();

const groupLabels = (position: "top" | "right") =>
  LABEL_COLORS.map((color) => ({
    labels: { position, font, color },
  }));

describe("each group label is centred on its own bar", () => {
  for (const categoryLayout of ["point", "band"] as const) {
    it(`BarGroup, ${categoryLayout}`, async () => {
      const capture: BarFeaturesCapture = {};
      const scene = await recordSceneGraph(
        renderBarFeaturesChart(
          "BarGroup",
          BAR_DATA.positive,
          { categoryLayout, childProps: groupLabels("top") },
          capture,
          font,
        ),
      );
      SERIES_COLORS.forEach((color, series) => {
        const rects = getBarRects(scene.paths[color]![0]!);
        const texts = scene.texts[LABEL_COLORS[series]!]!;
        expect(texts).toHaveLength(rects.length);
        rects.forEach((rect, i) => {
          const [text, x, y] = texts[i]!;
          const centre = Number(x) + getFontGlyphWidth(String(text), font) / 2;
          expect(centre).toBeCloseTo((rect.x0 + rect.x1) / 2, 3);
          // "top" sits above the value end, as on Bar.
          expect(Number(y)).toBeCloseTo(rect.y0 - 5, 3);
        });
      });
    });

    it(`HorizontalBarGroup, ${categoryLayout}`, async () => {
      const capture: BarFeaturesCapture = {};
      const scene = await recordSceneGraph(
        renderBarFeaturesChart(
          "HorizontalBarGroup",
          BAR_DATA.mixed,
          { categoryLayout, childProps: groupLabels("right") },
          capture,
          font,
        ),
      );
      const fontSize = font.getSize();
      SERIES_COLORS.forEach((color, series) => {
        const rects = getBarRects(scene.paths[color]![0]!);
        // Nulls draw no bar but still get a label slot, as on Bar.
        const texts = scene.texts[LABEL_COLORS[series]!]!.filter(
          ([text]) => text !== "",
        );
        expect(texts).toHaveLength(rects.length);
        rects.forEach((rect, i) => {
          const [, x, y] = texts[i]!;
          expect(Number(y) - fontSize / 3).toBeCloseTo(
            (rect.y0 + rect.y1) / 2,
            3,
          );
          // "right" sits beyond the bar's right end, as on HorizontalBar.
          expect(Number(x)).toBeCloseTo(rect.x1 + 5, 3);
        });
      });
    });
  }
});

describe("group children's label context", () => {
  for (const mark of ["BarGroup", "HorizontalBarGroup"] as const) {
    it(`${mark}: seriesIndex is the child order`, async () => {
      const calls: unknown[][] = [];
      const formatLabel = (...args: unknown[]) => {
        calls.push(args);
        return "";
      };
      await recordSceneGraph(
        renderBarFeaturesChart(
          mark,
          BAR_DATA.mixed,
          {
            childProps: LABEL_COLORS.map((color) => ({
              labels: { position: "top", font, color, formatLabel },
            })),
          },
          {},
          font,
        ),
      );
      const expected = (["y", "z"] as const).flatMap((key, seriesIndex) =>
        BAR_DATA.mixed.map((datum, datumIndex) => [
          datum[key],
          { datumIndex, seriesIndex, xValue: datum.x },
        ]),
      );
      expect(calls).toEqual(expected);
    });
  }
});
