import { describe, expect, it } from "vitest";
import type { AxisTickPosition } from "../../../types";
import {
  getAxisTickExtents,
  getAxisTitleOutset,
  getCartesianAxisLayout,
  getXAxisGeometry,
  getXAxisLabelRotation,
  getXAxisLabelY,
  getXAxisTickSpan,
  getXAxisTitleY,
  getYAxisGeometry,
  clipAxisLabelFitRange,
  getYAxisLabelFitRange,
  getYAxisLabelX,
  getYAxisTextFitMax,
  getYAxisTickSpan,
  getYAxisTitleX,
} from "./getCartesianAxisLayout";

const WINDOW = { xMin: 10, xMax: 410, yMin: 20, yMax: 320 };
const BOUNDS = { left: 50, right: 350, top: 30, bottom: 270 };

const yAxis = (overrides: Partial<Parameters<typeof getYAxisGeometry>[0]>) =>
  getYAxisGeometry({
    side: "left",
    labelPosition: "outset",
    labelOffset: 4,
    hasTicks: true,
    labelWidth: 30,
    titleOutset: 0,
    ...overrides,
  });

const xAxis = (overrides: Partial<Parameters<typeof getXAxisGeometry>[0]>) =>
  getXAxisGeometry({
    side: "bottom",
    labelPosition: "outset",
    labelOffset: 2,
    hasTicks: true,
    labelWidth: 40,
    labelHeight: 12,
    titleOutset: 0,
    ...overrides,
  });

describe("getAxisTitleOutset", () => {
  it("is the title height plus its offset, or 0 without a title", () => {
    expect(
      getAxisTitleOutset({ hasContent: true, height: 14, offset: 4 }),
    ).toBe(18);
    expect(
      getAxisTitleOutset({ hasContent: false, height: 14, offset: 4 }),
    ).toBe(0);
  });
});

describe("getYAxisGeometry", () => {
  it("reserves the widest label and the offset for outset labels", () => {
    expect(yAxis({})).toMatchObject({
      side: "left",
      edge: 0,
      tickOuter: 0,
      tickInner: 0,
      labelColumn: 30,
      labelOutset: 34,
      gutter: 34,
    });
  });

  it("adds the title outset", () => {
    expect(yAxis({ titleOutset: 18 })).toMatchObject({
      labelOutset: 34,
      titleOutset: 18,
      gutter: 52,
    });
  });

  it.each([
    ["inset labels", { labelPosition: "inset" as const }],
    ["no ticks", { hasTicks: false }],
    ["labels with no width", { labelWidth: 0 }],
  ])("reserves only the title for %s", (_, overrides) => {
    expect(yAxis({ ...overrides, titleOutset: 18 })).toMatchObject({
      labelColumn: 0,
      labelOutset: 0,
      gutter: 18,
    });
  });
});

describe("getXAxisGeometry", () => {
  it("reserves the tallest label and the offset on both sides of it", () => {
    expect(xAxis({})).toMatchObject({
      labelColumn: 12,
      labelOutset: 16,
      rotateOffset: 0,
      gutter: 16,
    });
  });

  it("reserves the rotation of the widest outset label", () => {
    const geometry = xAxis({ labelRotate: 30, titleOutset: 10 });
    expect(geometry.rotateOffset).toBeCloseTo(20);
    expect(geometry.gutter).toBeCloseTo(46);
    expect(xAxis({ labelRotate: -30 }).rotateOffset).toBeCloseTo(20);
  });

  it("does not reserve rotation for inset labels", () => {
    expect(
      xAxis({ labelRotate: 30, labelPosition: "inset", titleOutset: 10 }),
    ).toMatchObject({ labelOutset: 0, rotateOffset: 0, gutter: 10 });
  });

  it("reserves nothing for labels without ticks or width", () => {
    expect(xAxis({ hasTicks: false })).toMatchObject({ gutter: 0 });
    expect(xAxis({ labelWidth: 0, labelRotate: 30 })).toMatchObject({
      gutter: 0,
    });
  });

  it("keeps the label offsets when labels have width but no height", () => {
    expect(xAxis({ labelHeight: 0 })).toMatchObject({
      labelColumn: 0,
      labelOutset: 4,
    });
  });
});

