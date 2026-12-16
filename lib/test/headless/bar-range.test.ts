import { scaleLinear } from "d3-scale";
import fc from "fast-check";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Bar } from "victory-native";
import { getFontGlyphWidth } from "../../src/utils/getFontGlyphWidth";
import {
  BAR_DATA,
  type BarDataId,
  type BarFeaturesCapture,
  type BarFeaturesOptions,
  LABEL_COLORS,
  renderBarFeaturesChart,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { getBarRects, getEndRadius } from "./utils/barRects";
import { verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Range bars: `lowerPoints` on Bar and HorizontalBar. The rect spans
// scale(lower) to scale(upper) in either order, a null on either side draws
// nothing, and `baseline` has no effect while `lowerPoints` is set. The rounded
// end is the one at `points[i]`.

const font = loadTestFont();
const RUNS = { numRuns: 30, seed: 4505 };
const MARKS = ["Bar", "HorizontalBar"] as const;
type Mark = (typeof MARKS)[number];

const render = async (
  mark: Mark,
  options: BarFeaturesOptions,
  data: BarDataId = "mixed",
) => {
  const capture: BarFeaturesCapture = {};
  const scene = await recordSceneGraph(
    renderBarFeaturesChart(
      mark,
      BAR_DATA[data],
      { lowerKey: "z", ...options },
      capture,
      font,
    ),
  );
  const { domain, range } = capture.valueScale!;
  const scale = scaleLinear().domain(domain).range(range);
  return { capture, scene, scale };
};

/** The data's ranged rows: both ends present. */
const rangedRows = (data: BarDataId) =>
  BAR_DATA[data]
    .map(({ y, z }, i) => ({ upper: y, lower: z, i }))
    .filter(
      (row): row is { upper: number; lower: number; i: number } =>
        row.upper !== null && row.lower !== null,
    );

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

describe("a range bar spans its two values", () => {
  for (const mark of MARKS) {
    const horizontal = mark === "HorizontalBar";
    it(`${mark}: extent, nulls, and no baseline effect`, async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom<BarDataId>("positive", "mixed"),
          fc.option(fc.double({ min: -30, max: 40, noNaN: true }), {
            nil: undefined,
          }),
          fc.boolean(),
          async (data, baseline, band) => {
            const { scene, scale } = await render(
              mark,
              {
                categoryLayout: band ? "band" : "point",
                markProps: { baseline },
              },
              data,
            );
            const rows = rangedRows(data);
            const rects = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
            expect(rects).toHaveLength(rows.length);
            rows.forEach(({ upper, lower }, k) => {
              const rect = rects[k]!;
              const [lo, hi] = horizontal
                ? [rect.x0, rect.x1]
                : [rect.y0, rect.y1];
              const a = scale(lower);
              const b = scale(upper);
              expect(lo).toBeCloseTo(Math.min(a, b), 2);
              expect(hi).toBeCloseTo(Math.max(a, b), 2);
            });
          },
        ),
        RUNS,
      );
    });

    it(`${mark}: the rounded end is at points[i]`, async () => {
      const { scene, scale } = await render(mark, {
        markProps: {
          roundedCorners: horizontal ? HORIZONTAL_ROUNDED : VERTICAL_ROUNDED,
          baseline: 100,
        },
      });
      const rects = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
      const axis = horizontal ? "x" : "y";
      rangedRows("mixed").forEach(({ upper, lower }, k) => {
        const rect = rects[k]!;
        const upperPx = scale(upper);
        const lowerPx = scale(lower);
        if (Math.abs(upperPx - lowerPx) < 8) return;
        expect(getEndRadius(rect, axis, upperPx, 1e-2)).toBeGreaterThan(
          getEndRadius(rect, axis, lowerPx, 1e-2) + 1,
        );
      });
    });

    it(`${mark}: labels get the lower value and measure from the lower end`, async () => {
      const calls: unknown[][] = [];
      const position = horizontal ? "left" : "top";
      const { capture, scene, scale } = await render(mark, {
        labels: position,
        formatLabel: (...args: unknown[]) => {
          calls.push(args);
          return String(args[0]);
        },
      });
      const rows = rangedRows("mixed");
      expect(calls).toEqual(
        rows.map(({ upper, lower, i }) => [
          upper,
          {
            datumIndex: i,
            seriesIndex: 0,
            xValue: BAR_DATA.mixed[i]!.x,
            lowerValue: lower,
          },
        ]),
      );
      const texts = scene.texts[LABEL_COLORS[0]!]!;
      expect(texts).toHaveLength(rows.length);
      rows.forEach(({ upper, lower, i }, k) => {
        const [text, x, y] = texts[k]!;
        if (horizontal) {
          expect(Number(x)).toBeCloseTo(
            Math.min(scale(lower), scale(upper)) -
              getFontGlyphWidth(String(text), font) -
              5,
            3,
          );
        } else {
          expect(Number(y)).toBeCloseTo(capture.valuePx![i]! - 5, 3);
        }
      });
    });
  }
});

