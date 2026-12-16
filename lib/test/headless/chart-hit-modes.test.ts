import { createRef } from "react";
import type * as React from "react";
import { scaleSqrt } from "d3-scale";
import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CartesianChartRenderArg,
  ChartScaleFactory,
} from "victory-native";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGestureWith,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import type { ChartTransformState } from "../../src/shared/viewport/useChartTransformState";
import type { CartesianHitShapeRegistry } from "../../src/cartesian/contexts/CartesianHitShapeContext";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import type { ChartHitShape } from "../../src/cartesian/utils/press/getChartShapeTapHit";
import {
  type CandleRow,
  hitModeBars,
  type HitModeBarKind,
  hitModeCandles,
  hitModeChart,
  hitModeLayoutChart,
  type HitModeRef,
  type HitModePressConfig,
  type HitModeRow,
  type HitModeState,
  hitModeScatter,
  marksOutsideChart,
  shapeProbe,
} from "./fixtures/mountedHitModeCharts";
import { createTransformState } from "./fixtures/mountedCharts";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallbacks } from "./utils/gestureCallbacks";

// Mounted CartesianChart hit modes: warnings, the hit mode in the press, taps
// and registered shapes, through the chart's own callers.

beforeEach(() => __enableReactions(true));
afterEach(() => {
  __enableReactions(false);
  vi.restoreAllMocks();
});

const ROWS: HitModeRow[] = [0, 1, 2, 3, 4].map((x) => ({
  x,
  y: x * 10,
  z: 40 - x * 10,
}));

const createState = (): HitModeState =>
  createChartPressState({ x: 0, y: { y: 0, z: 0 } }, makeMutable);

const warnings = () =>
  vi
    .mocked(console.warn)
    .mock.calls.map(([message]) => String(message))
    .filter((message) => message.includes("chartPressConfig"));

describe("hitMode warnings", () => {
  const mountWith = async (chartPressConfig: HitModePressConfig) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const state = createState();
    const chart = await mountHeadless(
      hitModeChart({ rows: ROWS, state, chartPressConfig }),
    );
    __flushReactions();
    await chart.rerender(hitModeChart({ rows: ROWS, state, chartPressConfig }));
    __flushReactions();
    return chart;
  };

  it("a negative or NaN maxDistance warns once", async () => {
    const chart = await mountWith({
      tap: { maxDistance: -2, target: "mark" },
    });
    expect(warnings()).toEqual([
      expect.stringMatching(/maxDistance must be a number of px, 0 or more/),
    ]);
    await chart.unmount();
  });

  it("an unknown hitMode warns once", async () => {
    const chart = await mountWith({
      tap: true,
      // @ts-expect-error An unknown hit mode, which the chart warns about.
      hitMode: "point",
    });
    expect(warnings()).toEqual([
      expect.stringMatching(/hitMode "point" is not "category" or "nearest"/),
    ]);
    await chart.unmount();
  });

  it("the default and a valid config do not warn", async () => {
    const chart = await mountWith({
      tap: { maxDistance: 0, target: "lane" },
      hitMode: "nearest",
    });
    expect(warnings()).toEqual([]);
    await chart.unmount();
  });
});

type RenderArg = CartesianChartRenderArg<HitModeRow, "y" | "z">;
type CandleArg = CartesianChartRenderArg<CandleRow, "o" | "h" | "l" | "c">;
type Rect = Extract<ChartHitShape, { kind: "rect" }>;

// A short bar around datum `i`: 20 px wide, the bottom 30 px of the plot.
const shortBar = (arg: RenderArg, i: number): Rect => {
  const x = arg.points.y[i]!.x;
  const bottom = arg.chartBounds.bottom;
  return { kind: "rect", anchor: x, x: x - 10, y: bottom - 30, w: 20, h: 30 };
};