describe("getCartesianAxisLayout", () => {
  it("takes the x gutter from the bottom and each y gutter from its side", () => {
    const layout = getCartesianAxisLayout({
      outputWindow: WINDOW,
      x: xAxis({ titleOutset: 10 }),
      y: [yAxis({ titleOutset: 18 }), yAxis({ side: "right", labelWidth: 20 })],
    });

    expect(layout.xRange).toEqual([10 + 52, 410 - 24]);
    expect(layout.yRange).toEqual([20, 320 - 26]);
    expect(layout.outsets).toEqual({ left: 52, right: 24, top: 0, bottom: 26 });
  });

  it("takes the x gutter from the top for a top axis", () => {
    const layout = getCartesianAxisLayout({
      outputWindow: WINDOW,
      x: xAxis({ side: "top", labelRotate: 90 }),
      y: [],
    });

    expect(layout.yRange).toEqual([20 + 40 + 16, 320]);
    expect(layout.xRange).toEqual([10, 410]);
  });

  it("adds the gutters of several y axes on the same side", () => {
    const layout = getCartesianAxisLayout({
      outputWindow: WINDOW,
      x: xAxis({ hasTicks: false }),
      y: [yAxis({}), yAxis({ labelWidth: 10, titleOutset: 5 })],
    });

    expect(layout.outsets.left).toBe(34 + 19);
    expect(layout.yRange).toEqual([20, 320]);
  });

  it("stacks y axes on the same side, the first innermost", () => {
    const layout = getCartesianAxisLayout({
      outputWindow: WINDOW,
      x: xAxis({ hasTicks: false }),
      y: [
        yAxis({}),
        yAxis({ side: "right", labelWidth: 20 }),
        yAxis({ labelWidth: 10, titleOutset: 5 }),
        yAxis({ side: "right", labelWidth: 6 }),
        yAxis({ labelWidth: 12 }),
      ],
    });

    expect(layout.y.map(({ edge }) => edge)).toEqual([0, 0, 34, 24, 34 + 19]);
    expect(layout.outsets).toMatchObject({
      left: 34 + 19 + 16,
      right: 24 + 10,
    });
  });

  it("places a stacked axis's labels and title beyond the inner axis", () => {
    const [inner, outer] = getCartesianAxisLayout({
      outputWindow: WINDOW,
      x: xAxis({ hasTicks: false }),
      y: [yAxis({ titleOutset: 18 }), yAxis({ labelWidth: 10 })],
    }).y;

    expect(
      getYAxisLabelX({ geometry: outer!, chartBounds: BOUNDS, labelWidth: 10 }),
    ).toBe(50 - inner!.gutter - 10 - 4);
    expect(
      getYAxisTitleX({ geometry: outer!, chartBounds: BOUNDS, titleOffset: 4 }),
    ).toBe(50 - 52 - 14 - 4);
  });
});

describe("getYAxisLabelX", () => {
  it.each([
    ["left", "outset", 50 - 30 - 4],
    ["left", "inset", 50 + 4],
    ["right", "outset", 350 + 4],
    ["right", "inset", 350 - 30 - 4],
  ] as const)("places %s %s labels", (side, labelPosition, expected) => {
    expect(
      getYAxisLabelX({
        geometry: yAxis({ side, labelPosition }),
        chartBounds: BOUNDS,
        labelWidth: 30,
      }),
    ).toBe(expected);
  });

  it("right-aligns narrower outset labels in the column on the left", () => {
    const geometry = yAxis({});
    expect(
      getYAxisLabelX({ geometry, chartBounds: BOUNDS, labelWidth: 10 }) + 10,
    ).toBe(
      getYAxisLabelX({ geometry, chartBounds: BOUNDS, labelWidth: 30 }) + 30,
    );
  });
});

describe("getYAxisTitleX", () => {
  it("places the title beyond the label column", () => {
    expect(
      getYAxisTitleX({
        geometry: yAxis({}),
        chartBounds: BOUNDS,
        titleOffset: 4,
      }),
    ).toBe(50 - 34 - 4);
    expect(
      getYAxisTitleX({
        geometry: yAxis({ side: "right", labelPosition: "inset" }),
        chartBounds: BOUNDS,
        titleOffset: 4,
      }),
    ).toBe(350 + 4);
  });
});

