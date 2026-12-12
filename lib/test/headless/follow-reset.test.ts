import { createElement, createRef, Fragment, type RefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type CartesianChartRef,
  type ChartBounds,
  type ChartTransformState,
  type PointsArray,
  useChartFollowState,
} from "victory-native";
import { getTransformComponents } from "../../src/utils/transform";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";

// A stream that follow mode moved several plot widths ahead, then its x
// values become categories, which follow mode cannot move by. A reset must
// show the categories, not go back to the old stream's live edge.

type Row = { x: number | string; y: number };
type Seen = {
  state: ChartTransformState | null;
  points: PointsArray | null;
  bounds: ChartBounds | null;
};
const newSeen = (): Seen => ({ state: null, points: null, bounds: null });

type ChartProps = {
  data: Row[];
  seen: Seen;
  chartRef?: RefObject<CartesianChartRef | null>;
};

const chart = (
  { data, seen, chartRef }: ChartProps,
  state: ChartTransformState,
) =>
  verticalChart({
    data,
    xKey: "x",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    transformState: state,
    ref: chartRef,
    children: ({ points, chartBounds }) => {
      seen.points = points.y;
      seen.bounds = chartBounds;
      return null;
    },
  });

const Live = (props: ChartProps) => {
  const { state } = useChartFollowState({ span: 10 });
  props.seen.state = state;
  return chart(props, state);
};

/**
 * A follow state shared by a streaming chart and a category chart, each
 * shown or not. The category chart holds the ref.
 */
const Pair = (props: {
  live: ChartProps | null;
  categorical: ChartProps | null;
}) => {
  const { state } = useChartFollowState({ span: 10 });
  if (props.live) props.live.seen.state = state;
  if (props.categorical) props.categorical.seen.state = state;
  return createElement(
    Fragment,
    null,
    props.live ? chart(props.live, state) : null,
    props.categorical ? chart(props.categorical, state) : null,
  );
};

const numbers = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({ x: i, y: i % 3 }));
const categories = (): Row[] => ["a", "b", "c"].map((x, i) => ({ x, y: i }));

/** Whether every point is drawn inside the plot, after the live matrix. */
const drawnOnPlot = (seen: Seen) => {
  const { scaleX, translateX } = getTransformComponents(
    seen.state!.matrix.value,
  );
  return seen.points!.every((point) => {
    const x = point.x * scaleX + translateX;
    return x >= seen.bounds!.left - 1e-6 && x <= seen.bounds!.right + 1e-6;
  });
};

describe("a reset after the followed stream becomes categorical", () => {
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

  it("shows the whole plot when no chart can follow", async () => {
    const seen = newSeen();
    const chartRef = createRef<CartesianChartRef>();
    const mounted = await mountHeadless(
      createElement(Live, { data: numbers(11), seen, chartRef }),
    );
    await mounted.flushEffects();
    for (let count = 12; count <= 31; count++) {
      await mounted.rerender(
        createElement(Live, { data: numbers(count), seen, chartRef }),
      );
      await mounted.flushEffects();
      frames(6);
    }
    frames(60);
    // The base is x 0 to 10, so the live edge near x 30 is near 3.
    expect(seen.state!.window.value.x[1]).toBeGreaterThan(2.5);

    await mounted.rerender(
      createElement(Live, { data: categories(), seen, chartRef }),
    );
    await mounted.flushEffects();
    frames(10);
    chartRef.current!.actions.resetViewport();
    __flushReactions();
    frames(60);

    expect(seen.state!.window.value.x).toEqual([0, 1]);
    expect(seen.state!.phase.value).toBe("idle");
    expect(drawnOnPlot(seen)).toBe(true);
    await mounted.unmount();
  });

  it.each([
    ["the streaming chart unmounts next to a category chart", true],
    ["a category chart mounts after the streaming chart unmounts", false],
  ])("shows the whole plot when %s", async (_, together) => {
    const liveSeen = newSeen();
    const seen = newSeen();
    const chartRef = createRef<CartesianChartRef>();
    const categorical = { data: categories(), seen, chartRef };
    const live = (count: number) => ({ data: numbers(count), seen: liveSeen });
    const mounted = await mountHeadless(
      createElement(Pair, {
        live: live(11),
        categorical: together ? categorical : null,
      }),
    );
    await mounted.flushEffects();
    for (let count = 12; count <= 31; count++) {
      await mounted.rerender(
        createElement(Pair, {
          live: live(count),
          categorical: together ? categorical : null,
        }),
      );
      await mounted.flushEffects();
      frames(6);
    }
    frames(60);
    expect(liveSeen.state!.window.value.x[1]).toBeGreaterThan(2.5);

    await mounted.rerender(createElement(Pair, { live: null, categorical }));
    await mounted.flushEffects();
    frames(10);
    chartRef.current!.actions.resetViewport();
    __flushReactions();
    frames(60);

    expect(seen.state!.window.value.x).toEqual([0, 1]);
    expect(seen.state!.phase.value).toBe("idle");
    expect(drawnOnPlot(seen)).toBe(true);
    await mounted.unmount();
  });
});