describe("hit modes through the press gesture", () => {
  beforeEach(() => {
    __recordPanGestures(true);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => __recordPanGestures(false));

  const pan = () => {
    const gesture = __lastPanGestureWith("onTouchesDown");
    if (!gesture) throw new Error("no press Pan gesture was built");
    return gestureCallbacks(gesture);
  };
  const down = (x: number, y: number) =>
    pan().onTouchesDown({ changedTouches: [{ id: 1, x, y }] });
  const up = (activated: boolean) => {
    pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
    if (activated) pan().onEnd();
    pan().onFinalize({}, activated);
  };
  const tap = (x: number, y: number) => {
    down(x, y);
    up(false);
  };
  const hold = (x: number, y: number) => {
    down(x, y);
    pan().onStart();
    pan().onTouchesMove({ changedTouches: [{ id: 1, x, y }] });
  };

  const mount = async (
    chartPressConfig: HitModePressConfig,
    shapes?: (arg: RenderArg) => ChartHitShape[],
    state: HitModeState | null = createState(),
  ) => {
    const seen: {
      registry: CartesianHitShapeRegistry | undefined;
      renders: number;
    } = { registry: undefined, renders: 0 };
    const args: { current: RenderArg | null } = { current: null };
    const render = (config: HitModePressConfig) =>
      hitModeChart({
        rows: ROWS,
        state: state ?? undefined,
        chartPressConfig: config,
        children: (arg) => {
          args.current = arg;
          return shapes ? shapeProbe({ arg, shapes, seen }) : null;
        },
      });
    const chart = await mountHeadless(render(chartPressConfig));
    __flushReactions();
    return {
      chart,
      state,
      seen,
      arg: () => args.current!,
      rerender: async (config: HitModePressConfig) => {
        await chart.rerender(render(config));
        __flushReactions();
      },
    };
  };

  it("a mark tap hits only inside a registered shape; a lane tap hits its extent", async () => {
    const mark = await mount({ tap: { target: "mark" } }, (arg) => [
      shortBar(arg, 2),
    ]);
    const bar = shortBar(mark.arg(), 2);
    tap(bar.x + 10, bar.y + 15);
    expect(mark.state!.matchedIndex.value).toBe(2);
    expect(mark.state!.isSelected!.value).toBe(true);
    // Above the short bar: a mark tap misses and clears.
    tap(bar.x + 10, bar.y - 40);
    expect(mark.state!.isSelected!.value).toBe(false);
    await mark.chart.unmount();

    const lane = await mount({ tap: { target: "lane" } }, (arg) => [
      shortBar(arg, 2),
    ]);
    tap(bar.x + 10, bar.y - 40);
    expect(lane.state!.matchedIndex.value).toBe(2);
    expect(lane.state!.isSelected!.value).toBe(true);
    await lane.chart.unmount();
  });

  it("gives marks no registry in the default mode or without a press state, and drops their shapes when tap.target is unset", async () => {
    const shapes = (arg: RenderArg) => [shortBar(arg, 1)];
    const chart = await mount({ tap: true }, shapes);
    expect(chart.seen.renders).toBeGreaterThan(0);
    expect(chart.seen.registry).toBeUndefined();

    await chart.rerender({ tap: { target: "mark" } });
    const registry = chart.seen.registry!;
    expect(registry.shapes.value).toHaveLength(1);

    await chart.rerender({ tap: true, hitMode: "nearest" });
    expect(chart.seen.registry).toBeUndefined();
    expect(registry.shapes.value).toEqual([]);
    await chart.chart.unmount();

    const stateless = await mount({ tap: { target: "lane" } }, shapes, null);
    expect(stateless.seen.renders).toBeGreaterThan(0);
    expect(stateless.seen.registry).toBeUndefined();
    await stateless.chart.unmount();
  });

  it("removes a mark's shapes when it unmounts", async () => {
    const chart = await mount({ tap: { target: "mark" } }, (arg) => [
      shortBar(arg, 1),
    ]);
    const registry = chart.seen.registry!;
    expect(registry.shapes.value).toHaveLength(1);
    await chart.chart.unmount();
    expect(registry.shapes.value).toEqual([]);
  });

  it("a lane or mark tap with no registered shape misses and warns once", async () => {
    const chart = await mount({ tap: { target: "lane" } });
    const x = chart.arg().points.y[1]!.x;
    tap(x, 100);
    tap(x, 100);
    expect(chart.state!.isSelected!.value).toBe(false);
    expect(warnings()).toEqual([
      expect.stringMatching(/tap\.target tap found no shape to hit/),
    ]);
    await chart.chart.unmount();
  });

  it("a hitMode change re-applies a live press with the new rule and keeps the selection", async () => {
    const chart = await mount({ tap: true });
    const { y } = chart.arg().points;
    // Nearer datum 1's category, on datum 2's points: the category rule
    // finds 1, the point rule 2.
    const pointer = { x: y[1]!.x + 0.4 * (y[2]!.x - y[1]!.x), y: y[2]!.y! };
    tap(y[3]!.x, 100);
    expect(chart.state!.matchedIndex.value).toBe(3);

    hold(pointer.x, pointer.y);
    expect(chart.state!.matchedIndex.value).toBe(1);
    await chart.rerender({ tap: true, hitMode: "nearest" });
    expect(chart.state!.isActive.value).toBe(true);
    expect(chart.state!.matchedIndex.value).toBe(2);
    expect(chart.state!.yIndex.value).toBe(0);

    up(true);
    expect(chart.state!.isSelected!.value).toBe(true);
    expect(chart.state!.matchedIndex.value).toBe(3);
    await chart.chart.unmount();
  });
  it("hitMode nearest finds the nearest point for a press and a tap", async () => {
    const chart = await mount({ tap: true, hitMode: "nearest" });
    const { y, z } = chart.arg().points;
    // Nearer datum 2's category, at the height of datum 3's z point.
    const pointer = { x: y[2]!.x + 0.4 * (y[3]!.x - y[2]!.x), y: z[3]!.y! };
    hold(pointer.x, pointer.y);
    expect(chart.state!.matchedIndex.value).toBe(3);
    expect(chart.state!.yIndex.value).toBe(1);
    up(true);
    tap(pointer.x, pointer.y);
    expect(chart.state!.isSelected!.value).toBe(true);
    expect(chart.state!.matchedIndex.value).toBe(3);
    expect(chart.state!.yIndex.value).toBe(1);
    expect(warnings()).toEqual([]);
    await chart.chart.unmount();
  });

  it("hitMode nearest reports the yKeys index when the press state lists its keys in another order", async () => {
    const state = createChartPressState(
      { x: 0, y: { z: 0, y: 0 } },
      makeMutable,
    );
    const chart = await mount(
      { tap: true, hitMode: "nearest" },
      undefined,
      state,
    );
    const { y, z } = chart.arg().points;
    hold(z[3]!.x, z[3]!.y!);
    expect(state.matchedIndex.value).toBe(3);
    expect(state.yIndex.value).toBe(1);
    up(true);
    hold(y[1]!.x, y[1]!.y!);
    expect(state.matchedIndex.value).toBe(1);
    expect(state.yIndex.value).toBe(0);
    up(true);
    await chart.chart.unmount();
  });

  it("tap.target sets what a tap must hit, and the press keeps the hit mode", async () => {
    const shapes = (arg: RenderArg) => [shortBar(arg, 2)];
    const mark = await mount(
      { tap: { target: "mark" }, hitMode: "nearest" },
      shapes,
    );
    const bar = shortBar(mark.arg(), 2);
    expect(mark.seen.registry!.shapes.value).toHaveLength(1);
    tap(bar.x + 10, bar.y + 15);
    expect(mark.state!.isSelected!.value).toBe(true);
    expect(mark.state!.matchedIndex.value).toBe(2);
    // Above the short bar: a mark tap misses and clears.
    tap(bar.x + 10, bar.y - 40);
    expect(mark.state!.isSelected!.value).toBe(false);
    // The press still finds the nearest point.
    const { y, z } = mark.arg().points;
    hold(y[2]!.x + 0.4 * (y[3]!.x - y[2]!.x), z[3]!.y!);
    expect(mark.state!.matchedIndex.value).toBe(3);
    expect(mark.state!.yIndex.value).toBe(1);
    up(true);
    await mark.chart.unmount();

    const lane = await mount({ tap: { target: "lane" } }, shapes);
    tap(bar.x + 10, bar.y - 40);
    expect(lane.state!.isSelected!.value).toBe(true);
    expect(lane.state!.matchedIndex.value).toBe(2);
    // maxDistance defaults to 0 with a target: between lanes, a miss.
    tap(bar.x - 30, bar.y + 15);
    expect(lane.state!.isSelected!.value).toBe(false);
    expect(warnings()).toEqual([]);
    await lane.chart.unmount();
  });

  it("an unknown tap.target warns once and taps use the hit mode", async () => {
    const chart = await mount({
      // @ts-expect-error An unknown tap target, which the chart warns about.
      tap: { target: "point" },
    });
    const { y } = chart.arg().points;
    tap(y[3]!.x, 100);
    expect(chart.state!.matchedIndex.value).toBe(3);
    expect(chart.seen.registry).toBeUndefined();
    expect(warnings()).toEqual([
      expect.stringMatching(/tap\.target "point" is not "lane" or "mark"/),
    ]);
    await chart.chart.unmount();
  });

  type Seen = {
    registry: CartesianHitShapeRegistry | undefined;
    renders: number;
  };

  const mountMarks = async (
    chartPressConfig: HitModePressConfig,
    marks: (arg: RenderArg, seen: Seen) => React.ReactNode,
    options: {
      horizontal?: boolean;
      transformState?: ChartTransformState;
      geometry?: "scale" | "fixed";
      yScale?: ChartScaleFactory;
      rows?: HitModeRow[];
      state?: HitModeState;
    } = {},
  ) => {
    const { rows = ROWS, state = createState(), ...chartOptions } = options;
    const seen: Seen = { registry: undefined, renders: 0 };
    const args: { current: RenderArg | null } = { current: null };
    const render = (config: HitModePressConfig, show: boolean) =>
      hitModeChart({
        rows,
        state,
        chartPressConfig: config,
        ...chartOptions,
        children: (arg) => {
          args.current = arg;
          return show ? marks(arg, seen) : null;
        },
      });
    const chart = await mountHeadless(render(chartPressConfig, true));
    __flushReactions();
    return {
      chart,
      state,
      seen,
      arg: () => args.current!,
      rects: () =>
        (seen.registry?.shapes.value ?? []).map((shape) => {
          if (shape.kind !== "rect") {
            throw new Error(`a bar registered a ${shape.kind} shape`);
          }
          return shape;
        }),
      shapes: () => seen.registry?.shapes.value ?? [],
      rerender: async (config: HitModePressConfig, show = true) => {
        await chart.rerender(render(config, show));
        __flushReactions();
      },
    };
  };

  const mountBars = (
    chartPressConfig: HitModePressConfig,
    kind: HitModeBarKind,
    options: {
      horizontal?: boolean;
      points?: (arg: RenderArg) => RenderArg["points"]["y"];
      rows?: HitModeRow[];
      minBarLength?: number;
      state?: HitModeState;
    } = {},
  ) =>
    mountMarks(
      chartPressConfig,
      (arg, seen) =>
        hitModeBars({
          arg,
          kind,
          seen,
          points: options.points?.(arg),
          minBarLength: options.minBarLength,
        }),
      options,
    );

  it("Bar registers its drawn rects: a mark tap above a short bar misses, a lane tap hits", async () => {
    const mark = await mountBars({ tap: { target: "mark" } }, "bar");
    const { y } = mark.arg().points;
    const rects = mark.rects();
    expect(rects.map((r) => r.anchor)).toEqual(y.map((p) => p.x));
    const bar = rects[1]!;
    const x = bar.x + bar.w / 2;
    tap(x, bar.y + bar.h / 2);
    expect(mark.state.matchedIndex.value).toBe(1);
    expect(mark.state.isSelected!.value).toBe(true);
    tap(x, bar.y - 40);
    expect(mark.state.isSelected!.value).toBe(false);
    await mark.chart.unmount();

    const lane = await mountBars({ tap: { target: "lane" } }, "bar");
    tap(x, bar.y - 40);
    expect(lane.state.matchedIndex.value).toBe(1);
    expect(lane.state.isSelected!.value).toBe(true);
    await lane.chart.unmount();
  });

  it("maps a bar drawn from a sliced points array to its datum by anchor", async () => {
    const chart = await mountBars({ tap: { target: "mark" } }, "bar", {
      points: (arg) => arg.points.y.slice(2),
    });
    const rects = chart.rects();
    expect(rects).toHaveLength(3);
    const bar = rects[1]!;
    tap(bar.x + bar.w / 2, bar.y + bar.h / 2);
    expect(chart.state.matchedIndex.value).toBe(3);
    await chart.chart.unmount();
  });

  describe("a shape maps to the datum it was drawn from at a repeated category position", () => {
    // Datums 1 and 2 share x = 1.
    const REPEATED: HitModeRow[] = [
      { x: 0, y: 0, z: 5 },
      { x: 1, y: 10, z: 5 },
      { x: 1, y: 30, z: 5 },
      { x: 2, y: 20, z: 5 },
    ];

    it("Scatter: a mark tap at datum 1's centre selects datum 1", async () => {
      const chart = await mountMarks(
        { tap: { target: "mark" } },
        (arg, seen) =>
          hitModeScatter({ arg, seen, radius: 6, points: arg.points.y }),
        { rows: REPEATED },
      );
      const { y } = chart.arg().points;
      tap(y[1]!.x, y[1]!.y!);
      expect(chart.state.matchedIndex.value).toBe(1);
      expect(chart.state.y.y.value.value).toBe(10);
      tap(y[2]!.x, y[2]!.y!);
      expect(chart.state.matchedIndex.value).toBe(2);
      expect(chart.state.y.y.value.value).toBe(30);
      await chart.chart.unmount();
    });

    it("Bar: a mark tap inside datum 1's shorter bar selects datum 1", async () => {
      const chart = await mountBars({ tap: { target: "mark" } }, "bar", {
        rows: REPEATED,
      });
      const bar = chart.rects()[1]!;
      tap(bar.x + bar.w / 2, bar.y + bar.h / 2);
      expect(chart.state.matchedIndex.value).toBe(1);
      expect(chart.state.y.y.value.value).toBe(10);
      await chart.chart.unmount();
    });

    // Datum 1's bar is shorter than minBarLength; datum 2 shares its x.
    const PADDED: HitModeRow[] = [
      { x: 0, y: 10, z: 5 },
      { x: 1, y: 0.1, z: 5 },
      { x: 1, y: -10, z: 5 },
      { x: 2, y: 10, z: 5 },
    ];

    it("Bar: a mark tap inside datum 1's minBarLength bar selects datum 1", async () => {
      const chart = await mountBars({ tap: { target: "mark" } }, "bar", {
        rows: PADDED,
        minBarLength: 20,
      });
      const bar = chart.rects()[1]!;
      expect(bar.h).toBeCloseTo(20);
      tap(bar.x + bar.w / 2, bar.y + bar.h / 2);
      expect(chart.state.matchedIndex.value).toBe(1);
      expect(chart.state.y.y.value.value).toBe(0.1);
      await chart.chart.unmount();
    });

    it("BarGroup: a mark tap inside datum 1's minBarLength bar selects datum 1", async () => {
      const chart = await mountBars({ tap: { target: "mark" } }, "group", {
        rows: PADDED,
        minBarLength: 20,
      });
      const { y } = chart.arg().points;
      const bar = chart
        .rects()
        .find((r) => r.anchor === y[1]!.x && Math.abs(r.h - 20) < 1e-6)!;
      tap(bar.x + bar.w / 2, bar.y + bar.h / 2);
      expect(chart.state.matchedIndex.value).toBe(1);
      expect(chart.state.y.y.value.value).toBe(0.1);
      await chart.chart.unmount();
    });

    it("a sliced points array maps by its source point, not by array index", async () => {
      const chart = await mountBars({ tap: { target: "mark" } }, "bar", {
        rows: REPEATED,
        points: (arg) => arg.points.y.slice(1),
      });
      const bar = chart.rects()[0]!;
      tap(bar.x + bar.w / 2, bar.y + bar.h / 2);
      expect(chart.state.matchedIndex.value).toBe(1);
      await chart.chart.unmount();
    });
  });

  it("maps each BarGroup member to its datum, and a tap in the gap between groups misses", async () => {
    const chart = await mountBars({ tap: { target: "mark" } }, "group");
    const { y, z } = chart.arg().points;
    const rects = chart.rects();
    expect(rects).toHaveLength(10);
    const members = rects.filter((r) => r.anchor === z[1]!.x);
    expect(members).toHaveLength(2);
    const right = members.reduce((a, b) => (b.x > a.x ? b : a));
    tap(right.x + right.w / 2, right.y + right.h / 2);
    expect(chart.state.matchedIndex.value).toBe(1);
    expect(chart.state.isSelected!.value).toBe(true);
    tap((y[1]!.x + y[2]!.x) / 2, chart.arg().chartBounds.bottom - 1);
    expect(chart.state.isSelected!.value).toBe(false);
    await chart.chart.unmount();
  });

  it("StackedBar registers each segment: a tap on the top segment selects its datum and segment", async () => {
    const chart = await mountBars({ tap: { target: "mark" } }, "stacked");
    const { y } = chart.arg().points;
    const segments = chart.rects().filter((r) => r.anchor === y[1]!.x);
    expect(segments).toHaveLength(2);
    const top = segments.reduce((a, b) => (b.y < a.y ? b : a));
    tap(top.x + top.w / 2, top.y + top.h / 2);
    expect(chart.state.matchedIndex.value).toBe(1);
    expect(chart.state.yIndex.value).toBe(1);
    await chart.chart.unmount();
  });

  it.each([
    ["mark", "selects the other segment", true],
    ["lane", "clears, as a tap on the selected category does", false],
  ] as const)(
    "a %s tap on another segment of the selected StackedBar %s",
    async (target, _, selected) => {
      const chart = await mountBars({ tap: { target } }, "stacked");
      const { y } = chart.arg().points;
      const [bottom, top] = chart
        .rects()
        .filter((r) => r.anchor === y[1]!.x)
        .sort((a, b) => b.y - a.y);
      tap(bottom!.x + bottom!.w / 2, bottom!.y + bottom!.h / 2);
      expect(chart.state.isSelected!.value).toBe(true);
      expect(chart.state.yIndex.value).toBe(0);

      tap(top!.x + top!.w / 2, top!.y + top!.h / 2);
      expect(chart.state.isSelected!.value).toBe(selected);

      if (selected) {
        expect(chart.state.matchedIndex.value).toBe(1);
        expect(chart.state.yIndex.value).toBe(1);
        // A tap on the segment now selected clears it.
        tap(top!.x + top!.w / 2, top!.y + top!.h / 2);
        expect(chart.state.isSelected!.value).toBe(false);
      }
      await chart.chart.unmount();
    },
  );

  it("a mark tap on the selected Scatter point clears it, wherever it lands on the point", async () => {
    // At datum 1 the stacked values put y below 10 and z above it, so a
    // series read from the tap height would differ across the point.
    const rows: HitModeRow[] = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 10, z: 30 },
      { x: 2, y: 40, z: 0 },
    ];
    const chart = await mountMarks(
      { tap: { target: "mark" } },
      (arg, seen) =>
        hitModeScatter({ arg, seen, radius: 10, points: arg.points.y }),
      { rows },
    );
    const point = chart.arg().points.y[1]!;
    tap(point.x, point.y! + 3);
    expect(chart.state.isSelected!.value).toBe(true);
    tap(point.x, point.y! - 3);
    expect(chart.state.isSelected!.value).toBe(false);
    await chart.chart.unmount();
  });

  it.each([
    ["in another order", { z: 0, y: 0 }],
    ["only for the top series", { z: 0 }],
  ] as const)(
    "a mark tap names a StackedBar segment by its yKeys index when the press state lists its keys %s",
    async (_, keys) => {
      const state = createChartPressState({ x: 0, y: keys }, makeMutable);
      const chart = await mountBars({ tap: { target: "mark" } }, "stacked", {
        // @ts-expect-error The types want a press state with every y key.
        state,
      });
      const { y } = chart.arg().points;
      const [bottom, top] = chart
        .rects()
        .filter((r) => r.anchor === y[1]!.x)
        .sort((a, b) => b.y - a.y);
      tap(bottom!.x + bottom!.w / 2, bottom!.y + bottom!.h / 2);
      expect(state.isSelected!.value).toBe(true);
      expect(state.yIndex.value).toBe(0);

      tap(top!.x + top!.w / 2, top!.y + top!.h / 2);
      expect(state.isSelected!.value).toBe(true);
      expect(state.matchedIndex.value).toBe(1);
      expect(state.yIndex.value).toBe(1);
      await chart.chart.unmount();
    },
  );

  it("HorizontalBar registers along the y category axis: mark misses past the bar's end, lane hits", async () => {
    const mark = await mountBars({ tap: { target: "mark" } }, "horizontalBar", {
      horizontal: true,
    });
    const { y } = mark.arg().points;
    const rects = mark.rects();
    expect(rects.map((r) => r.anchor)).toEqual(y.map((p) => p.y));
    const bar = rects[1]!;
    const cy = bar.y + bar.h / 2;
    tap(bar.x + bar.w / 2, cy);
    expect(mark.state.matchedIndex.value).toBe(1);
    expect(mark.state.isSelected!.value).toBe(true);
    tap(bar.x + bar.w + 40, cy);
    expect(mark.state.isSelected!.value).toBe(false);
    await mark.chart.unmount();

    const lane = await mountBars({ tap: { target: "lane" } }, "horizontalBar", {
      horizontal: true,
    });
    tap(bar.x + bar.w + 40, cy);
    expect(lane.state.matchedIndex.value).toBe(1);
    await lane.chart.unmount();
  });

  it.each<[HitModeBarKind, boolean]>([
    ["bar", false],
    ["stacked", false],
    ["group", false],
    ["horizontalBar", true],
    ["horizontalStacked", true],
    ["horizontalGroup", true],
  ])(
    "%s: a mark tap at each drawn rect's centre selects the datum at its anchor",
    async (kind, horizontal) => {
      const chart = await mountBars({ tap: { target: "mark" } }, kind, {
        horizontal,
      });
      const { ox } = {
        ox: chart.arg().points.y.map((p) => (horizontal ? p.y : p.x)),
      };
      const drawn = chart.rects().filter((r) => r.w !== 0 && r.h !== 0);
      expect(drawn.length).toBeGreaterThan(0);
      for (const rect of drawn) {
        const centre = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
        tap(centre.x, centre.y);
        expect(chart.state.matchedIndex.value).toBe(ox.indexOf(rect.anchor));
        expect(chart.state.isSelected!.value).toBe(true);
        // A second tap on the selected datum clears it.
        tap(centre.x, centre.y);
      }
      await chart.chart.unmount();
    },
  );

  it("drops a bar's rects when it unmounts or tap.target is unset", async () => {
    const chart = await mountBars({ tap: { target: "lane" } }, "bar");
    const registry = chart.seen.registry!;
    expect(registry.shapes.value).toHaveLength(5);
    await chart.rerender({ tap: { target: "lane" } }, false);
    expect(registry.shapes.value).toEqual([]);
    await chart.rerender({ tap: { target: "mark" } });
    expect(chart.seen.registry!.shapes.value).toHaveLength(5);
    await chart.rerender({ tap: true });
    expect(registry.shapes.value).toEqual([]);
    await chart.chart.unmount();
  });
  it("a bar in a chart of the other orientation registers nothing", async () => {
    const bar = await mountBars({ tap: { target: "lane" } }, "stacked", {
      horizontal: true,
    });
    expect(bar.seen.registry).toBeDefined();
    expect(bar.rects()).toEqual([]);
    await bar.chart.unmount();
    const horizontal = await mountBars(
      { tap: { target: "lane" } },
      "horizontalGroup",
    );
    expect(horizontal.rects()).toEqual([]);
    await horizontal.chart.unmount();
  });
  it("Scatter registers a circle of radius r for every point shape, anchored on the category axis", async () => {
    for (const shape of ["circle", "square", "star"] as const) {
      const chart = await mountMarks({ tap: { target: "mark" } }, (arg, seen) =>
        hitModeScatter({ arg, seen, shape, radius: (p) => 4 + p.x / 75 }),
      );
      const { z } = chart.arg().points;
      expect(chart.shapes()).toEqual(
        z.map((p, datum) => ({
          kind: "circle",
          anchor: p.x,
          datum,
          cx: p.x,
          cy: p.y,
          r: 4 + p.x / 75,
        })),
      );
      await chart.chart.unmount();
    }
    const horizontal = await mountMarks(
      { tap: { target: "lane" } },
      (arg, seen) => hitModeScatter({ arg, seen }),
      { horizontal: true },
    );
    const { z } = horizontal.arg().points;
    expect(horizontal.shapes().map((s) => s.anchor)).toEqual(z.map((p) => p.y));
    await horizontal.chart.unmount();
  });

  it('a Scatter point\'s radius scales with the zoom under geometry "scale" and stays in screen px under "fixed"', async () => {
    // The fixture transform is scale 2, then translate (-40, -30).
    const mountZoomed = (geometry: "scale" | "fixed") =>
      mountMarks(
        { tap: { target: "mark" } },
        (arg, seen) => hitModeScatter({ arg, seen, radius: 10 }),
        { transformState: createTransformState(), geometry },
      );
    const screen = (p: { x: number; y?: number | null }) => ({
      x: 2 * p.x - 40,
      y: 2 * p.y! - 30,
    });

    const scaled = await mountZoomed("scale");
    const centre = screen(scaled.arg().points.z[1]!);
    tap(centre.x + 15, centre.y);
    expect(scaled.state.matchedIndex.value).toBe(1);
    expect(scaled.state.isSelected!.value).toBe(true);
    await scaled.chart.unmount();

    const fixed = await mountZoomed("fixed");
    tap(centre.x + 15, centre.y);
    expect(fixed.state.isSelected!.value).toBe(false);
    tap(centre.x + 8, centre.y);
    expect(fixed.state.matchedIndex.value).toBe(1);
    expect(fixed.state.isSelected!.value).toBe(true);
    await fixed.chart.unmount();
  });

  it("nearest mode on a custom factory scale hits the drawn point nearest the pointer", async () => {
    const chart = await mountMarks(
      { tap: true, hitMode: "nearest" },
      () => null,
      { yScale: () => scaleSqrt() },
    );
    const { y, z } = chart.arg().points;
    const nearest = (px: number, py: number) => {
      let best = Infinity;
      let index = -1;
      y.forEach((_, d) => {
        for (const p of [y[d]!, z[d]!]) {
          const distance = Math.hypot(px - p.x, py - p.y!);
          if (distance < best) {
            best = distance;
            index = d;
          }
        }
      });
      return index;
    };
    let checked = 0;
    for (let px = 5; px < 300; px += 23) {
      for (let py = 5; py < 200; py += 17) {
        hold(px, py);
        expect(chart.state.matchedIndex.value).toBe(nearest(px, py));
        up(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
    await chart.chart.unmount();
  });

  it("Candlestick registers a box around body and wick: mark hits the wick above the body and misses beside it; lane hits", async () => {
    const rows: CandleRow[] = [0, 1, 2, 3, 4].map((x) => ({
      x,
      o: 10,
      h: 35,
      l: 5,
      c: 20,
    }));
    const mountCandles = async (target: "lane" | "mark") => {
      const state = createChartPressState(
        { x: 0, y: { o: 0, h: 0, l: 0, c: 0 } },
        makeMutable,
      );
      const seen: Seen = { registry: undefined, renders: 0 };
      const args: { current: CandleArg | null } = { current: null };
      const chart = await mountHeadless(
        hitModeCandles({
          rows,
          state,
          chartPressConfig: { tap: { target } },
          seen,
          onRender: (arg) => {
            args.current = arg;
          },
        }),
      );
      __flushReactions();
      return { chart, state, seen, points: () => args.current!.points };
    };

    const mark = await mountCandles("mark");
    expect(mark.seen.registry!.shapes.value).toHaveLength(5);
    const { h, c } = mark.points();
    const x = h[1]!.x;
    // On the wick, halfway between the body's top (close) and the high.
    const onWick = (h[1]!.y! + c[1]!.y!) / 2;
    tap(x, onWick);
    expect(mark.state.matchedIndex.value).toBe(1);
    expect(mark.state.isSelected!.value).toBe(true);
    // 5 px right of the 20 px candle box.
    tap(x + 15, onWick);
    expect(mark.state.isSelected!.value).toBe(false);
    // A candle is one mark: a tap on its body clears a selection made on
    // its low wick.
    const { l, o } = mark.points();
    tap(x, (l[1]!.y! + o[1]!.y!) / 2);
    expect(mark.state.isSelected!.value).toBe(true);
    tap(x, (o[1]!.y! + c[1]!.y!) / 2);
    expect(mark.state.isSelected!.value).toBe(false);
    await mark.chart.unmount();

    const lane = await mountCandles("lane");
    tap(x + 5, h[1]!.y! - 10);
    expect(lane.state.matchedIndex.value).toBe(1);
    expect(lane.state.isSelected!.value).toBe(true);
    await lane.chart.unmount();
  });

  describe("yIndex after a layout-only change", () => {
    // Category rule: datum 1 stacks z (10) on y (10) in a [0, 20] domain.
    const STACKED: HitModeRow[] = [0, 1, 2].map((x) => ({ x, y: 10, z: 10 }));
    // Point rule: y at 5 and z at 15, so a height change moves the stored
    // point onto the other key.
    const SPREAD: HitModeRow[] = [0, 1, 2].map((x) => ({ x, y: 5, z: 15 }));

    type Entry = "tap" | "selectOnRelease" | "selectAt";

    const mountLayout = async (
      rows: HitModeRow[],
      chartPressConfig: HitModePressConfig,
    ) => {
      const state = createState();
      const chartRef: HitModeRef = createRef();
      const args: { current: RenderArg | null } = { current: null };
      const render = (height: number) =>
        hitModeLayoutChart({
          rows,
          state,
          chartPressConfig,
          height,
          chartRef,
          onRender: (arg) => {
            args.current = arg;
          },
        });
      const chart = await mountHeadless(render(200));
      __flushReactions();
      return {
        chart,
        state,
        arg: () => args.current!,
        select: (entry: Entry, x: number, y: number) => {
          if (entry === "selectAt") {
            chartRef.current!.actions.selectAt(state, x, y);
          } else if (entry === "tap") {
            tap(x, y);
          } else {
            hold(x, y);
            up(true);
          }
        },
        resize: async (height: number) => {
          await chart.rerender(render(height));
          __flushReactions();
        },
      };
    };

    const configFor = (
      entry: Entry,
      hitMode: "category" | "nearest",
    ): HitModePressConfig =>
      entry === "tap"
        ? { tap: true, hitMode }
        : entry === "selectOnRelease"
          ? { selectOnRelease: true, hitMode }
          : { hitMode };

    it.each<Entry>(["tap", "selectOnRelease", "selectAt"])(
      "category: a %s on datum 1's bottom segment keeps yIndex 0 after the height changes",
      async (entry) => {
        const chart = await mountLayout(STACKED, configFor(entry, "category"));
        const { points, chartBounds } = chart.arg();
        const x = points.y[1]!.x;
        chart.select(entry, x, (points.y[1]!.y! + chartBounds.bottom) / 2);
        expect(chart.state.matchedIndex.value).toBe(1);
        expect(chart.state.yIndex.value).toBe(0);
        await chart.resize(600);
        expect(chart.state.isSelected!.value).toBe(true);
        expect(chart.state.matchedIndex.value).toBe(1);
        expect(chart.state.yIndex.value).toBe(0);
        await chart.chart.unmount();
      },
    );

    it.each<Entry>(["tap", "selectOnRelease", "selectAt"])(
      "point: a %s on datum 1's y point keeps yIndex 0 after the height changes",
      async (entry) => {
        const chart = await mountLayout(SPREAD, configFor(entry, "nearest"));
        const { y } = chart.arg().points;
        chart.select(entry, y[1]!.x, y[1]!.y!);
        expect(chart.state.matchedIndex.value).toBe(1);
        expect(chart.state.yIndex.value).toBe(0);
        await chart.resize(600);
        expect(chart.state.isSelected!.value).toBe(true);
        expect(chart.state.matchedIndex.value).toBe(1);
        expect(chart.state.yIndex.value).toBe(0);
        await chart.chart.unmount();
      },
    );
  });
});

describe("marks outside a CartesianChart", () => {
  it("Scatter and Candlestick render in a bare Skia tree without an error, as at 5091785", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const mounted = await mountHeadless(marksOutsideChart());
    await mounted.rerender(marksOutsideChart());
    expect(
      errors.mock.calls
        .map((args) => args.map(String).join(" "))
        .filter((message) => message.includes("must be used within")),
    ).toEqual([]);
    await mounted.unmount();
  });
});
