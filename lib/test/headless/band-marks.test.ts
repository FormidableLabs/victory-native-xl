import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  BAR_COLORS,
  CANDLE_COLORS,
  categorical,
  datum,
  type Datum,
  getViewport,
  type BarGridCapture,
  BAR_GRID_DATA,
  BAR_GRID_SIZE,
  type BarGridOptions,
  type Mark,
  MARKS,
  renderBarGridChart,
  uniform,
} from "./fixtures/m4Grid";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Band layout, marks, in both orientations. Paths are float32, so geometry
// read from them is compared to 1e-3 px; the inside-the-plot check keeps
// 1e-6 px, which holds because the plot ends are integers float32
// represents.

const SEED = 4_044;
const PATH_TOLERANCE = 1e-3;

/** A rect's extent along the category axis, and its centre. */
type Span = { start: number; end: number; centre: number };

const isHorizontal = (mark: Mark) => mark.startsWith("Horizontal");

/** The rects of one SVG path, as category-axis spans, in drawing order. */
const getSpans = (svg: string, horizontal: boolean): Span[] =>
  svg
    .split("M")
    .filter(Boolean)
    .map((subpath) =>
      [
        ...subpath.matchAll(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g),
      ].map(([, x, y]) => Number(horizontal ? y : x)),
    )
    // A rect has 4 corners and a closing point; a wick has 2 points.
    .filter((coordinates) => coordinates.length >= 4)
    .map((coordinates) => {
      const start = Math.min(...coordinates);
      const end = Math.max(...coordinates);
      return { start, end, centre: (start + end) / 2 };
    });

const render = async (
  mark: Mark,
  data: Datum[],
  options: BarGridOptions,
): Promise<{
  capture: BarGridCapture;
  /** The spans of each color's paths, in drawing order. */
  spans: Record<string, Span[][]>;
  plot: [number, number];
  /** Category positions (ox) of the first key, in data order. */
  ox: number[];
}> => {
  const capture: BarGridCapture = {};
  const scene = await recordSceneGraph(
    renderBarGridChart(mark, data, options, capture),
  );
  const horizontal = isHorizontal(mark);
  const spans = Object.fromEntries(
    Object.entries(scene.paths).map(([color, svgs]) => [
      color,
      svgs.map((svg) => getSpans(svg, horizontal)),
    ]),
  );
  const bounds = capture.chartBounds!;
  return {
    capture,
    spans,
    plot: horizontal
      ? [bounds.top, bounds.bottom]
      : [bounds.left, bounds.right],
    ox: capture.points!.map(([x, y]) => (horizontal ? y! : x!)),
  };
};

/** Every bar-like span a mark drew. */
const allSpans = (spans: Record<string, Span[][]>) =>
  Object.values(spans).flat(2);

const BAND = { categoryLayout: "band" } as const;
const SINGLE_BAR_MARKS = [
  "Bar",
  "HorizontalBar",
  "StackedBar",
  "HorizontalStackedBar",
] as const satisfies readonly Mark[];

const dataArbitrary = fc.record({
  kind: fc.constantFrom("categorical", "uniform"),
  n: fc.integer({ min: 1, max: 200 }),
});
const paddingArbitrary = fc.double({
  min: 0,
  max: 1,
  maxExcluded: true,
  noNaN: true,
});
const makeData = ({ kind, n }: { kind: string; n: number }) =>
  kind === "categorical" ? categorical(n) : uniform(n);

