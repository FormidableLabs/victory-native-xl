import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import {
  type ChartBounds,
  type ChartTransformState,
  type PointsArray,
  useChartFollowState,
} from "victory-native";
import { setTranslate } from "../../src/utils/transform";
import { orientedChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";
import { scenePoint } from "./utils/sceneProps";
import type { SceneNode } from "./utils/skiaInternals";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";

// Follow mode moves the view on the UI thread; a commit of new data must
// never move it. The chart's x base is fixed at the first data, so the
// points already drawn keep their pixels and the matrix stays as it was.

type Row = { t: number; y: number };
const rows = (count: number, from = 0): Row[] =>
  Array.from({ length: count }, (_, i) => ({ t: from + i, y: (from + i) % 3 }));
const GRID = "#00ff00";

type Seen = {
  state: ChartTransformState | null;
  points: PointsArray | null;
  bounds: ChartBounds | null;
};

const Live = ({
  data,
  span,
  delay,
  seen,
  horizontal = false,
}: {
  data: Row[];
  span: number;
  delay?: number;
  seen: Seen;
  horizontal?: boolean;
}) => {
  const { state } = useChartFollowState({ span, delay });
  seen.state = state;
  return orientedChart({
    data,
    xKey: "t",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    orientation: horizontal ? "horizontal" : "vertical",
    transformState: state,
    yAxis: [{ lineColor: GRID, lineWidth: 1 }],
    children: ({ points, chartBounds }) => {
      seen.points = points.y;
      seen.bounds = chartBounds;
      return null;
    },
  });
};

const xs = (points: PointsArray | null) => points!.map((point) => point.x);

/** `[x1, y1, x2, y2]` of each horizontal line drawn in the grid color. */
const gridLines = (node: SceneNode, found: number[][] = []) => {
  const props = node.props ?? {};
  if (node.type === "skLine" && props.color === GRID) {
    const p1 = scenePoint(props.p1);
    const p2 = scenePoint(props.p2);
    if (p1.y === p2.y) found.push([p1.x, p1.y, p2.x, p2.y]);
  }
  for (const child of node.children ?? []) gridLines(child, found);
  return found;
};

describe("follow mode", () => {
  afterEach(() => __enableReactions(false));

  it("shows `span` of x ending `delay` behind the first newest x", async () => {
    const seen: Seen = { state: null, points: null, bounds: null };
    const chart = await mountHeadless(
      createElement(Live, { data: rows(11), span: 8, delay: 2, seen }),
    );
    const { left, right } = seen.bounds!;

    // Newest x 10, delay 2: the base is [0, 8].
    expect(seen.points![0]!.x).toBeCloseTo(left, 6);
    expect(seen.points![8]!.x).toBeCloseTo(right, 6);
    await chart.unmount();
  });

  it("keeps the points drawn and the matrix where they were when data arrives", async () => {
    __enableReactions(true);
    const seen: Seen = { state: null, points: null, bounds: null };
    const chart = await mountHeadless(
      createElement(Live, { data: rows(11), span: 10, seen }),
    );
    __flushReactions();
    const before = xs(seen.points);
    const matrix = seen.state!.matrix.get();
    const window = seen.state!.window.get();

    for (const count of [12, 13, 20, 40]) {
      await chart.rerender(
        createElement(Live, { data: rows(count), span: 10, seen }),
      );
      __flushReactions();
      expect(xs(seen.points).slice(0, before.length)).toEqual(before);
      expect(seen.state!.matrix.get()).toEqual(matrix);
      expect(seen.state!.window.get()).toEqual(window);
      expect(seen.state!.follow!.following.get()).toBe(true);
    }
    await chart.unmount();
  });

  it("draws the y grid lines across the plot after the oldest x leaves the base", async () => {
    const seen: Seen = { state: null, points: null, bounds: null };
    const chart = await mountHeadless(
      createElement(Live, { data: rows(11), span: 10, seen }),
    );
    // The base is [0, 10]; the window of data moves past it.
    for (const from of [5, 15]) {
      await chart.rerender(
        createElement(Live, { data: rows(11, from), span: 10, seen }),
      );
      const { left, right } = seen.bounds!;
      const grid = gridLines(chart.scene());
      expect(grid.length).toBeGreaterThan(0);
      for (const [x1, , x2] of grid) {
        expect(Math.min(x1!, x2!)).toBeLessThanOrEqual(left);
        expect(Math.max(x1!, x2!)).toBeGreaterThanOrEqual(right);
      }
    }
    await chart.unmount();
  });

  it("leaves `following` alone on a chart that cannot follow", async () => {
    __enableReactions(true);
    const seen: Seen = { state: null, points: null, bounds: null };
    const chart = await mountHeadless(
      createElement(Live, { data: rows(11), span: 10, seen, horizontal: true }),
    );
    __flushReactions();
    const { matrix } = seen.state!;
    matrix.value = setTranslate(matrix.value, matrix.value[3]! - 8, 0);
    __flushReactions();
    await chart.flushEffects();
    __flushReactions();

    expect(seen.state!.follow!.following.get()).toBe(true);
    await chart.unmount();
  });
});
