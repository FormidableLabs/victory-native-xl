import { scaleLinear } from "d3-scale";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { getFontGlyphWidth } from "../../src/utils/getFontGlyphWidth";
import {
  BAR_DATA,
  type BarDataId,
  type BarFeaturesCapture,
  type BarFeaturesOptions,
  type BarMark,
  LABEL_COLORS,
  renderBarFeaturesChart,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { getBarRects, getEndRadius } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Bar baseline, in both orientations, on single bars and groups. Without
// a baseline the bars match the characterization record.

const font = loadTestFont();
const RUNS = { numRuns: 40, seed: 4502 };
// float32 path coordinates.
const PX = 1e-3;

const render = async (
  mark: BarMark,
  options: BarFeaturesOptions,
  data: BarDataId = "mixed",
) => {
  const capture: BarFeaturesCapture = {};
  const scene = await recordSceneGraph(
    renderBarFeaturesChart(mark, BAR_DATA[data], options, capture, font),
  );
  return { capture, scene };
};

const isHorizontal = (mark: BarMark) => mark.startsWith("Horizontal");
const seriesColorsOf = (mark: BarMark) =>
  mark.endsWith("Group") ? SERIES_COLORS : SERIES_COLORS.slice(0, 1);

/** The first series' values and their drawn rects, nulls skipped. */
const barsOf = (
  mark: BarMark,
  capture: BarFeaturesCapture,
  svg: string,
  data: BarDataId = "mixed",
) => {
  const values = BAR_DATA[data].map(({ y }) => y);
  const drawn = values
    .map((value, i) => ({ value, i }))
    .filter(
      (entry): entry is { value: number; i: number } => entry.value !== null,
    );
  const rects = getBarRects(svg);
  expect(rects).toHaveLength(drawn.length);
  const { domain, range } = capture.valueScale!;
  const scale = scaleLinear().domain(domain).range(range);
  return drawn.map(({ value, i }, k) => {
    const rect = rects[k]!;
    const [lo, hi] = isHorizontal(mark)
      ? [rect.x0, rect.x1]
      : [rect.y0, rect.y1];
    return { value, i, rect, lo, hi, valuePx: capture.valuePx![i]!, scale };
  });
};

// Horizontal bars round their right corners when positive; vertical ones
// their top corners. Each end gets a different radius, so the end away
// from the baseline is identifiable.
const VERTICAL_ROUNDED = {
  topLeft: 4,
  topRight: 4,
  bottomLeft: 2,
  bottomRight: 2,
};
const HORIZONTAL_ROUNDED = {
  topRight: 4,
  bottomRight: 4,
  topLeft: 2,
  bottomLeft: 2,
};

const baselines = fc.oneof(
  fc.constantFrom(0, -10, 5, 12, 30, -25),
  fc.double({ min: -30, max: 40, noNaN: true }),
);

describe("the value-axis extent spans scale(baseline) to scale(value)", () => {
  it.each(["Bar", "HorizontalBar", "BarGroup", "HorizontalBarGroup"] as const)(
    "%s",
    async (mark) => {
      await fc.assert(
        fc.asyncProperty(baselines, fc.boolean(), async (baseline, band) => {
          const { capture, scene } = await render(mark, {
            categoryLayout: band ? "band" : "point",
            markProps: { baseline },
          });
          for (const { lo, hi, valuePx, scale } of barsOf(
            mark,
            capture,
            scene.paths[SERIES_COLORS[0]!]![0]!,
          )) {
            const basePx = scale(baseline);
            expect(lo).toBeCloseTo(Math.min(basePx, valuePx), 2);
            expect(hi).toBeCloseTo(Math.max(basePx, valuePx), 2);
          }
        }),
        RUNS,
      );
    },
  );
});

describe("the rounded end is the end away from the baseline", () => {
  it.each(["Bar", "HorizontalBar", "BarGroup", "HorizontalBarGroup"] as const)(
    "%s",
    async (mark) => {
      const horizontal = isHorizontal(mark);
      await fc.assert(
        fc.asyncProperty(baselines, async (baseline) => {
          const { capture, scene } = await render(mark, {
            markProps: {
              baseline,
              roundedCorners: horizontal
                ? HORIZONTAL_ROUNDED
                : VERTICAL_ROUNDED,
            },
          });
          for (const { value, rect, lo, hi } of barsOf(
            mark,
            capture,
            scene.paths[SERIES_COLORS[0]!]![0]!,
          )) {
            const thickness = horizontal
              ? rect.y1 - rect.y0
              : rect.x1 - rect.x0;
            if (hi - lo < 8 || thickness < 8 || value === baseline) continue;
            // Screen y grows downward: on a vertical chart a value above
            // the baseline ends at the top (lo); on a horizontal one at
            // the right (hi).
            const valueEnd = value > baseline === horizontal ? hi : lo;
            const baseEnd = valueEnd === hi ? lo : hi;
            const axis = horizontal ? "x" : "y";
            expect(getEndRadius(rect, axis, valueEnd)).toBeGreaterThan(
              getEndRadius(rect, axis, baseEnd) + 1,
            );
          }
        }),
        RUNS,
      );
    },
  );
});

describe("a baseline the scale cannot place draws from the domain-minimum edge", () => {
  it.each(["Bar", "BarGroup"] as const)(
    "%s on a log y axis: the bottom",
    async (mark) => {
      for (const baseline of [undefined, 0, -5]) {
        const { capture, scene } = await render(
          mark,
          { logValueAxis: true, markProps: { baseline } },
          "log",
        );
        const bottom = capture.chartBounds!.bottom;
        for (const color of seriesColorsOf(mark)) {
          const rects = getBarRects(scene.paths[color]![0]!);
          expect(rects).toHaveLength(4);
          for (const rect of rects) {
            // The domain minimum (3) draws a zero-length bar at the edge.
            expect(rect.y1).toBeCloseTo(bottom, 3);
            expect(rect.y0).toBeLessThanOrEqual(bottom);
          }
        }
        const first = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
        first.forEach((rect, i) =>
          expect(rect.y0).toBeCloseTo(capture.valuePx![i]!, 3),
        );
      }
    },
  );

  it.each(["HorizontalBar", "HorizontalBarGroup"] as const)(
    "%s on a log x axis: the left",
    async (mark) => {
      for (const baseline of [undefined, 0, -5]) {
        const { capture, scene } = await render(
          mark,
          { logValueAxis: true, markProps: { baseline } },
          "log",
        );
        const left = capture.chartBounds!.left;
        for (const color of seriesColorsOf(mark)) {
          const rects = getBarRects(scene.paths[color]![0]!);
          expect(rects).toHaveLength(4);
          for (const rect of rects) {
            expect(rect.x0).toBeCloseTo(left, 3);
            expect(rect.x1).toBeGreaterThanOrEqual(left);
          }
        }
        const first = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
        first.forEach((rect, i) =>
          expect(rect.x1).toBeCloseTo(capture.valuePx![i]!, 3),
        );
      }
    },
  );

  it("places HorizontalBar labels from the left edge, never at NaN", async () => {
    const { capture, scene } = await render(
      "HorizontalBar",
      { logValueAxis: true, labels: "left" },
      "log",
    );
    const left = capture.chartBounds!.left;
    for (const [text, x] of scene.texts[LABEL_COLORS[0]!]!) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number(x)).toBeCloseTo(
        left - getFontGlyphWidth(String(text), font) - 5,
        6,
      );
    }
  });

  it("keeps a baseline the log axis can place", async () => {
    const { capture, scene } = await render(
      "Bar",
      { logValueAxis: true, markProps: { baseline: 10 } },
      "log",
    );
    const { domain, range } = capture.valueScale!;
    const y10 =
      range[0]! +
      ((Math.log(10) - Math.log(domain[0]!)) /
        (Math.log(domain[1]!) - Math.log(domain[0]!))) *
        (range[1]! - range[0]!);
    // 3 lies below 10, the others above: every bar touches y(10).
    for (const rect of getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!)) {
      expect(
        Math.abs(rect.y0 - y10) < PX * 100 ||
          Math.abs(rect.y1 - y10) < PX * 100,
      ).toBe(true);
    }
  });
});