describe("getYAxisLabelFitRange", () => {
  const inRange = (
    { min, max, inclusive }: ReturnType<typeof getYAxisLabelFitRange>,
    at: number,
  ) => {
    const minInclusive =
      typeof inclusive === "boolean" ? inclusive : inclusive.min;
    const maxInclusive =
      typeof inclusive === "boolean" ? inclusive : inclusive.max;
    return (
      (minInclusive ? at >= min : at > min) &&
      (maxInclusive ? at <= max : at < max)
    );
  };
  const ticks = Array.from({ length: 301 }, (_, index) => index);

  it("keeps a custom label's box inside the plot, like canFitContent", () => {
    const height = 20;
    const range = getYAxisLabelFitRange({
      kind: "custom",
      height,
      fits: true,
      chartBounds: BOUNDS,
    });

    expect(range).toEqual({ min: 40, max: 260, inclusive: true });
    for (const tick of ticks) {
      const top = tick - height / 2;
      const canFitContent = top >= BOUNDS.top && top + height <= BOUNDS.bottom;
      expect(inRange(range, tick)).toBe(canFitContent);
    }
  });

  it("is empty for a custom label taller than the plot", () => {
    const range = getYAxisLabelFitRange({
      kind: "custom",
      height: 300,
      fits: true,
      chartBounds: BOUNDS,
    });
    expect(ticks.some((tick) => inRange(range, tick))).toBe(false);
  });

  it("shows a custom label that did not fit while its tick is in the plot", () => {
    const range = getYAxisLabelFitRange({
      kind: "custom",
      height: 20,
      fits: false,
      chartBounds: BOUNDS,
    });

    expect(range).toEqual({ min: 30, max: 270, inclusive: true });
    for (const tick of ticks) {
      expect(inRange(range, tick)).toBe(
        tick >= BOUNDS.top && tick <= BOUNDS.bottom,
      );
    }
  });

  it("narrows a fit range to the plot, keeping the plot edges", () => {
    const plot = { min: BOUNDS.top, max: BOUNDS.bottom };
    const text = { min: 8, max: 252, inclusive: false };
    const clipped = clipAxisLabelFitRange(text, plot);

    expect(clipped).toEqual({
      min: 30,
      max: 252,
      inclusive: { min: true, max: false },
    });
    for (const tick of ticks) {
      expect(inRange(clipped, tick)).toBe(
        inRange(text, tick) && tick >= plot.min && tick <= plot.max,
      );
    }
    const wide = { min: 0, max: 300, inclusive: false };
    expect(clipAxisLabelFitRange(wide, plot)).toEqual({
      min: 30,
      max: 270,
      inclusive: { min: true, max: true },
    });
    const edge = { min: 30, max: 270, inclusive: false };
    expect(clipAxisLabelFitRange(edge, plot)).toEqual({
      min: 30,
      max: 270,
      inclusive: { min: false, max: false },
    });
  });

  it("keeps a built-in label's baselines strictly between min and max", () => {
    const label = { baselineOffset: 4, lineCount: 2, lineHeight: 14 };
    const range = getYAxisLabelFitRange({
      kind: "text",
      ...label,
      min: 12,
      max: 270,
    });

    expect(range).toEqual({ min: 8, max: 252, inclusive: false });
    for (const tick of ticks) {
      const firstBaseline = tick + label.baselineOffset;
      const lastBaseline =
        firstBaseline + (label.lineCount - 1) * label.lineHeight;
      expect(inRange(range, tick)).toBe(
        firstBaseline > 12 && lastBaseline < 270,
      );
    }
  });

  describe("getYAxisTextFitMax", () => {
    // Under a static viewport.y the y domain reaches past the plot: its
    // bottom sits at 400 here, below the plot bottom (270).
    const label = { baselineOffset: 4, lineCount: 2, lineHeight: 14 };
    const fontSize = 12;

    it("keeps the domain bottom without a viewport", () => {
      expect(
        getYAxisTextFitMax({
          domainBottom: 400,
          plotBottom: BOUNDS.bottom,
          staticViewport: false,
        }),
      ).toBe(400);
    });

    it.each([true, false])(
      "shows the static chart's labels at identity under viewport.y (clipped %s)",
      (clipped) => {
        const text = getYAxisLabelFitRange({
          kind: "text",
          ...label,
          min: fontSize,
          max: getYAxisTextFitMax({
            domainBottom: 400,
            plotBottom: BOUNDS.bottom,
            staticViewport: true,
          }),
        });
        const range = clipped
          ? clipAxisLabelFitRange(text, {
              min: BOUNDS.top,
              max: BOUNDS.bottom,
            })
          : text;
        for (const tick of ticks) {
          const firstBaseline = tick + label.baselineOffset;
          const lastBaseline =
            firstBaseline + (label.lineCount - 1) * label.lineHeight;
          // YAxis's static rule (`canFitLabelContent`), for ticks inside
          // the plot: the window ticks never fall outside it.
          if (tick < BOUNDS.top || tick > BOUNDS.bottom) continue;
          expect(inRange(range, tick), `tick ${tick}`).toBe(
            firstBaseline > fontSize && lastBaseline < BOUNDS.bottom,
          );
        }
      },
    );
  });
});

