import { scaleLog } from "d3-scale";
import { describe, expect, it } from "vitest";
import type { ChartScaleFactory } from "victory-native";
import {
  BAR_MARKS,
  type BarDatum,
  type BarFeaturesCapture,
  type BarFeaturesOptions,
  type BarMark,
  renderBarFeaturesChart,
  rows,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { renderStackedRoundedChart } from "./fixtures/stackedRoundedChart";
import { getBarRects, getEndRadius } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// The rounded end is the value end in pixels, and minBarLength grows away from
// the base in pixels, whichever way the value axis runs. Non-inverted domains
// are unchanged (the bar-features characterization). The built-in log axis
// drops non-positive values, so a negative log domain needs a scale factory on
// x; there 0 cannot be placed and the baseline falls back to the plot edge at
// the domain minimum.

const font = loadTestFont();
const negativeLog: ChartScaleFactory = () => scaleLog();
const NEGATIVE = rows([-3, -40, -700, -12], [-8, -150, -90, -2000]);
const isHorizontal = (mark: BarMark) => mark.startsWith("Horizontal");

// Value end 4 px, base end 2 px, in each orientation's released corners.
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

const render = async (
  mark: BarMark,
  data: BarDatum[],
  options: BarFeaturesOptions,
) => {
  const capture: BarFeaturesCapture = {};
  const scene = await recordSceneGraph(
    renderBarFeaturesChart(mark, data, options, capture, font),
  );
  return { capture, scene };
};

/** The first series' bars: [value-end radius, base-end radius] each. */
const endRadii = async (
  mark: BarMark,
  data: BarDatum[],
  options: BarFeaturesOptions,
) => {
  const horizontal = isHorizontal(mark);
  const { capture, scene } = await render(mark, data, {
    ...options,
    markProps: {
      roundedCorners: horizontal ? HORIZONTAL_ROUNDED : VERTICAL_ROUNDED,
      ...options.markProps,
    },
  });
  const axis = horizontal ? "x" : "y";
  const rects = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
  return rects.map((rect) => {
    const [lo, hi] = horizontal ? [rect.x0, rect.x1] : [rect.y0, rect.y1];
    const valuePx = capture.valuePx!.find(
      (px) =>
        px !== null && (Math.abs(px - lo) < 1e-2 || Math.abs(px - hi) < 1e-2),
    )!;
    const basePx = Math.abs(valuePx - lo) < 1e-2 ? hi : lo;
    return [
      getEndRadius(rect, axis, valuePx, 1e-2),
      getEndRadius(rect, axis, basePx, 1e-2),
    ];
  });
};

describe("the rounded end is the value end in pixels", () => {
  for (const mark of BAR_MARKS) {
    it(`${mark}: an inverted value domain [25, -5] rounds the value end`, async () => {
      const radii = await endRadii(mark, rows([5, 8, 12, 20], [6, 2, 7, 4]), {
        valueDomain: [25, -5],
      });
      expect(radii).toHaveLength(4);
      for (const [valueEnd, baseEnd] of radii) {
        expect(valueEnd).toBeGreaterThan(baseEnd! + 1);
      }
    });

    it(`${mark}: a non-inverted domain still rounds the value end`, async () => {
      const radii = await endRadii(mark, rows([5, -8, 12, -20], [6, 2, 7, 4]), {
        valueDomain: [-25, 25],
      });
      for (const [valueEnd, baseEnd] of radii) {
        expect(valueEnd).toBeGreaterThan(baseEnd! + 1);
      }
    });
  }
});

describe("a negative log domain (scale factory)", () => {
  // Horizontal marks only: on a vertical chart the log-family y domain
  // drops non-positive bounds before the factory sees them, so the axis
  // falls back to [1, 10] and no bar is drawn.
  for (const mark of ["HorizontalBar", "HorizontalBarGroup"] as const) {
    it(`${mark}: rounds the value end`, async () => {
      const radii = await endRadii(mark, NEGATIVE, {
        valueScaleFactory: negativeLog,
        valueDomain: [-1000, -1],
      });
      expect(radii).toHaveLength(4);
      for (const [valueEnd, baseEnd] of radii) {
        expect(valueEnd).toBeGreaterThan(baseEnd! + 1);
      }
    });

    it(`${mark}: grows a short bar into the plot from the edge`, async () => {
      // -999.9 sits a sub-pixel from the domain minimum's edge.
      const { capture, scene } = await render(
        mark,
        rows([-999.9, -40, -700, -12], [-8, -150, -90, -2000]),
        {
          valueScaleFactory: negativeLog,
          valueDomain: [-1000, -1],
          markProps: { minBarLength: 12 },
        },
      );
      const bounds = capture.chartBounds!;
      const rect = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!)[0]!;
      expect(rect.x0).toBeGreaterThanOrEqual(bounds.left - 1e-2);
      expect(rect.x1 - rect.x0).toBeCloseTo(12, 2);
    });
  }
});