// For every mark: no part of a band bar crosses the plot edge along the
// category axis. Point mode fails this (the expected failure in
// m4-characterization.test.ts).
describe("band bars lie inside the plot", () => {
  const ROWS = MARKS.flatMap((mark) =>
    BAR_GRID_DATA.filter(({ id }) => /^(categorical|uniform) n=/.test(id)).map(
      ({ id, data }) => [`${mark} ${id}`, mark, data] as const,
    ),
  );

  it.each(ROWS)("%s", async (_, mark, data) => {
    const { spans, plot } = await render(mark, data, BAND);
    const drawn = allSpans(spans);
    expect(drawn.length).toBeGreaterThan(0);
    for (const { start, end } of drawn) {
      expect(start).toBeGreaterThanOrEqual(plot[0] - 1e-6);
      expect(end).toBeLessThanOrEqual(plot[1] + 1e-6);
    }
  });

  it("holds for any n ≤ 200 and innerPadding in [0, 1)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...SINGLE_BAR_MARKS),
        dataArbitrary,
        paddingArbitrary,
        async (mark, shape, innerPadding) => {
          const { spans, plot } = await render(mark, makeData(shape), {
            ...BAND,
            innerPadding,
          });
          for (const { start, end } of allSpans(spans)) {
            expect(start).toBeGreaterThanOrEqual(plot[0] - 1e-6);
            expect(end).toBeLessThanOrEqual(plot[1] + 1e-6);
          }
        },
      ),
      { seed: SEED, numRuns: 60 },
    );
  });
});

describe("band thickness, no overlap, centred on ox", () => {
  it("holds for categorical and uniform data, both orientations", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...SINGLE_BAR_MARKS),
        dataArbitrary,
        paddingArbitrary,
        async (mark, shape, innerPadding) => {
          const { capture, spans, plot, ox } = await render(
            mark,
            makeData(shape),
            { ...BAND, innerPadding },
          );
          const step = (plot[1] - plot[0]) / shape.n;
          const thickness = (1 - innerPadding) * step;
          // The band thickness, through useBarWidth and the drawn rects.
          expect(capture.barWidth).toBeCloseTo(thickness, 9);
          // A stacked mark draws each bar once per key; the first key's
          // path is the first color's.
          const bars = Object.values(spans)[0]!.flat();
          expect(bars).toHaveLength(shape.n);
          bars.forEach((bar, i) => {
            expect(Math.abs(bar.end - bar.start - thickness)).toBeLessThan(
              PATH_TOLERANCE,
            );
            // Centred on ox.
            expect(Math.abs(bar.centre - ox[i]!)).toBeLessThan(PATH_TOLERANCE);
            // No overlap with the next bar.
            const next = bars[i + 1];
            if (next) {
              expect(bar.end).toBeLessThanOrEqual(next.start + PATH_TOLERANCE);
            }
          });
        },
      ),
      { seed: SEED, numRuns: 60 },
    );
  });

  it("steps non-uniform data by its smallest gap in px", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("Bar", "StackedBar"),
        fc.uniqueArray(fc.integer({ min: 0, max: 400 }), {
          minLength: 2,
          maxLength: 30,
        }),
        paddingArbitrary,
        async (mark, xs, innerPadding) => {
          const sorted = [...xs].sort((a, b) => a - b);
          const data = sorted.map(datum);
          const { capture, spans, plot, ox } = await render(mark, data, {
            ...BAND,
            innerPadding,
          });
          const gaps = sorted.slice(1).map((x, i) => x - sorted[i]!);
          const minGap = Math.min(...gaps);
          const span = sorted.at(-1)! - sorted[0]! + minGap;
          const step = ((plot[1] - plot[0]) * minGap) / span;
          expect(capture.barWidth).toBeCloseTo((1 - innerPadding) * step, 9);
          const bars = Object.values(spans)[0]!.flat();
          bars.forEach((bar, i) => {
            expect(Math.abs(bar.centre - ox[i]!)).toBeLessThan(PATH_TOLERANCE);
            const next = bars[i + 1];
            if (next) {
              expect(bar.end).toBeLessThanOrEqual(next.start + PATH_TOLERANCE);
            }
          });
        },
      ),
      { seed: SEED, numRuns: 40 },
    );
  });

  it("centres point-mode bars on ox too", async () => {
    for (const mark of SINGLE_BAR_MARKS) {
      const { spans, ox } = await render(mark, categorical(5), {});
      Object.values(spans)[0]!
        .flat()
        .forEach((bar, i) => {
          expect(Math.abs(bar.centre - ox[i]!)).toBeLessThan(PATH_TOLERANCE);
        });
    }
  });
});

