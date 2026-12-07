import { scaleLinear, scaleLog } from "d3-scale";
import { describe, expect, it } from "vitest";
import {
  getViewportConstraints,
  getViewportDuration,
  getViewportWindow,
} from "./viewportConstraints";
import {
  createViewportModel,
  reduceChartViewport,
  type ViewportEvent,
} from "./reduceChartViewport";
import { UNCONSTRAINED, type ViewportLayout } from "./viewportMath";

// The plot spans x 50..450 and y 20..320 on the canvas.
const layout: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
const xLinear = scaleLinear([0, 100], [50, 450]);
const xLog = scaleLog([1, 1000], [50, 450]);
// y grows upwards: the domain's start is at the bottom of the plot.
const yLinear = scaleLinear([0, 30], [320, 20]);

const none = () => [];
const convert = (
  config: Parameters<typeof getViewportConstraints>[0]["config"],
  overrides: Partial<Parameters<typeof getViewportConstraints>[0]> = {},
) =>
  getViewportConstraints({
    config,
    layout,
    xScale: xLinear,
    yScale: yLinear,
    xPositions: none,
    yPositions: none,
    ...overrides,
  });

describe("getViewportConstraints", () => {
  it("is unconstrained without bounds or zoom", () => {
    expect(convert(undefined)).toBe(UNCONSTRAINED);
    expect(convert({})).toBe(UNCONSTRAINED);
  });

  it("converts linear data-unit bounds into plot fractions", () => {
    const { x, y } = convert({ bounds: { x: [-50, 150], y: [0, 45] } });
    expect(x.bounds).toEqual([-0.5, 1.5]);
    // y fractions run top to bottom, so the range comes back sorted.
    expect(y.bounds![0]).toBeCloseTo(-0.5, 12);
    expect(y.bounds![1]).toBeCloseTo(1, 12);
  });

  it("converts log-scale bounds through the scale, not linearly", () => {
    const { x } = convert({ bounds: { x: [1, 10000] } }, { xScale: xLog });
    expect(x.bounds![0]).toBeCloseTo(0, 12);
    expect(x.bounds![1]).toBeCloseTo(4 / 3, 12);
  });

  it("leaves an axis unbounded when the scale cannot place a bound", () => {
    const { x } = convert({ bounds: { x: [0, 100] } }, { xScale: xLog });
    expect(x.bounds).toBeNull();
  });

  it('bounds "data" to the extent of the plotted points', () => {
    const { x, y } = convert(
      { bounds: { x: "data", y: "data" } },
      {
        xPositions: () => [10, 490, 250, Number.NaN],
        yPositions: () => [170, 80, 380],
      },
    );
    expect(x.bounds![0]).toBeCloseTo(-0.1, 12);
    expect(x.bounds![1]).toBeCloseTo(1.1, 12);
    expect(y.bounds).toEqual([0, 1.2]);
  });

  it("never bounds tighter than the unzoomed plot", () => {
    // Bounds inside the plot: a wider domain, or uneven domainPadding.
    const { x, y } = convert(
      { bounds: { x: "data", y: [10, 20] } },
      { xPositions: () => [90, 450] },
    );
    expect(x.bounds).toEqual([0, 1]);
    expect(y.bounds).toEqual([0, 1]);
    // One side past the plot: that side keeps the data edge.
    expect(
      convert({ bounds: { x: "data" } }, { xPositions: () => [-50, 410] }).x
        .bounds,
    ).toEqual([-0.25, 1]);
  });

  it('reads "data" positions only when asked', () => {
    let reads = 0;
    convert(
      { bounds: { y: [0, 30] } },
      {
        xPositions: () => {
          reads += 1;
          return [];
        },
      },
    );
    expect(reads).toBe(0);
  });

  it('leaves "data" unbounded without any finite position', () => {
    expect(convert({ bounds: { x: "data" } }).x.bounds).toBeNull();
  });

  it("converts zoom scale factors into span limits", () => {
    const { x, y } = convert({
      zoom: { x: { min: 0.5, max: 4 }, y: { max: 2 } },
    });
    expect(x).toEqual({ bounds: null, minSpan: 0.25, maxSpan: 2 });
    expect(y).toEqual({ bounds: null, minSpan: 0.5, maxSpan: Infinity });
  });

  it.each([0, -1, Number.NaN, Infinity])(
    "ignores a zoom limit of %s",
    (limit) => {
      const { x } = convert({ zoom: { x: { min: limit, max: limit } } });
      expect(x).toEqual({ bounds: null, minSpan: 0, maxSpan: Infinity });
    },
  );

  it("is unconstrained until the plot is measured", () => {
    const { x } = convert(
      { bounds: { x: [0, 100] }, zoom: { x: { max: 4 } } },
      { layout: { left: 0, top: 0, width: 0, height: 0 } },
    );
    expect(x).toEqual({ bounds: null, minSpan: 0, maxSpan: Infinity });
  });

  it("re-constrains a window the new limits exclude", () => {
    // Zoomed to 5x on x, then limited to 2x: the span grows about its centre.
    const events: ViewportEvent[] = [
      { type: "SET_WINDOW", window: { x: [0.4, 0.6], y: [0, 1] } },
      {
        type: "CONSTRAINTS",
        ...convert({ bounds: { x: [0, 100] }, zoom: { x: { max: 2 } } }),
      },
    ];
    const model = events.reduce(
      (current, event) => reduceChartViewport(current, event),
      createViewportModel(layout),
    );
    expect(model.window.x[0]).toBeCloseTo(0.25, 12);
    expect(model.window.x[1]).toBeCloseTo(0.75, 12);
  });

  const reduceAll = (
    events: Parameters<typeof reduceChartViewport>[1][],
    model = createViewportModel(layout),
  ) => events.reduce(reduceChartViewport, model);

  it('leaves the unzoomed chart in place with "data" bounds inside the plot', () => {
    // The data covers 0.1..1 of the plot: a wider domain on one side.
    const model = reduceAll([
      {
        type: "CONSTRAINTS",
        ...convert({ bounds: { x: "data" } }, { xPositions: () => [90, 450] }),
      },
    ]);
    expect(model.window.x).toEqual([0, 1]);
  });

  it("stops a pan at the further of the data edge and the plot edge", () => {
    const zoomed = reduceAll([
      {
        type: "CONSTRAINTS",
        ...convert({ bounds: { x: "data" } }, { xPositions: () => [-50, 410] }),
      },
      { type: "SET_WINDOW", window: { x: [0.25, 0.75], y: [0, 1] } },
    ]);
    const dims = { x: true, y: true };
    // The data reaches past the plot's start: the pan stops at the data.
    const right = reduceAll(
      [{ type: "PAN_CHANGE", dx: 1000, dy: 0, dims }],
      zoomed,
    );
    expect(right.window.x).toEqual([-0.25, 0.25]);
    // The data ends inside the plot (0.9): the pan stops at the plot's end.
    const left = reduceAll(
      [{ type: "PAN_CHANGE", dx: -1000, dy: 0, dims }],
      zoomed,
    );
    expect(left.window.x).toEqual([0.5, 1]);
  });

  // Band layout: "data" widens by half a band
  // step on the category axis, so the end bands pan fully into view.
  it('widens "data" bounds by the given pad on each side', () => {
    const { x, y } = convert(
      { bounds: { x: "data", y: "data" } },
      {
        xPositions: () => [-50, 410],
        yPositions: () => [-10, 350],
        xDataPad: 25,
        yDataPad: 15,
      },
    );
    expect(x.bounds).toEqual([-0.3125, 1]);
    expect(y.bounds).toEqual([-0.15, 1.15]);
    // A range bound is in data units: no pad.
    expect(
      convert({ bounds: { x: [0, 100] } }, { xDataPad: 25 }).x.bounds,
    ).toEqual([0, 1]);
  });

  it('pans a band chart to its "data" bound with the first band whole', () => {
    // Twelve categories in bands, a static viewport on the middle half.
    const band = scaleLinear([2.5, 8.5], [50, 450]);
    const step = band(1) - band(0);
    const ox = Array.from({ length: 12 }, (_, i) => band(i));
    const zoomed = reduceAll([
      {
        type: "CONSTRAINTS",
        ...convert(
          { bounds: { x: "data" } },
          { xScale: band, xPositions: () => ox, xDataPad: step / 2 },
        ),
      },
    ]);
    const dims = { x: true, y: true };
    const start = reduceAll(
      [{ type: "PAN_CHANGE", dx: 10_000, dy: 0, dims }],
      zoomed,
    );
    const end = reduceAll(
      [{ type: "PAN_CHANGE", dx: -10_000, dy: 0, dims }],
      zoomed,
    );
    expect(start.window.x[0]).toBeCloseTo((band(-0.5) - 50) / 400, 12);
    expect(end.window.x[1]).toBeCloseTo((band(11.5) - 50) / 400, 12);
  });
});