describe("minBarLength grows away from the base in pixels", () => {
  for (const mark of BAR_MARKS) {
    it(`${mark}: an inverted value domain grows a short bar toward its value side`, async () => {
      // 0.1 on [25, -5] is a sub-pixel bar below the 0 baseline on screen
      // (vertical) or left of it (horizontal); it grows 12 px that way.
      const { capture, scene } = await render(
        mark,
        rows([0.1, 10, 0.1, 10], [6, 2, 7, 4]),
        { valueDomain: [25, -5], markProps: { minBarLength: 12 } },
      );
      const horizontal = isHorizontal(mark);
      const zero = capture.valueScale!.zero;
      const rects = getBarRects(scene.paths[SERIES_COLORS[0]!]![0]!);
      const short = [rects[0]!, rects[2]!];
      for (const rect of short) {
        const [lo, hi] = horizontal ? [rect.x0, rect.x1] : [rect.y0, rect.y1];
        // The value side of 0.1 on [25, -5] is toward 25: larger pixels on
        // a vertical chart (down), smaller on a horizontal one (left).
        if (horizontal) {
          expect(hi).toBeCloseTo(zero, 2);
          expect(lo).toBeCloseTo(zero - 12, 2);
        } else {
          expect(lo).toBeCloseTo(zero, 2);
          expect(hi).toBeCloseTo(zero + 12, 2);
        }
      }
    });
  }
});

// The stacked marks round the value end of each segment in pixels too. Each
// segment runs from its stack start to its stack end.
describe("stacked segments round the value end in pixels", () => {
  const STACK = rows([5, 8, 12, 20], [6, 2, 7, 4]);
  const ROUND_ALL = { topLeft: 4, topRight: 4, bottomLeft: 1, bottomRight: 1 };
  const ROUND_ALL_H = {
    topRight: 4,
    bottomRight: 4,
    topLeft: 1,
    bottomLeft: 1,
  };

  const stackedEndRadii = async (
    horizontal: boolean,
    valueDomain: [number, number],
  ) => {
    const capture: { valueScale?: (value: number) => number } = {};
    const scene = await recordSceneGraph(
      renderStackedRoundedChart({
        data: STACK,
        horizontal,
        valueDomain,
        roundedCorners: horizontal ? ROUND_ALL_H : ROUND_ALL,
        capture,
      }),
    );
    const axis = horizontal ? "x" : "y";
    // Series 0 runs 0 → y, series 1 runs y → y + z.
    return SERIES_COLORS.flatMap((color, series) =>
      scene.paths[color]!.map((svg, i) => {
        const rect = getBarRects(svg)[0]!;
        const start = series === 0 ? 0 : STACK[i]!.y!;
        const end = start + (series === 0 ? STACK[i]!.y! : STACK[i]!.z!);
        return [
          getEndRadius(rect, axis, capture.valueScale!(end), 1e-2),
          getEndRadius(rect, axis, capture.valueScale!(start), 1e-2),
        ];
      }),
    );
  };

  for (const horizontal of [false, true]) {
    const mark = horizontal ? "HorizontalStackedBar" : "StackedBar";
    it(`${mark}: an inverted value domain [30, -5] rounds the value end`, async () => {
      const radii = await stackedEndRadii(horizontal, [30, -5]);
      expect(radii).toHaveLength(8);
      for (const [valueEnd, baseEnd] of radii) {
        expect(valueEnd).toBeGreaterThan(baseEnd! + 1);
      }
    });

    it(`${mark}: a non-inverted domain still rounds the value end`, async () => {
      const radii = await stackedEndRadii(horizontal, [-5, 30]);
      expect(radii).toHaveLength(8);
      for (const [valueEnd, baseEnd] of radii) {
        expect(valueEnd).toBeGreaterThan(baseEnd! + 1);
      }
    });
  }
});