// A band group's slot is centred on ox, (1 − betweenGroupPadding)
// steps wide, and holds all its bars.
describe("BarGroup slots", () => {
  it.each(["BarGroup", "HorizontalBarGroup"] as const)("%s", async (mark) => {
    await fc.assert(
      fc.asyncProperty(dataArbitrary, async (shape) => {
        const { capture, spans, plot, ox } = await render(
          mark,
          makeData(shape),
          BAND,
        );
        const step = (plot[1] - plot[0]) / shape.n;
        const slot = 0.75 * step;
        expect(capture.barSize!.groupWidth).toBeCloseTo(slot, 9);
        for (const color of BAR_COLORS) {
          spans[color]!.flat().forEach((bar, group) => {
            const centre = ox[group]!;
            expect(bar.start).toBeGreaterThanOrEqual(
              centre - slot / 2 - PATH_TOLERANCE,
            );
            expect(bar.end).toBeLessThanOrEqual(
              centre + slot / 2 + PATH_TOLERANCE,
            );
          });
        }
      }),
      { seed: SEED, numRuns: 30 },
    );
  });
});

// A horizontal band chart lays out its categories as a vertical one
// does along x, relative to the plot length.
describe("horizontal parity", () => {
  it("thickness and offsets match as fractions of the plot", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          ["Bar", "HorizontalBar"] as const,
          ["StackedBar", "HorizontalStackedBar"] as const,
          ["BarGroup", "HorizontalBarGroup"] as const,
        ),
        fc.integer({ min: 1, max: 60 }),
        paddingArbitrary,
        async ([vertical, horizontal], n, innerPadding) => {
          const data = categorical(n);
          const options = { ...BAND, innerPadding };
          const v = await render(vertical, data, options);
          const h = await render(horizontal, data, options);
          const relative = ({ spans, plot }: typeof v) =>
            allSpans(spans)
              .map(({ start, end }) => [
                (start - plot[0]) / (plot[1] - plot[0]),
                (end - plot[0]) / (plot[1] - plot[0]),
              ])
              .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
          const vr = relative(v);
          const hr = relative(h);
          expect(hr).toHaveLength(vr.length);
          hr.forEach(([start, end], i) => {
            expect(Math.abs(start! - vr[i]![0]!)).toBeLessThan(1e-5);
            expect(Math.abs(end! - vr[i]![1]!)).toBeLessThan(1e-5);
          });
        },
      ),
      { seed: SEED, numRuns: 40 },
    );
  });
});

// A static viewport zoom k on the category axis multiplies the step.
describe("static viewport zoom", () => {
  it.each(SINGLE_BAR_MARKS)("%s", async (mark) => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          kind: fc.constantFrom("categorical", "uniform"),
          n: fc.integer({ min: 2, max: 60 }),
        }),
        async (shape) => {
          const data = makeData(shape);
          const plain = await render(mark, data, BAND);
          const zoomed = await render(mark, data, { ...BAND, viewport: true });
          const domain = isHorizontal(mark)
            ? plain.capture.yDomain!
            : plain.capture.xDomain!;
          const window = getViewport(data, isHorizontal(mark));
          const k = Math.abs(domain[1]! - domain[0]!) / (window[1] - window[0]);
          expect(zoomed.capture.barWidth).toBeCloseTo(
            k * plain.capture.barWidth!,
            6,
          );
        },
      ),
      { seed: SEED, numRuns: 20 },
    );
  });
});

// A band candle is candleRatio (0.6 by default) of a step wide.
describe("band Candlestick", () => {
  it("is candleRatio of a step wide", async () => {
    await fc.assert(
      fc.asyncProperty(dataArbitrary, async (shape) => {
        const { spans, plot, ox } = await render(
          "Candlestick",
          makeData(shape),
          BAND,
        );
        const width = (0.6 * (plot[1] - plot[0])) / shape.n;
        const bodies = Object.values(CANDLE_COLORS).flatMap((color) =>
          (spans[color] ?? []).flat(),
        );
        expect(bodies).toHaveLength(shape.n);
        for (const body of bodies) {
          expect(Math.abs(body.end - body.start - width)).toBeLessThan(
            PATH_TOLERANCE,
          );
          expect(
            ox.some((x) => Math.abs(body.centre - x) < PATH_TOLERANCE),
          ).toBe(true);
        }
      }),
      { seed: SEED, numRuns: 30 },
    );
  });
});