describe("getXAxisLabelY", () => {
  const place = (
    side: "top" | "bottom",
    labelPosition: "inset" | "outset",
    labelHeight = 12,
  ) =>
    getXAxisLabelY({
      geometry: xAxis({ side, labelPosition }),
      plotTop: 30,
      plotBottom: 270,
      chartBottom: 270,
      labelHeight,
      fontSize: 12,
    });

  it("hangs bottom outset labels below the plot", () => {
    expect(place("bottom", "outset")).toEqual({ baselineY: 284, topY: 272 });
  });

  it("sits bottom inset labels on the plot bottom", () => {
    expect(place("bottom", "inset")).toEqual({ baselineY: 268, topY: 256 });
    expect(place("bottom", "inset", 24)).toEqual({
      baselineY: 256,
      topY: 244,
    });
  });

  it("sits top outset labels on the plot top", () => {
    expect(place("top", "outset")).toEqual({ baselineY: 28, topY: 16 });
  });

  it("hangs top inset labels below the plot top", () => {
    expect(place("top", "inset")).toEqual({ baselineY: 44, topY: 32 });
  });
});

describe("getXAxisTitleY", () => {
  const titleLayout = { offset: 4, fontSize: 12, height: 12 };

  it("places a bottom title below the labels", () => {
    expect(
      getXAxisTitleY({
        geometry: xAxis({}),
        chartBounds: BOUNDS,
        titleLayout,
      }),
    ).toBe(270 + 16 + 4 + 12);
  });

  it("places a top title above the labels", () => {
    expect(
      getXAxisTitleY({
        geometry: xAxis({ side: "top" }),
        chartBounds: BOUNDS,
        titleLayout: { ...titleLayout, height: 24 },
      }),
    ).toBe(30 - 16 - 4 - 12);
  });
});

describe("getAxisTickExtents", () => {
  it.each([
    ["outset", 6, 0],
    ["inset", 0, 6],
    ["cross", 3, 3],
  ] as const)(
    "splits a %s tick across the axis line",
    (tickPosition, outer, inner) => {
      expect(getAxisTickExtents({ tickLength: 6, tickPosition })).toEqual({
        tickOuter: outer,
        tickInner: inner,
      });
    },
  );

  it("defaults to outset", () => {
    expect(getAxisTickExtents({ tickLength: 6 })).toEqual({
      tickOuter: 6,
      tickInner: 0,
    });
  });

  it.each([undefined, 0, -4, NaN, Infinity])(
    "draws no ticks for tickLength %s",
    (tickLength) => {
      expect(getAxisTickExtents({ tickLength })).toEqual({
        tickOuter: 0,
        tickInner: 0,
      });
    },
  );
});