describe("range bars without a drawable upper end", () => {
  for (const mark of MARKS) {
    it(`${mark}: draw no label for that bar and label its neighbour`, async () => {
      const formatted: unknown[] = [];
      const { scene } = await render(
        mark,
        {
          logValueAxis: true,
          labels: mark === "HorizontalBar" ? "left" : "top",
          formatLabel: (value) => {
            formatted.push(value);
            return String(value);
          },
        },
        "logUnplacedUpper",
      );
      expect(formatted).toEqual([40]);
      expect(scene.texts[LABEL_COLORS[0]!]?.map(([text]) => text)).toEqual([
        "40",
      ]);
    });
  }
});

describe("bars at a category the log x axis cannot place", () => {
  it.each([
    ["a range bar", true],
    ["a bar", false],
  ] as const)("%s: formats no label for that bar", async (_, range) => {
    const formatted: unknown[] = [];
    await recordSceneGraph(
      verticalChart({
        data: [0, 1, 10].map((x) => ({ x, y: 30 + x, z: 10 })),
        xKey: "x",
        yKeys: ["y", "z"],
        xAxis: { scale: "log" },
        domain: { y: [0, 50] },
        explicitSize: { width: 320, height: 240 },
        headless: true,
        children: ({ points, chartBounds }) =>
          createElement(Bar, {
            points: points.y,
            lowerPoints: range ? points.z : undefined,
            chartBounds,
            labels: {
              position: "top",
              font,
              color: LABEL_COLORS[0],
              formatLabel: (value) => {
                formatted.push(value);
                return String(value);
              },
            },
          }),
      }),
    );
    expect(formatted).toEqual([31, 40]);
  });
});

describe("vertical range-bar labels measure from the bar", () => {
  for (const position of ["bottom", "left", "right"] as const) {
    it(`Bar: ${position} labels sit at the bar's lower edge or midpoint`, async () => {
      const { scene, scale } = await render("Bar", { labels: position });
      const texts = scene.texts[LABEL_COLORS[0]!]!;
      const rows = rangedRows("mixed");
      expect(texts).toHaveLength(rows.length);
      rows.forEach(({ upper, lower }, k) => {
        const [, , y] = texts[k]!;
        const a = scale(lower);
        const b = scale(upper);
        // Side labels centre their text on the midpoint, as on
        // horizontal bars: the baseline is a third of the font size below.
        expect(Number(y)).toBeCloseTo(
          position === "bottom"
            ? Math.max(a, b) - 5
            : (a + b) / 2 + font.getSize() / 3,
          3,
        );
      });
    });
  }
});

describe("lowerPoints length mismatch", () => {
  afterEach(() => vi.restoreAllMocks());

  it("warns once in development", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await recordSceneGraph(
      renderBarFeaturesChart(
        "Bar",
        BAR_DATA.mixed,
        { lowerKey: "z", lowerSlice: 3 },
        {},
        font,
      ),
    );
    const mismatch = warn.mock.calls.filter(([message]) =>
      String(message).includes("lowerPoints"),
    );
    expect(mismatch).toHaveLength(1);
  });
});