// barWidth > barCount > band > point, for every mark.
describe("bar thickness precedence", () => {
  const data = categorical(6);
  const plotLength = (plot: [number, number]) => plot[1] - plot[0];

  it.each(MARKS)("%s", async (mark) => {
    const widths = async (options: BarGridOptions) => {
      const { capture, spans, plot } = await render(mark, data, {
        innerPadding: 0.25,
        ...options,
      });
      const bar = allSpans(spans)[0]!;
      return {
        probe: capture.barWidth!,
        drawn: bar.end - bar.start,
        group: capture.barSize?.groupWidth,
        plot,
      };
    };
    const custom = await widths({ ...BAND, barWidth: 10, barCount: 5 });
    const counted = await widths({ ...BAND, barCount: 5 });
    const band = await widths(BAND);
    const point = await widths({});
    const L = plotLength(band.plot);

    // The probe (useBarWidth) takes the band step in both orientations;
    // outside band mode it measures along x (chartBounds left to right).
    const xLength = isHorizontal(mark) ? BAR_GRID_SIZE.width : L;
    expect(custom.probe).toBe(10);
    expect(band.probe).toBeCloseTo((0.75 * L) / 6, 9);
    expect(counted.probe).toBeCloseTo((0.75 * xLength) / 5, 9);
    expect(point.probe).toBeCloseTo((0.75 * xLength) / 5, 9);

    if (mark === "Candlestick") {
      // candleWidth > candleCount > band > point, at candleRatio 0.6.
      expect(Math.abs(custom.drawn - 10)).toBeLessThan(PATH_TOLERANCE);
      expect(Math.abs(counted.drawn - (0.6 * L) / 5)).toBeLessThan(
        PATH_TOLERANCE,
      );
      expect(Math.abs(band.drawn - (0.6 * L) / 6)).toBeLessThan(PATH_TOLERANCE);
      expect(Math.abs(point.drawn - (0.6 * L) / 5)).toBeLessThan(
        PATH_TOLERANCE,
      );
    } else if (mark.endsWith("BarGroup")) {
      // barWidth sets the bar; barCount splits the slot; band sizes the slot.
      expect(Math.abs(custom.drawn - 10)).toBeLessThan(PATH_TOLERANCE);
      expect(counted.group).toBeCloseTo((0.75 * L) / 6, 9);
      expect(band.group).toBeCloseTo((0.75 * L) / 6, 9);
      expect(point.group).toBeCloseTo((0.75 * L) / 6, 9);
    } else {
      expect(Math.abs(custom.drawn - 10)).toBeLessThan(PATH_TOLERANCE);
      expect(Math.abs(counted.drawn - (0.75 * L) / 5)).toBeLessThan(
        PATH_TOLERANCE,
      );
      expect(Math.abs(band.drawn - band.probe)).toBeLessThan(PATH_TOLERANCE);
      expect(Math.abs(point.drawn - (0.75 * L) / 5)).toBeLessThan(
        PATH_TOLERANCE,
      );
    }
  });
});

// A single datum's band is the whole plot.
describe("band single datum", () => {
  it.each(
    SINGLE_BAR_MARKS.flatMap((mark) =>
      ["categorical n=1", "uniform n=1"].map((id) => [mark, id] as const),
    ),
  )("%s %s", async (mark, id) => {
    const data = BAR_GRID_DATA.find((row) => row.id === id)!.data;
    await fc.assert(
      fc.asyncProperty(paddingArbitrary, async (innerPadding) => {
        const { capture, spans, plot } = await render(mark, data, {
          ...BAND,
          innerPadding,
        });
        const thickness = (1 - innerPadding) * (plot[1] - plot[0]);
        expect(capture.barWidth).toBeCloseTo(thickness, 9);
        const [bar] = allSpans(spans);
        expect(Math.abs(bar!.end - bar!.start - thickness)).toBeLessThan(
          PATH_TOLERANCE,
        );
      }),
      { seed: SEED, numRuns: 10 },
    );
  });
});
