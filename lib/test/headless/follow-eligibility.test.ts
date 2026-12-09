import { createElement, Fragment } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ChartBounds,
  type ChartTransformState,
  type PointsArray,
  useChartFollowState,
} from "victory-native";
import { isChartFollowInternal } from "../../src/shared/viewport/useChartFollowState";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";

// Follow mode moves an x window by number. A chart whose x axis places
// values by index (dates without a time scale, numeric-looking strings) or
// on a log scale ignores it, and never claims the shared anchor.

type Seen = {
  state: ChartTransformState | null;
  points: PointsArray | null;
  bounds: ChartBounds | null;
};
const newSeen = (): Seen => ({ state: null, points: null, bounds: null });

const DAY = 86_400_000;
const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * DAY);

type Row = { x: number | string | Date; y: number };

type ChartProps = {
  data: Row[];
  seen: Seen;
  state: ChartTransformState;
  xScale?: "time" | "utc";
  legacyLog?: boolean;
};

const Chart = ({ data, seen, state, xScale, legacyLog }: ChartProps) =>
  verticalChart({
    data,
    xKey: "x",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    transformState: state,
    xAxis: xScale ? { scale: xScale } : undefined,
    axisOptions: legacyLog
      ? { axisScales: { xAxisScale: "log", yAxisScale: "linear" } }
      : undefined,
    children: ({ points, chartBounds }) => {
      seen.points = points.y;
      seen.bounds = chartBounds;
      return null;
    },
  });

const Live = (
  props: Omit<ChartProps, "state"> & { span: number; delay?: number },
) => {
  const { state } = useChartFollowState({
    span: props.span,
    delay: props.delay,
  });
  props.seen.state = state;
  return Chart({ ...props, state });
};

/** Two charts on one follow state; the first mounts first. */
const Shared = ({
  first,
  second,
}: {
  first: Omit<ChartProps, "state">;
  second: Omit<ChartProps, "state">;
}) => {
  const { state } = useChartFollowState({ span: 10 });
  first.seen.state = state;
  second.seen.state = state;
  return createElement(
    Fragment,
    null,
    Chart({ ...first, state }),
    Chart({ ...second, state }),
  );
};

const anchorOf = (seen: Seen) => {
  const follow = seen.state?.follow;
  return follow && isChartFollowInternal(follow) ? follow.anchor : undefined;
};

/** Whether every point is drawn inside the plot. */
const onPlot = (seen: Seen) =>
  seen.points!.every(
    (point) =>
      point.x >= seen.bounds!.left - 1e-6 &&
      point.x <= seen.bounds!.right + 1e-6,
  );

const followWarnings = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.filter((call) => String(call[0]).includes("follow"));

describe("follow mode on an x axis that does not place values by number", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it("leaves dates on an index-spaced axis where the categories put them", async () => {
    const seen = newSeen();
    const data = [
      { x: day(0), y: 1 },
      { x: day(1), y: 2 },
    ];
    const chart = await mountHeadless(
      createElement(Live, { data, seen, span: DAY }),
    );

    expect(onPlot(seen)).toBe(true);
    expect(anchorOf(seen)).toBeNull();
    expect(followWarnings(warn)).toHaveLength(1);
    await chart.unmount();
  });

  it("leaves numeric-looking string categories where they are", async () => {
    const seen = newSeen();
    const data = [
      { x: "2024", y: 1 },
      { x: "2025", y: 2 },
    ];
    const chart = await mountHeadless(
      createElement(Live, { data, seen, span: 1 }),
    );

    expect(onPlot(seen)).toBe(true);
    expect(anchorOf(seen)).toBeNull();
    await chart.unmount();
  });

  it("lets go of the window when numeric data becomes categorical", async () => {
    const seen = newSeen();
    const numeric = [
      { x: 100, y: 1 },
      { x: 101, y: 2 },
    ];
    const chart = await mountHeadless(
      createElement(Live, { data: numeric, seen, span: 10 }),
    );
    expect(anchorOf(seen)).toBe(101);

    const categorical = [
      { x: "a", y: 1 },
      { x: "b", y: 2 },
      { x: "c", y: 3 },
    ];
    await chart.rerender(
      createElement(Live, { data: categorical, seen, span: 10 }),
    );

    expect(onPlot(seen)).toBe(true);
    expect(followWarnings(warn)).toHaveLength(1);
    await chart.unmount();
  });

  it("ignores follow under the deprecated log x scale setting", async () => {
    const seen = newSeen();
    const data = [
      { x: 1, y: 1 },
      { x: 10, y: 2 },
      { x: 100, y: 3 },
    ];
    const chart = await mountHeadless(
      createElement(Live, { data, seen, span: 50, legacyLog: true }),
    );

    expect(onPlot(seen)).toBe(true);
    expect(anchorOf(seen)).toBeNull();
    await chart.unmount();
  });

  it("does not claim a shared anchor before a chart that can follow", async () => {
    const first = {
      data: [
        { x: day(0), y: 1 },
        { x: day(1), y: 2 },
      ],
      seen: newSeen(),
    };
    const second = {
      data: [
        { x: 40, y: 1 },
        { x: 50, y: 2 },
      ],
      seen: newSeen(),
    };
    const chart = await mountHeadless(createElement(Shared, { first, second }));

    expect(anchorOf(second.seen)).toBe(50);
    expect(onPlot(first.seen)).toBe(true);
    await chart.unmount();
  });

  it("still follows dates on a time axis", async () => {
    const seen = newSeen();
    const data = [0, 1, 2, 3].map((i) => ({ x: day(i), y: i }));
    const chart = await mountHeadless(
      createElement(Live, { data, seen, span: 2 * DAY, xScale: "utc" }),
    );

    expect(anchorOf(seen)).toBe(day(3).getTime());
    expect(followWarnings(warn)).toHaveLength(0);
    await chart.unmount();
  });
});

