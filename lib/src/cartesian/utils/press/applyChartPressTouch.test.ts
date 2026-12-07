import { describe, expect, it } from "vitest";
import { scaleLinear, scaleLog, scaleSqrt } from "d3-scale";
import type { ChartPressState } from "../../hooks/useChartPressState";
import {
  applyChartPressTouch,
  type ChartPressData,
  type ChartPressLayout,
  type ChartPressTouchContext,
  createChartPressTouchHandler,
  getChartPressIndexAt,
  getChartPressYHit,
  getChartPressTouchContext,
} from "./applyChartPressTouch";
import {
  buildTouchDomainTable,
  getTouchDomainEndpoints,
} from "./getTouchDomainValue";
import { createChartPressState } from "./chartPressStateInit";
import { identity4, setScale } from "../../../utils/transform";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";

type Init = { x: number; y: { low: number; mid: number; high: number } };

const createState = (): ChartPressState<Init> => ({
  isActive: shared(false),
  isSelected: shared(false),
  matchedIndex: shared(-1),
  x: { value: shared(0), position: shared(0) },
  y: {
    low: { value: shared(0), position: shared(0) },
    mid: { value: shared(0), position: shared(0) },
    high: { value: shared(0), position: shared(0) },
  },
  yIndex: shared(-1),
});

const snapshot = (state: ChartPressState<Init>) => ({
  matchedIndex: state.matchedIndex.value,
  x: [state.x.value.value, state.x.position.value],
  low: [state.y.low.value.value, state.y.low.position.value],
  mid: [state.y.mid.value.value, state.y.mid.position.value],
  high: [state.y.high.value.value, state.y.high.position.value],
});

// A vertical stacked bar chart: plot from y = 20 to y = 300, y domain 50..110,
// three categories at x = 40, 120, 200.
const verticalCtx: ChartPressTouchContext = {
  orientation: "vertical",
  yKeys: ["low", "mid", "high"],
  categoryPositions: [40, 120, 200],
  xValues: [1, 2, 3],
  series: {
    low: { positions: [253.3, 230, 206.7], values: [60, 65, 70] },
    mid: { positions: [206.7, 183.3, 160], values: [10, 10, 10] },
    high: { positions: [160, 136.7, 113.3], values: [20, 20, null] },
  },
  valueAxis: { range: [20, 300], domain: [110, 50], type: "linear" },
};

const horizontalCtx: ChartPressTouchContext = {
  ...verticalCtx,
  orientation: "horizontal",
  // categories run down the y axis; values run along x
  categoryPositions: [60, 160, 260],
  series: {
    low: { positions: [80, 90, 100], values: [6, 6.5, 7] },
    mid: { positions: [100, 110, 120], values: [1, 1, 1] },
    high: { positions: [140, 150, 160], values: [2, 2, 2] },
  },
  valueAxis: { range: [20, 220], domain: [0, 10], type: "linear" },
};

