import { scaleLinear } from "d3-scale";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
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
import { getBarRects } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Minimum bar length. 0 or omitted is byte-identical; every finite value draws
// at least `minBarLength` px from its base, toward its sign (zero toward larger
// values); null never draws; range bars grow from the lower end; labels sit on
// the drawn end.

const font = loadTestFont();
const RUNS = { numRuns: 30, seed: 4507 };
const MARKS = [
  "Bar",
  "HorizontalBar",
  "BarGroup",
  "HorizontalBarGroup",
] as const;

const isHorizontal = (mark: BarMark) => mark.startsWith("Horizontal");
const isGroup = (mark: BarMark) => mark.endsWith("Group");

const render = async (
  mark: BarMark,
  options: BarFeaturesOptions,
  data: BarDataId = "mixed",
) => {
  const capture: BarFeaturesCapture = {};
  const scene = await recordSceneGraph(
    renderBarFeaturesChart(mark, BAR_DATA[data], options, capture, font),
  );
  const { domain, range } = capture.valueScale!;
  const scale = scaleLinear().domain(domain).range(range);
  return { capture, scene, scale };
};

/**
 * The expected value-axis ends of the first series' bars: [base px,
 * drawn value-end px] per drawn datum.
 */
const expectedEnds = (
  mark: BarMark,
  data: BarDataId,
  scale: (value: number) => number,
  minBarLength: number,
  baseline: number,
  ranged: boolean,
) => {
  // Larger values go up on vertical charts, right on horizontal ones.
  const larger = isHorizontal(mark) ? 1 : -1;
  return BAR_DATA[data].flatMap(({ y, z }) => {
    if (y === null) return [];
    if (ranged && z === null) return [];
    const base = ranged ? z! : baseline;
    const basePx = scale(base);
    const valuePx = scale(y);
    if (Math.abs(valuePx - basePx) >= minBarLength) return [[basePx, valuePx]];
    const sign = y < base ? -1 : 1;
    return [[basePx, basePx + sign * larger * minBarLength]];
  });
};

describe("minBarLength", () => {
  for (const mark of MARKS) {
    const horizontal = isHorizontal(mark);
    it(`${mark}: drawn ends`, async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom<BarDataId>("positive", "mixed"),
          fc.oneof(
            fc.constantFrom(0, 1, 6, 25),
            fc.double({ min: 0, max: 60, noNaN: true }),
          ),
          fc.constantFrom(0, 3, -10),
          isGroup(mark) ? fc.constant(false) : fc.boolean(),
          async (data, minBarLength, baseline, ranged) => {
            const { scene, scale } = await render(
              mark,
              {
                markProps: { minBarLength, baseline },
                ...(ranged ? { lowerKey: "z" as const } : {}),
              },
              data,
            );
            const ends = expectedEnds(
              mark,
              data,
              scale,
              minBarLength,
              baseline,
              ranged,
            );
            const rects = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
            expect(rects).toHaveLength(ends.length);
            rects.forEach((rect, k) => {
              const [basePx, endPx] = ends[k]!;
              const [lo, hi] = horizontal
                ? [rect.x0, rect.x1]
                : [rect.y0, rect.y1];
              expect(lo).toBeCloseTo(Math.min(basePx!, endPx!), 2);
              expect(hi).toBeCloseTo(Math.max(basePx!, endPx!), 2);
              expect(hi - lo).toBeGreaterThanOrEqual(minBarLength - 1e-3);
            });
          },
        ),
        RUNS,
      );
    });
  }

  it.each(MARKS)("%s: 0 is byte-identical to omitted", async (mark) => {
    for (const data of ["positive", "mixed"] as const) {
      const options = isGroup(mark)
        ? {}
        : {
            labels: isHorizontal(mark) ? ("right" as const) : ("top" as const),
          };
      const { scene: omitted } = await render(mark, options, data);
      const { scene: zero } = await render(
        mark,
        { ...options, markProps: { minBarLength: 0 } },
        data,
      );
      expect(zero.paths).toEqual(omitted.paths);
      expect(zero.texts).toEqual(omitted.texts);
    }
  });

  it("Bar: labels sit on the drawn end", async () => {
    const minBarLength = 30;
    const { scene, scale } = await render("Bar", {
      labels: "top",
      markProps: { minBarLength },
    });
    const ends = expectedEnds("Bar", "mixed", scale, minBarLength, 0, false);
    const texts = scene.texts[LABEL_COLORS[0]!]!.filter(([t]) => t !== "");
    expect(texts).toHaveLength(ends.length);
    texts.forEach(([, , y], k) => {
      expect(Number(y)).toBeCloseTo(ends[k]![1]! - 5, 3);
    });
  });

  it("HorizontalBar: labels sit beyond the drawn end", async () => {
    const minBarLength = 30;
    const { scene, scale } = await render("HorizontalBar", {
      labels: "right",
      markProps: { minBarLength },
    });
    const ends = expectedEnds(
      "HorizontalBar",
      "mixed",
      scale,
      minBarLength,
      0,
      false,
    );
    const texts = scene.texts[LABEL_COLORS[0]!]!.filter(([t]) => t !== "");
    expect(texts).toHaveLength(ends.length);
    texts.forEach(([, x], k) => {
      expect(Number(x)).toBeCloseTo(Math.max(...ends[k]!) + 5, 3);
    });
  });
});