describe("tick reservation", () => {
  it("reserves outset ticks and moves outset y labels out by them", () => {
    const geometry = yAxis({ tickLength: 6, titleOutset: 18 });
    expect(geometry).toMatchObject({ tickOuter: 6, gutter: 6 + 34 + 18 });
    expect(
      getYAxisLabelX({ geometry, chartBounds: BOUNDS, labelWidth: 30 }),
    ).toBe(50 - 6 - 30 - 4);
    expect(
      getYAxisTitleX({ geometry, chartBounds: BOUNDS, titleOffset: 4 }),
    ).toBe(50 - 6 - 34 - 4);
  });

  it("reserves ticks on an axis with no labels", () => {
    expect(
      yAxis({ tickLength: 6, labelWidth: 0, titleOutset: 18 }),
    ).toMatchObject({ labelOutset: 0, gutter: 6 + 18 });
    expect(xAxis({ tickLength: 6, labelWidth: 0 })).toMatchObject({
      labelOutset: 0,
      gutter: 6,
    });
  });

  it("reserves nothing for an axis without ticks", () => {
    expect(yAxis({ tickLength: 6, hasTicks: false })).toMatchObject({
      tickOuter: 0,
      tickInner: 0,
      gutter: 0,
    });
  });

  it("moves inset labels in by inset ticks, reserving nothing", () => {
    const geometry = yAxis({
      tickLength: 6,
      tickPosition: "inset",
      labelPosition: "inset",
    });
    expect(geometry.gutter).toBe(0);
    expect(
      getYAxisLabelX({ geometry, chartBounds: BOUNDS, labelWidth: 30 }),
    ).toBe(50 + 6 + 4);
  });

  it("adds outset x ticks to the x gutter and the plot range", () => {
    const geometry = xAxis({ tickLength: 6, labelRotate: 30 });
    expect(geometry.gutter).toBeCloseTo(6 + 16 + 20);
    expect(
      getCartesianAxisLayout({
        outputWindow: WINDOW,
        x: xAxis({ tickLength: 6 }),
        y: [yAxis({ tickLength: 4 })],
      }),
    ).toMatchObject({ xRange: [10 + 4 + 34, 410], yRange: [20, 320 - 22] });
  });

  it("hangs bottom outset x labels below outset ticks", () => {
    expect(
      getXAxisLabelY({
        geometry: xAxis({ tickLength: 6, tickPosition: "cross" }),
        plotTop: 30,
        plotBottom: 270,
        chartBottom: 270,
        labelHeight: 12,
        fontSize: 12,
      }),
    ).toEqual({ baselineY: 270 + 3 + 2 + 12, topY: 270 + 3 + 2 });
  });
});

describe("fixed label column (labelWidth)", () => {
  it("reserves labelWidth instead of the widest label", () => {
    expect(
      yAxis({ labelWidth: 30, fixedLabelWidth: 48, tickLength: 6 }),
    ).toMatchObject({ labelColumn: 48, labelOutset: 52, gutter: 6 + 52 });
    expect(yAxis({ labelWidth: 80, fixedLabelWidth: 48 })).toMatchObject({
      labelColumn: 48,
      gutter: 52,
    });
  });

  it("reserves the column and ticks with no ticks or labels", () => {
    const reserved = { labelColumn: 48, tickOuter: 6, gutter: 6 + 52 + 18 };
    expect(
      yAxis({
        hasTicks: false,
        labelWidth: 0,
        fixedLabelWidth: 48,
        tickLength: 6,
        titleOutset: 18,
      }),
    ).toMatchObject(reserved);
    expect(
      yAxis({
        labelWidth: 0,
        fixedLabelWidth: 48,
        tickLength: 6,
        titleOutset: 18,
      }),
    ).toMatchObject(reserved);
  });

  it("aligns plots whose labels differ", () => {
    const plotX = (labelWidth: number, hasTicks = true) =>
      getCartesianAxisLayout({
        outputWindow: WINDOW,
        x: xAxis({ hasTicks: false }),
        y: [
          yAxis({ labelWidth, hasTicks, fixedLabelWidth: 60, tickLength: 4 }),
          yAxis({
            side: "right",
            labelWidth,
            hasTicks,
            fixedLabelWidth: 24,
          }),
        ],
      }).xRange;
    expect(plotX(12)).toEqual([10 + 4 + 64, 410 - 28]);
    expect(plotX(58)).toEqual(plotX(12));
    expect(plotX(0, false)).toEqual(plotX(12));
  });

  it("aligns labels to the plot and overflows away from it", () => {
    const left = yAxis({ fixedLabelWidth: 48, tickLength: 6 });
    const right = yAxis({ side: "right", fixedLabelWidth: 48, tickLength: 6 });
    for (const labelWidth of [20, 48, 90]) {
      expect(
        getYAxisLabelX({ geometry: left, chartBounds: BOUNDS, labelWidth }) +
          labelWidth,
      ).toBe(50 - 6 - 4);
      expect(
        getYAxisLabelX({ geometry: right, chartBounds: BOUNDS, labelWidth }),
      ).toBe(350 + 6 + 4);
    }
    expect(
      getYAxisTitleX({ geometry: left, chartBounds: BOUNDS, titleOffset: 2 }),
    ).toBe(50 - 6 - 52 - 2);
  });

  it("has no effect on inset labels", () => {
    expect(
      yAxis({ labelPosition: "inset", fixedLabelWidth: 48, tickLength: 6 }),
    ).toEqual(yAxis({ labelPosition: "inset", tickLength: 6 }));
  });

  it.each([-1, NaN, Infinity])("ignores labelWidth %s", (fixedLabelWidth) => {
    expect(yAxis({ fixedLabelWidth })).toEqual(yAxis({}));
  });
});