describe("applyChartPressTouch", () => {
  it("pins matchedIndex, values, and positions for vertical charts", () => {
    const touches: [number, number][] = [
      [0, 0],
      [40, 300],
      [79, 150],
      [80, 150],
      [119, 20],
      [161, 400],
      [500, 100],
    ];

    const results = touches.map(([x, y]) => {
      const state = createState();
      const idx = applyChartPressTouch(state, x, y, verticalCtx);
      return { idx, ...snapshot(state) };
    });

    expect(results).toEqual([
      {
        idx: 0,
        matchedIndex: 0,
        x: [1, 40],
        low: [60, 253.3],
        mid: [10, 206.7],
        high: [20, 160],
      },
      {
        idx: 0,
        matchedIndex: 0,
        x: [1, 40],
        low: [60, 253.3],
        mid: [10, 206.7],
        high: [20, 160],
      },
      {
        idx: 0,
        matchedIndex: 0,
        x: [1, 40],
        low: [60, 253.3],
        mid: [10, 206.7],
        high: [20, 160],
      },
      {
        idx: 1,
        matchedIndex: 1,
        x: [2, 120],
        low: [65, 230],
        mid: [10, 183.3],
        high: [20, 136.7],
      },
      {
        idx: 1,
        matchedIndex: 1,
        x: [2, 120],
        low: [65, 230],
        mid: [10, 183.3],
        high: [20, 136.7],
      },
      {
        idx: 2,
        matchedIndex: 2,
        x: [3, 200],
        low: [70, 206.7],
        mid: [10, 160],
        high: [NaN, 113.3],
      },
      {
        idx: 2,
        matchedIndex: 2,
        x: [3, 200],
        low: [70, 206.7],
        mid: [10, 160],
        high: [NaN, 113.3],
      },
    ]);
  });

  it("pins matchedIndex, values, and positions for horizontal charts", () => {
    const touches: [number, number][] = [
      [100, 0],
      [0, 109],
      [300, 110],
      [50, 900],
    ];
    const results = touches.map(([x, y]) => {
      const state = createState();
      applyChartPressTouch(state, x, y, horizontalCtx);
      return snapshot(state);
    });

    expect(results).toEqual([
      {
        matchedIndex: 0,
        x: [1, 60],
        low: [6, 80],
        mid: [1, 100],
        high: [2, 140],
      },
      {
        matchedIndex: 0,
        x: [1, 60],
        low: [6, 80],
        mid: [1, 100],
        high: [2, 140],
      },
      {
        matchedIndex: 1,
        x: [2, 160],
        low: [6.5, 90],
        mid: [1, 110],
        high: [2, 150],
      },
      {
        matchedIndex: 2,
        x: [3, 260],
        low: [7, 100],
        mid: [1, 120],
        high: [2, 160],
      },
    ]);
  });

  it("only writes y keys the chart knows", () => {
    const state = createState();
    state.y.high.value.value = 99;
    state.y.high.position.value = 77;

    applyChartPressTouch(state, 120, 100, {
      ...verticalCtx,
      yKeys: ["low", "mid"],
    });

    expect(state.y.low.value.value).toBe(65);
    expect(state.y.high.value.value).toBe(99);
    expect(state.y.high.position.value).toBe(77);
  });

  describe("without data", () => {
    const emptyCtx: ChartPressTouchContext = {
      ...verticalCtx,
      categoryPositions: [],
      xValues: [],
      series: {
        low: { positions: [], values: [] },
        mid: { positions: [], values: [] },
        high: { positions: [], values: [] },
      },
    };

    it("writes no match, zero positions, and the hook's init values", () => {
      const state = createChartPressState(
        { x: 7, y: { low: 1, mid: 2, high: 3 } },
        shared,
      );
      applyChartPressTouch(state, 120, 100, verticalCtx);
      expect(state.matchedIndex.value).toBe(1);

      const idx = applyChartPressTouch(state, 120, 100, emptyCtx);

      expect(idx).toBeNull();
      expect(snapshot(state)).toEqual({
        matchedIndex: -1,
        x: [7, 0],
        low: [1, 0],
        mid: [2, 0],
        high: [3, 0],
      });
      expect(state.yIndex.value).toBe(-1);
    });

    it("keeps the values of a hand-built state with no init", () => {
      const state = createState();
      applyChartPressTouch(state, 120, 100, verticalCtx);
      applyChartPressTouch(state, 120, 100, emptyCtx);

      expect(snapshot(state)).toEqual({
        matchedIndex: -1,
        x: [2, 0],
        low: [65, 0],
        mid: [10, 0],
        high: [20, 0],
      });
    });
  });

  it("pins the horizontal stacked yIndex", () => {
    // x = 100 is value 4 on a 0..10 axis over 20..220; low (6) holds it
    const state = createState();
    applyChartPressTouch(state, 100, 60, horizontalCtx);
    expect(state.yIndex.value).toBe(0);

    // x = 160 is value 7: inside mid (6..7)
    applyChartPressTouch(state, 160, 60, horizontalCtx);
    expect(state.yIndex.value).toBe(1);

    // x = 20 is value 0: outside every segment
    applyChartPressTouch(state, 20, 60, horizontalCtx);
    expect(state.yIndex.value).toBe(-1);
  });

  describe("vertical stacked yIndex (#573)", () => {
    // One stacked bar with segments low 0..60, mid 60..70, high 70..90 on a y
    // scale whose plot starts at y = 20 and whose domain starts at 50.
    const yScale = scaleLinear().domain([110, 50]).range([20, 300]);
    const stackCtx: ChartPressTouchContext = {
      ...verticalCtx,
      categoryPositions: [120],
      xValues: [1],
      series: {
        low: { positions: [yScale(60)], values: [60] },
        mid: { positions: [yScale(70)], values: [10] },
        high: { positions: [yScale(90)], values: [20] },
      },
      valueAxis: getTouchDomainEndpoints(yScale, { kind: "linear" }),
    };

    const yIndexAt = (value: number, ctx = stackCtx, scale = yScale) => {
      const state = createState();
      applyChartPressTouch(state, 120, scale(value), ctx);
      return state.yIndex.value;
    };

    it("finds each segment with top padding and a non-zero domain minimum", () => {
      expect(yIndexAt(52)).toBe(0);
      expect(yIndexAt(59)).toBe(0);
      expect(yIndexAt(65)).toBe(1);
      expect(yIndexAt(75)).toBe(2);
      expect(yIndexAt(89)).toBe(2);
    });

    it("reports no segment above the stack", () => {
      expect(yIndexAt(95)).toBe(-1);
      expect(yIndexAt(110)).toBe(-1);
    });

    it("finds the segment at the top of a zero-based domain", () => {
      // chartBounds.top = 20, domain 0..100: the 100 grid line is y = 20
      const scale = scaleLinear().domain([100, 0]).range([20, 300]);
      const ctx: ChartPressTouchContext = {
        ...stackCtx,
        series: {
          low: { positions: [scale(40)], values: [40] },
          mid: { positions: [scale(70)], values: [30] },
          high: { positions: [scale(95)], values: [25] },
        },
        valueAxis: getTouchDomainEndpoints(scale, { kind: "linear" }),
      };

      expect(yIndexAt(93, ctx, scale)).toBe(2);
      expect(yIndexAt(97, ctx, scale)).toBe(-1);
    });

    it("finds negative segments below zero", () => {
      const scale = scaleLinear().domain([40, -40]).range([0, 400]);
      const ctx: ChartPressTouchContext = {
        ...stackCtx,
        series: {
          low: { positions: [scale(-10)], values: [-10] },
          mid: { positions: [scale(20)], values: [20] },
          high: { positions: [scale(-30)], values: [-20] },
        },
        valueAxis: getTouchDomainEndpoints(scale, { kind: "linear" }),
      };

      expect(yIndexAt(-5, ctx, scale)).toBe(0);
      expect(yIndexAt(10, ctx, scale)).toBe(1);
      expect(yIndexAt(-25, ctx, scale)).toBe(2);
      expect(yIndexAt(-35, ctx, scale)).toBe(-1);
    });

    it("inverts log scales", () => {
      const scale = scaleLog().domain([1000, 1]).range([20, 300]);
      const ctx: ChartPressTouchContext = {
        ...stackCtx,
        series: {
          low: { positions: [scale(10)], values: [10] },
          mid: { positions: [scale(100)], values: [90] },
          high: { positions: [scale(600)], values: [500] },
        },
        valueAxis: getTouchDomainEndpoints(scale, { kind: "log" }),
      };

      expect(yIndexAt(5, ctx, scale)).toBe(0);
      expect(yIndexAt(50, ctx, scale)).toBe(1);
      expect(yIndexAt(300, ctx, scale)).toBe(2);
      expect(yIndexAt(800, ctx, scale)).toBe(-1);
    });

    it("inverts a factory axis through its table", () => {
      // sqrt: segments 0..9, 9..25, 25..100 sit at sqrt 3, 5 and 10 of 10,
      // so a linear inverse over the same ends would pick other segments.
      const scale = scaleSqrt().domain([100, 0]).range([20, 300]);
      const ctx: ChartPressTouchContext = {
        ...stackCtx,
        series: {
          low: { positions: [scale(9)], values: [9] },
          mid: { positions: [scale(25)], values: [16] },
          high: { positions: [scale(100)], values: [75] },
        },
        valueAxis: buildTouchDomainTable(scale, [20, 300]).table,
      };

      expect(yIndexAt(4, ctx, scale)).toBe(0);
      expect(yIndexAt(16, ctx, scale)).toBe(1);
      expect(yIndexAt(36, ctx, scale)).toBe(2);
      expect(yIndexAt(-1, ctx, scale)).toBe(-1);
    });

    it("reports no segment through an invalid table", () => {
      const ctx: ChartPressTouchContext = {
        ...stackCtx,
        valueAxis: { type: "table", start: 20, step: 0, values: [] },
      };

      expect(yIndexAt(65, ctx)).toBe(-1);
    });

    it("reads the touch through the scale, not the chart bottom", () => {
      // Pressing exactly on each segment's top edge selects that segment.
      const tops = [60, 70, 90];
      tops.forEach((top, i) => expect(yIndexAt(top)).toBe(i));
    });
  });

  it("runs the point-mode helpers as worklets", () => {
    for (const fn of [getChartPressIndexAt, getChartPressYHit]) {
      expect(String(fn)).toMatch(/^[^{]*\{\s*"worklet";/);
    }
  });

  describe("createChartPressTouchHandler (the ref handle)", () => {
    const layout: ChartPressLayout = {
      orientation: "vertical",
      yKeys: ["low", "mid", "high"],
      valueAxis: { range: [20, 300], domain: [110, 50], type: "linear" },
    };
    const dataOf = (ox: number[], values: number[]): ChartPressData => ({
      ix: ox.map((_, i) => i + 1),
      ox,
      y: {
        low: { i: values, o: ox.map(() => 250) },
        mid: { i: values, o: ox.map(() => 200) },
        high: { i: values, o: ox.map(() => 150) },
      },
    });

    it("drives the current data after a re-render, not the first render's", () => {
      // The chart publishes tData and the layout into shared values; a handle
      // created on the first render must read them when it is called.
      const published = { value: dataOf([40, 120, 200], [1, 2, 3]) };
      const publishedLayout = { value: layout };
      const handleTouch = createChartPressTouchHandler<Init>(
        published,
        publishedLayout,
      );

      const state = createState();
      handleTouch(state, 200, 100);
      expect(snapshot(state).low).toEqual([3, 250]);

      // Re-render with new data and a new layout
      published.value = dataOf([10, 20, 30, 40, 200], [5, 6, 7, 8, 9]);
      publishedLayout.value = { ...layout, yKeys: ["low"] };
      handleTouch(state, 200, 100);
      expect(state.matchedIndex.value).toBe(4);
      expect(snapshot(state).low).toEqual([9, 250]);
      // mid is no longer a chart y key, so it keeps its last value
      expect(snapshot(state).mid).toEqual([3, 200]);
    });

    it("measures nearest mode in screen px through the chart's transform", () => {
      // Points (0, 0) and (30, 10). From (10, 10) the first is nearer on
      // the canvas; with the y axis zoomed 4x the second is nearer on screen.
      const published = {
        value: {
          ix: [1, 2],
          ox: [0, 30],
          y: { low: { i: [5, 6], o: [0, 10] } },
        },
      };
      const pointLayout = {
        value: { ...layout, yKeys: ["low"], hitMode: "nearest" as const },
      };
      const state = createState();

      createChartPressTouchHandler<Init>(published, pointLayout)(state, 10, 10);
      expect(state.matchedIndex.value).toBe(0);

      createChartPressTouchHandler<Init>(published, pointLayout, {
        value: setScale(identity4, 1, 4),
      })(state, 10, 10);
      expect(state.matchedIndex.value).toBe(1);
      expect(state.yIndex.value).toBe(0);
    });

    it("reads the transform at each call when it is given a reader", () => {
      // The same two points: nearest changes when the reader's matrix does.
      const published = {
        value: {
          ix: [1, 2],
          ox: [0, 30],
          y: { low: { i: [5, 6], o: [0, 10] } },
        },
      };
      const pointLayout = {
        value: { ...layout, yKeys: ["low"], hitMode: "nearest" as const },
      };
      const state = createState();
      let current = identity4;
      const handleTouch = createChartPressTouchHandler<Init>(
        published,
        pointLayout,
        () => current,
      );
      handleTouch(state, 10, 10);
      expect(state.matchedIndex.value).toBe(0);
      current = setScale(identity4, 1, 4);
      handleTouch(state, 10, 10);
      expect(state.matchedIndex.value).toBe(1);
    });
  });
});

describe("getChartPressTouchContext", () => {
  it("passes on whether the category positions are sorted", () => {
    const ctx = getChartPressTouchContext(
      { ix: [0, 1], ox: [0, 10], categoryOrder: "ascending", y: {} },
      {
        orientation: "vertical",
        yKeys: [],
        valueAxis: { range: [0, 10], domain: [0, 1], type: "linear" },
      },
    );

    expect(ctx.categoryOrder).toBe("ascending");
  });
});