describe("getViewportWindow", () => {
  const window = (
    value: Parameters<typeof getViewportWindow>[0]["window"],
    overrides: Partial<Parameters<typeof getViewportWindow>[0]> = {},
  ) =>
    getViewportWindow({
      window: value,
      layout,
      xScale: xLinear,
      yScale: yLinear,
      ...overrides,
    });

  it("converts data units into plot fractions as bounds do", () => {
    expect(window({ x: [25, 75], y: [0, 15] })).toEqual({
      x: [0.25, 0.75],
      // y grows upwards, so 15 is at the middle and 0 at the bottom.
      y: [0.5, 1],
    });
  });

  it("leaves an omitted axis out, so the viewport keeps it", () => {
    expect(window({ x: [0, 50] })).toEqual({ x: [0, 0.5] });
    expect(window({ y: [15, 30] })).toEqual({ y: [0, 0.5] });
    expect(window({})).toEqual({});
  });

  it("takes dates on x as epoch milliseconds", () => {
    const xTime = scaleLinear([0, 1000], [50, 450]);
    expect(
      window({ x: [new Date(250), new Date(500)] }, { xScale: xTime }),
    ).toEqual({ x: [0.25, 0.5] });
  });

  it("goes through a log scale", () => {
    expect(window({ x: [10, 100] }, { xScale: xLog })?.x?.[0]).toBeCloseTo(
      1 / 3,
      12,
    );
  });

  it("returns null for a reversed, empty or non-finite window", () => {
    expect(window({ x: [75, 25] })).toBeNull();
    expect(window({ x: [25, 25] })).toBeNull();
    expect(window({ y: [0, Number.NaN] })).toBeNull();
    expect(window({ x: [0, Infinity] })).toBeNull();
    // A log scale cannot place 0.
    expect(window({ x: [0, 100] }, { xScale: xLog })).toBeNull();
  });

  it("returns null before the plot is laid out", () => {
    expect(
      window(
        { x: [25, 75] },
        { layout: { left: 0, top: 0, width: 0, height: 0 } },
      ),
    ).toBeNull();
  });
});

describe("getViewportDuration", () => {
  it("is 0 without animate, 300 ms for true, else the duration", () => {
    expect(getViewportDuration()).toBe(0);
    expect(getViewportDuration({ animate: false })).toBe(0);
    expect(getViewportDuration({ animate: true })).toBe(300);
    expect(getViewportDuration({ animate: {} })).toBe(300);
    expect(getViewportDuration({ animate: { duration: 120 } })).toBe(120);
  });

  it("is 0 for a duration that is not a positive number", () => {
    expect(getViewportDuration({ animate: { duration: 0 } })).toBe(0);
    expect(getViewportDuration({ animate: { duration: -5 } })).toBe(0);
    expect(getViewportDuration({ animate: { duration: Number.NaN } })).toBe(0);
  });
});