describe("a shared follow state whose first chart stops following", () => {
  let callbacks: ((timestamp: number) => void)[] = [];
  let now = 0;
  const frames = (count: number) => {
    for (let i = 0; i < count; i++) {
      const due = callbacks;
      callbacks = [];
      now += 16;
      due.forEach((callback) => callback(now));
      __flushReactions();
    }
  };
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    __enableReactions(true);
    callbacks = [];
    now = 0;
    vi.stubGlobal(
      "requestAnimationFrame",
      (callback: (timestamp: number) => void) => callbacks.push(callback),
    );
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    __enableReactions(false);
    vi.unstubAllGlobals();
    warn.mockRestore();
  });

  const numbers = (count: number): Row[] =>
    Array.from({ length: count }, (_, i) => ({ x: i, y: i % 3 }));

  it("follows the other chart's new data", async () => {
    const first = { data: numbers(11), seen: newSeen() };
    const second = { data: numbers(11), seen: newSeen() };
    const chart = await mountHeadless(createElement(Shared, { first, second }));
    await chart.flushEffects();
    frames(5);
    expect(anchorOf(second.seen)).toBe(10);
    expect(second.seen.state!.window.get().x[1]).toBeCloseTo(1, 6);

    // The first chart becomes categorical, then the second streams a point
    // every 100 ms.
    const categorical = {
      data: ["a", "b", "c"].map((x, i) => ({ x, y: i })),
      seen: first.seen,
    };
    for (let count = 11; count <= 21; count++) {
      await chart.rerender(
        createElement(Shared, {
          first: categorical,
          second: { data: numbers(count), seen: second.seen },
        }),
      );
      await chart.flushEffects();
      frames(6);
    }
    frames(60);

    // The base is x 0 to 10, so x 20 is at 2 of the plot. The view runs a
    // little behind the newest point.
    expect(anchorOf(second.seen)).toBe(10);
    expect(second.seen.state!.window.get().x[1]).toBeGreaterThan(1.7);
    await chart.unmount();
  });

  it("moves to the other chart's data when that data has stopped changing", async () => {
    // Both charts stream; the first is the source, so the view follows its
    // newest x, 10 behind the second's.
    const first = { data: numbers(11), seen: newSeen() };
    const second = { data: numbers(21), seen: newSeen() };
    const chart = await mountHeadless(createElement(Shared, { first, second }));
    await chart.flushEffects();
    let latest = second;
    for (let count = 12; count <= 16; count++) {
      latest = { data: numbers(count + 10), seen: second.seen };
      await chart.rerender(
        createElement(Shared, {
          first: { data: numbers(count), seen: first.seen },
          second: latest,
        }),
      );
      await chart.flushEffects();
      frames(6);
    }
    frames(60);
    expect(second.seen.state!.window.get().x[1]).toBeLessThan(1.6);

    // The first chart becomes categorical; the second's data stays as it is.
    await chart.rerender(
      createElement(Shared, {
        first: {
          data: ["a", "b", "c"].map((x, i) => ({ x, y: i })),
          seen: first.seen,
        },
        second: latest,
      }),
    );
    await chart.flushEffects();
    frames(60);

    // x 25 is at 2.5 of the plot.
    expect(second.seen.state!.window.get().x[1]).toBeGreaterThan(2.2);
  });
});
