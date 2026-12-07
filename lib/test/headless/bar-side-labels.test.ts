import { describe, expect, it } from "vitest";
import {
  BAR_DATA,
  type BarDatum,
  type BarFeaturesCapture,
  type BarFeaturesOptions,
  LABEL_COLORS,
  renderBarFeaturesChart,
  rows,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { getBarRects } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// "left" and "right" labels on vertical bars sit at the middle of the bar
// as drawn inside the plot, with the text centred on it (its baseline a
// third of the font size below), as on horizontal bars.

const font = loadTestFont();
const fontSize = font.getSize();

const CASES: [string, BarDatum[], BarFeaturesOptions][] = [
  // 0 inside the plot: bars go up and down from it.
  ["values on both sides of 0", rows([6, -4, 8, -7], [3, -5, 2, 9]), {}],
  // 0 inside the plot, all bars up from it.
  ["a domain that crosses 0", BAR_DATA.positive, { valueDomain: [-10, 10] }],
  // A baseline prop inside the plot: bars go up and down from 5.
  ["a baseline of 5", BAR_DATA.positive, { markProps: { baseline: 5 } }],
  // 0 below the plot: each bar is cut at the plot bottom.
  ["a domain above 0", BAR_DATA.positive, {}],
];

describe("vertical side labels centre on their bar", () => {
  for (const mark of ["Bar", "BarGroup"] as const) {
    for (const position of ["left", "right"] as const) {
      it.each(CASES)(`${mark}, ${position}, %s`, async (_, data, extra) => {
        const capture: BarFeaturesCapture = {};
        const options: BarFeaturesOptions =
          mark === "Bar"
            ? { labels: position, ...extra }
            : {
                ...extra,
                childProps: LABEL_COLORS.map((color) => ({
                  labels: { position, font, color },
                })),
              };
        const scene = await recordSceneGraph(
          renderBarFeaturesChart(mark, data, options, capture, font),
        );
        const bounds = capture.chartBounds!;
        const series = mark === "Bar" ? 1 : 2;
        for (let s = 0; s < series; s++) {
          const rects = getBarRects(scene.paths[SERIES_COLORS[s]!]![0]!);
          const texts = scene.texts[LABEL_COLORS[s]!]!;
          expect(texts).toHaveLength(rects.length);
          rects.forEach((rect, i) => {
            const top = Math.max(rect.y0, bounds.top);
            const bottom = Math.min(rect.y1, bounds.bottom);
            const [, , y] = texts[i]!;
            expect(Number(y) - fontSize / 3).toBeCloseTo((top + bottom) / 2, 3);
          });
        }
      });
    }
  }
});