describe("tick spans", () => {
  it.each([
    ["left", "outset", { start: 44, end: 50 }],
    ["left", "inset", { start: 50, end: 56 }],
    ["left", "cross", { start: 47, end: 53 }],
    ["right", "outset", { start: 350, end: 356 }],
    ["right", "inset", { start: 344, end: 350 }],
  ] as const)(
    "runs a %s %s y tick across the axis line",
    (side, tickPosition, span) => {
      expect(
        getYAxisTickSpan({
          geometry: yAxis({ side, tickLength: 6, tickPosition }),
          chartBounds: BOUNDS,
        }),
      ).toEqual(span);
    },
  );

  it("starts a stacked axis's ticks at its edge", () => {
    expect(
      getYAxisTickSpan({
        geometry: yAxis({ tickLength: 6, edge: 40 }),
        chartBounds: BOUNDS,
      }),
    ).toEqual({ start: 4, end: 10 });
  });

  it.each([
    ["bottom", "outset", { start: 270, end: 276 }],
    ["bottom", "inset", { start: 264, end: 270 }],
    ["top", "outset", { start: 24, end: 30 }],
    ["top", "cross", { start: 27, end: 33 }],
  ] as const)(
    "runs a %s %s x tick across the axis line",
    (side, tickPosition, span) => {
      expect(
        getXAxisTickSpan({
          geometry: xAxis({ side, tickLength: 6, tickPosition }),
          chartBounds: BOUNDS,
        }),
      ).toEqual(span);
    },
  );
});

describe("getXAxisLabelRotation", () => {
  const rotate = (
    side: "top" | "bottom",
    labelPosition: "inset" | "outset",
    labelRotate?: number,
  ) =>
    getXAxisLabelRotation({
      side,
      labelPosition,
      labelRotate,
      labelCenterX: 100,
      baselineY: 200,
      labelWidth: 40,
      fontSize: 12,
    });

  it("does not rotate without an angle", () => {
    expect(rotate("bottom", "outset")).toEqual({ rotateOffset: 0 });
  });

  it.each([
    ["bottom", "outset", 200, 1],
    ["bottom", "inset", 200, -1],
    ["top", "inset", 197, 1],
    ["top", "outset", 197, -1],
  ] as const)(
    "turns %s %s labels about the baseline",
    (side, position, y, sign) => {
      const { origin, rotateOffset } = rotate(side, position, 30);
      expect(origin).toEqual({ x: 100, y });
      expect(rotateOffset).toBeCloseTo(sign * 10);
    },
  );
});

/**
 * For every side, label position, tick position, rotation and number of
 * axes, no label box crosses a tick segment of its own axis, and no outset
 * tick or outset label box enters the plot rectangle. y labels and ticks
 * are kept apart across the axis (x), x labels and ticks across theirs (y).
 */