describe("labels follow the resolved baseline", () => {
  it("HorizontalBar left and right labels sit beyond the bar's two ends", async () => {
    await fc.assert(
      fc.asyncProperty(
        baselines,
        fc.constantFrom("left" as const, "right" as const),
        async (baseline, labels) => {
          const { capture, scene } = await render("HorizontalBar", {
            labels,
            markProps: { baseline },
          });
          const { domain, range } = capture.valueScale!;
          const basePx = scaleLinear().domain(domain).range(range)(baseline);
          const texts = scene.texts[LABEL_COLORS[0]!]!;
          BAR_DATA.mixed.forEach(({ y }, i) => {
            if (y === null) return;
            const [text, x] = texts[i]!;
            const valuePx = capture.valuePx![i]!;
            const expected =
              labels === "right"
                ? Math.max(basePx, valuePx) + 5
                : Math.min(basePx, valuePx) -
                  getFontGlyphWidth(String(text), font) -
                  5;
            expect(Number(x)).toBeCloseTo(expected, 6);
          });
        },
      ),
      RUNS,
    );
  });

  it("Bar left and right labels center on the bar for any baseline", async () => {
    const fontSize = font.getSize();
    await fc.assert(
      fc.asyncProperty(
        baselines,
        fc.constantFrom("left" as const, "right" as const),
        async (baseline, labels) => {
          const { capture, scene } = await render("Bar", {
            labels,
            markProps: { baseline },
          });
          const bounds = capture.chartBounds!;
          const texts = scene.texts[LABEL_COLORS[0]!]!;
          const svg = scene.paths[SERIES_COLORS[0]!]![0]!;
          for (const { i, lo, hi } of barsOf("Bar", capture, svg)) {
            // The middle of the bar as the plot shows it.
            const middle =
              (Math.max(lo, bounds.top) + Math.min(hi, bounds.bottom)) / 2;
            expect(Number(texts[i]![2]) - fontSize / 3).toBeCloseTo(middle, 3);
          }
        },
      ),
      RUNS,
    );
  });

  // Top and bottom labels do not follow the baseline. Left and right labels
  // centre on the bar, so they follow it (bar-side-labels.test.ts).
  it("Bar top and bottom labels stay at the value end and the plot bottom for any baseline", async () => {
    for (const labels of ["top", "bottom"] as const) {
      const { scene: base } = await render("Bar", { labels });
      await fc.assert(
        fc.asyncProperty(baselines, async (baseline) => {
          const { scene } = await render("Bar", {
            labels,
            markProps: { baseline },
          });
          expect(scene.texts).toEqual(base.texts);
        }),
        { ...RUNS, numRuns: 10 },
      );
    }
  });
});
