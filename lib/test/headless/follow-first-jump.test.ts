import { createElement, Fragment } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ChartTransformState,
  type PointsArray,
  useChartFollowState,
} from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";

// Follow mode measures the data's rate from arrivals. Before there is a
// rate, a jump far past the view must still bring the view to the new data,
// with no further arrival.

type Row = { x: number | string; y: number };
const rows = (count: number, from = 0): Row[] =>
  Array.from({ length: count }, (_, i) => ({ x: from + i, y: (from + i) % 3 }));
const categories = (): Row[] => ["a", "b", "c"].map((x, i) => ({ x, y: i }));

type Seen = { state: ChartTransformState | null; points: PointsArray | null };
const newSeen = (): Seen => ({ state: null, points: null });

const chart = (data: Row[], seen: Seen, state: ChartTransformState) =>
  verticalChart({
    data,
    xKey: "x",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    transformState: state,
    children: ({ points }) => {
      seen.points = points.y;
      return null;
    },
  });

const Live = ({ data, seen }: { data: Row[]; seen: Seen }) => {
  const { state } = useChartFollowState({ span: 10 });
  seen.state = state;
  return chart(data, seen, state);
};

type Member = { data: Row[]; seen: Seen };
const Shared = ({ first, second }: { first: Member; second: Member }) => {
  const { state } = useChartFollowState({ span: 10 });
  first.seen.state = state;
  second.seen.state = state;
  return createElement(
    Fragment,
    null,
    chart(first.data, first.seen, state),
    chart(second.data, second.seen, state),
  );
};

describe("follow mode before it has measured a rate", () => {
  let callbacks: ((timestamp: number) => void)[] = [];
  let now = 0;
  /** Frames of 16 ms. */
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

  it("eases onto data that jumps far ahead in one commit", async () => {
    const seen = newSeen();
    const mounted = await mountHeadless(
      createElement(Live, { data: rows(11), seen }),
    );
    await mounted.flushEffects();
    frames(5);
    const state = seen.state!;
    expect(state.window.value.x[1]).toBeCloseTo(1, 6);

    // x 50 to 60 on a base of x 0 to 10: the live edge is at 6.
    await mounted.rerender(createElement(Live, { data: rows(11, 50), seen }));
    await mounted.flushEffects();
    frames(10);
    const midway = state.window.value.x[1];
    expect(midway).toBeGreaterThan(1.5);
    expect(midway).toBeLessThan(6 - 1e-3);

    frames(15);
    expect(state.window.value.x[0]).toBeCloseTo(5, 6);
    expect(state.window.value.x[1]).toBeCloseTo(6, 6);
    // With no rate yet, it stays at the live edge.
    frames(60);
    expect(state.window.value.x[1]).toBeCloseTo(6, 6);
    await mounted.unmount();
  });

  it("eases onto a still peer's data ahead of the view when the source stops following", async () => {
    const first = { data: rows(11), seen: newSeen() };
    const second = { data: rows(11), seen: newSeen() };
    const mounted = await mountHeadless(
      createElement(Shared, { first, second }),
    );
    await mounted.flushEffects();
    frames(5);

    // The second chart's data runs to x 40 while the first is the source.
    const ahead = { data: rows(41), seen: second.seen };
    await mounted.rerender(createElement(Shared, { first, second: ahead }));
    await mounted.flushEffects();
    frames(5);
    const state = second.seen.state!;
    expect(state.window.value.x[1]).toBeCloseTo(1, 6);

    // The first chart becomes categorical; the second's data stays put.
    await mounted.rerender(
      createElement(Shared, {
        first: { data: categories(), seen: first.seen },
        second: ahead,
      }),
    );
    await mounted.flushEffects();
    frames(30);

    // x 40 on a base of x 0 to 10 is at 4.
    expect(state.window.value.x[1]).toBeCloseTo(4, 6);
    await mounted.unmount();
  });
});