describe("labels clear their ticks and outset parts clear the plot", () => {
  const TICK_POSITIONS: AxisTickPosition[] = ["outset", "inset", "cross"];
  const LABEL_POSITIONS = ["outset", "inset"] as const;
  const overlaps = (a: [number, number], b: [number, number]) =>
    Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-9;
  const EPSILON = 1e-9;

  it("holds for y axes, stacked or not", () => {
    for (const tickPosition of TICK_POSITIONS) {
      for (const labelPosition of LABEL_POSITIONS) {
        for (const tickLength of [0, 5, 12]) {
          for (const [labelOffset, fixedLabelWidth] of [
            [0, undefined],
            [4, undefined],
            [4, 16],
          ] as const) {
            for (const sides of [
              ["left"],
              ["right"],
              ["left", "left", "right"],
              ["right", "left", "right", "left"],
            ] as const) {
              const layout = getCartesianAxisLayout({
                outputWindow: WINDOW,
                x: xAxis({ hasTicks: false }),
                y: sides.map((side, index) =>
                  yAxis({
                    side,
                    labelPosition,
                    labelOffset,
                    labelWidth: 20 + index * 7,
                    fixedLabelWidth,
                    tickLength,
                    tickPosition,
                    titleOutset: index * 3,
                  }),
                ),
              });
              const chartBounds = {
                left: layout.xRange[0],
                right: layout.xRange[1],
                top: layout.yRange[0],
                bottom: layout.yRange[1],
              };
              for (const geometry of layout.y) {
                const tick = getYAxisTickSpan({ geometry, chartBounds });
                // The last width overflows the column, away from the plot.
                for (const labelWidth of [
                  1,
                  10,
                  geometry.labelColumn,
                  geometry.labelColumn + 25,
                ]) {
                  const x = getYAxisLabelX({
                    geometry,
                    chartBounds,
                    labelWidth,
                  });
                  const label: [number, number] = [x, x + labelWidth];
                  expect(overlaps(label, [tick.start, tick.end])).toBe(false);
                  if (labelPosition === "outset") {
                    expect(
                      geometry.side === "left"
                        ? label[1] <= chartBounds.left + EPSILON
                        : label[0] >= chartBounds.right - EPSILON,
                    ).toBe(true);
                  }
                }
                if (tickPosition === "outset") {
                  expect(
                    geometry.side === "left"
                      ? tick.end <= chartBounds.left
                      : tick.start >= chartBounds.right,
                  ).toBe(true);
                }
              }
            }
          }
        }
      }
    }
  });

  it("keeps x labels clear of the x title, rotated or not", () => {
    const fontSize = 12;
    for (const side of ["bottom", "top"] as const) {
      for (const tickPosition of TICK_POSITIONS) {
        for (const tickLength of [0, 5]) {
          for (const labelRotate of [-90, -45, 0, 30, 45, 90]) {
            for (const [labelWidth, labelHeight] of [
              [40, 12],
              [80, 30],
            ] as const) {
              for (const titleHeight of [12, 24]) {
                const titleLayout = {
                  hasContent: true,
                  offset: 4,
                  fontSize,
                  height: titleHeight,
                };
                const geometry = xAxis({
                  side,
                  labelRotate,
                  labelWidth,
                  labelHeight,
                  tickLength,
                  tickPosition,
                  titleOutset: getAxisTitleOutset(titleLayout),
                });
                const layout = getCartesianAxisLayout({
                  outputWindow: WINDOW,
                  x: geometry,
                  y: [],
                });
                const chartBounds = {
                  left: layout.xRange[0],
                  right: layout.xRange[1],
                  top: layout.yRange[0],
                  bottom: layout.yRange[1],
                };
                const { baselineY, topY } = getXAxisLabelY({
                  geometry,
                  plotTop: chartBounds.top,
                  plotBottom: chartBounds.bottom,
                  chartBottom: chartBounds.bottom,
                  labelHeight,
                  fontSize,
                });
                const labelCenterX = 200;
                const { origin, rotateOffset } = getXAxisLabelRotation({
                  side,
                  labelPosition: "outset",
                  labelRotate,
                  labelCenterX,
                  baselineY,
                  labelWidth,
                  fontSize,
                });
                const angle = (Math.PI / 180) * labelRotate;
                const corners = [
                  [labelCenterX - labelWidth / 2, topY],
                  [labelCenterX + labelWidth / 2, topY],
                  [labelCenterX - labelWidth / 2, topY + labelHeight],
                  [labelCenterX + labelWidth / 2, topY + labelHeight],
                ].map(([x, y]) => {
                  if (!origin) return y!;
                  const dx = x! - origin.x;
                  const dy = y! - origin.y;
                  return (
                    origin.y +
                    dx * Math.sin(angle) +
                    dy * Math.cos(angle) +
                    rotateOffset
                  );
                });
                const label: [number, number] = [
                  Math.min(...corners),
                  Math.max(...corners),
                ];
                const titleY = getXAxisTitleY({
                  geometry,
                  chartBounds,
                  titleLayout,
                });
                const title: [number, number] = [
                  titleY - fontSize,
                  titleY - fontSize + titleHeight,
                ];
                expect(overlaps(label, title)).toBe(false);
              }
            }
          }
        }
      }
    }
  });

  it("holds for x axes, rotated or not", () => {
    const fontSize = 12;
    for (const side of ["bottom", "top"] as const) {
      for (const tickPosition of TICK_POSITIONS) {
        for (const labelPosition of LABEL_POSITIONS) {
          for (const tickLength of [0, 5, 12]) {
            for (const labelRotate of [-90, -60, -30, 0, 15, 45, 90]) {
              for (const [labelWidth, labelHeight] of [
                [40, 12],
                [80, 30],
              ] as const) {
                const geometry = xAxis({
                  side,
                  labelPosition,
                  labelRotate,
                  labelWidth,
                  labelHeight,
                  tickLength,
                  tickPosition,
                });
                const layout = getCartesianAxisLayout({
                  outputWindow: WINDOW,
                  x: geometry,
                  y: [],
                });
                const chartBounds = {
                  left: layout.xRange[0],
                  right: layout.xRange[1],
                  top: layout.yRange[0],
                  bottom: layout.yRange[1],
                };
                const { baselineY, topY } = getXAxisLabelY({
                  geometry,
                  plotTop: chartBounds.top,
                  plotBottom: chartBounds.bottom,
                  chartBottom: chartBounds.bottom,
                  labelHeight,
                  fontSize,
                });
                const labelCenterX = 200;
                const { origin, rotateOffset } = getXAxisLabelRotation({
                  side,
                  labelPosition,
                  labelRotate,
                  labelCenterX,
                  baselineY,
                  labelWidth,
                  fontSize,
                });
                // The label box, rotated about its origin and moved by
                // rotateOffset, as XAxis draws it.
                const angle = (Math.PI / 180) * labelRotate;
                const corners = [
                  [labelCenterX - labelWidth / 2, topY],
                  [labelCenterX + labelWidth / 2, topY],
                  [labelCenterX - labelWidth / 2, topY + labelHeight],
                  [labelCenterX + labelWidth / 2, topY + labelHeight],
                ].map(([x, y]) => {
                  if (!origin) return y!;
                  const dx = x! - origin.x;
                  const dy = y! - origin.y;
                  return (
                    origin.y +
                    dx * Math.sin(angle) +
                    dy * Math.cos(angle) +
                    rotateOffset
                  );
                });
                const label: [number, number] = [
                  Math.min(...corners),
                  Math.max(...corners),
                ];
                const tick = getXAxisTickSpan({ geometry, chartBounds });
                expect(overlaps(label, [tick.start, tick.end])).toBe(false);
                if (labelPosition === "outset") {
                  expect(
                    side === "bottom"
                      ? label[0] >= chartBounds.bottom - EPSILON
                      : label[1] <= chartBounds.top + EPSILON,
                  ).toBe(true);
                }
                if (tickPosition === "outset") {
                  expect(
                    side === "bottom"
                      ? tick.start >= chartBounds.bottom
                      : tick.end <= chartBounds.top,
                  ).toBe(true);
                }
              }
            }
          }
        }
      }
    }
  });
});
