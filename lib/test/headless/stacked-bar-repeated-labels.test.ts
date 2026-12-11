import { createElement } from "react";
import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ChartPressState,
  HorizontalStackedBar,
  StackedBar,
} from "victory-native";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import {
  __lastPanGestureWith,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import { horizontalChart, verticalChart } from "./utils/chartElement";
import { getBarRects } from "./utils/barRects";
import { gestureCallbacks } from "./utils/gestureCallbacks";
import { mountHeadless } from "./utils/mountHeadless";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Each plotted row is its own stack, also when two rows share a label: two
// rows labelled "A" are two bars, each stacking only its own values.

const COLORS = ["#000001", "#000002"];
const ROWS = [
  { label: "A", a: 1, b: 10 },
  { label: "A", a: 2, b: 20 },
];
const SIZE = { width: 320, height: 240 };
const DOMAIN: [number, number] = [0, 40];

type Captured = { scale?: (value: number) => number };

const vertical = (captured: Captured, state?: PressState) =>
  verticalChart({
    data: ROWS,
    xKey: "label",
    yKeys: ["a", "b"],
    domain: { y: DOMAIN },
    explicitSize: SIZE,
    headless: true,
    chartPressState: state,
    chartPressConfig: state ? { tap: true } : undefined,
    children: ({ points, chartBounds, yScale }) => {
      captured.scale = yScale;
      return createElement(StackedBar, {
        points: [points.a, points.b],
        chartBounds,
        colors: COLORS,
      });
    },
  });

const horizontal = (captured: Captured) =>
  horizontalChart({
    orientation: "horizontal",
    data: ROWS,
    xKey: "label",
    yKeys: ["a", "b"],
    domain: { x: DOMAIN },
    explicitSize: SIZE,
    headless: true,
    children: ({ points, chartBounds, xScale }) => {
      captured.scale = xScale;
      return createElement(HorizontalStackedBar, {
        points: [points.a, points.b],
        chartBounds,
        colors: COLORS,
      });
    },
  });

/** Each series' segments, as [start, end] value-axis pixels, row by row. */
const segments = async (
  element: ReturnType<typeof vertical>,
  axis: "x" | "y",
) => {
  const scene = await recordSceneGraph(element);
  return COLORS.map((color) =>
    getBarRects((scene.paths[color] ?? []).join(" ")).map((rect) =>
      axis === "y" ? [rect.y1, rect.y0] : [rect.x0, rect.x1],
    ),
  );
};

describe("stacked bars with a repeated category label", () => {
  it("StackedBar stacks each row on its own", async () => {
    const captured: Captured = {};
    const [a, b] = await segments(vertical(captured), "y");
    const y = captured.scale!;
    const expected = [
      [
        [y(0), y(1)],
        [y(0), y(2)],
      ],
      [
        [y(1), y(11)],
        [y(2), y(22)],
      ],
    ];
    [a, b].forEach((series, s) =>
      series!.forEach(([start, end], row) => {
        expect(start).toBeCloseTo(expected[s]![row]![0]!, 3);
        expect(end).toBeCloseTo(expected[s]![row]![1]!, 3);
      }),
    );
  });

  it("HorizontalStackedBar stacks each row on its own", async () => {
    const captured: Captured = {};
    const [a, b] = await segments(horizontal(captured), "x");
    const x = captured.scale!;
    const expected = [
      [
        [x(0), x(1)],
        [x(0), x(2)],
      ],
      [
        [x(1), x(11)],
        [x(2), x(22)],
      ],
    ];
    [a, b].forEach((series, s) =>
      series!.forEach(([start, end], row) => {
        expect(start).toBeCloseTo(expected[s]![row]![0]!, 3);
        expect(end).toBeCloseTo(expected[s]![row]![1]!, 3);
      }),
    );
  });
});

type PressState = ChartPressState<{ x: string; y: { a: number; b: number } }>;

describe("a tap on a stacked bar with a repeated category label", () => {
  beforeEach(() => {
    __enableReactions(true);
    __recordPanGestures(true);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    __recordPanGestures(false);
    __enableReactions(false);
    vi.restoreAllMocks();
  });

  it("selects the segment drawn under it", async () => {
    const state: PressState = createChartPressState(
      { x: "", y: { a: 0, b: 0 } },
      makeMutable,
    );
    const captured: Captured = {};
    const chart = await mountHeadless(vertical(captured, state));
    __flushReactions();
    const scene = await recordSceneGraph(vertical({}));
    const [, second] = getBarRects((scene.paths[COLORS[1]!] ?? []).join(" "));
    const gesture = __lastPanGestureWith("onTouchesDown");
    if (!gesture) throw new Error("no press Pan gesture was built");
    const pan = gestureCallbacks(gesture);
    const x = (second!.x0 + second!.x1) / 2;
    const y = (second!.y0 + second!.y1) / 2;
    pan.onTouchesDown({ changedTouches: [{ id: 1, x, y }] });
    pan.onTouchesUp({ changedTouches: [{ id: 1 }] });
    pan.onFinalize({}, false);

    expect(state.isSelected!.value).toBe(true);
    expect(state.matchedIndex.value).toBe(1);
    expect(state.yIndex.value).toBe(1);
    await chart.unmount();
  });
});

describe("a stacked bar with a layer built by hand", () => {
  it("stacks it on the chart's layer by label", async () => {
    let y = (value: number) => value;
    const scene = await recordSceneGraph(
      verticalChart({
        data: [{ label: "A", a: 1, b: 10 }],
        xKey: "label",
        yKeys: ["a", "b"],
        domain: { y: DOMAIN },
        explicitSize: SIZE,
        headless: true,
        children: ({ points, chartBounds, yScale }) => {
          y = yScale;
          return createElement(StackedBar, {
            points: [points.a, points.b.map((point) => ({ ...point }))],
            chartBounds,
            colors: COLORS,
          });
        },
      }),
    );
    const [top] = getBarRects((scene.paths[COLORS[1]!] ?? []).join(" "));

    expect(top!.y1).toBeCloseTo(y(1), 3);
    expect(top!.y0).toBeCloseTo(y(11), 3);
  });
});

describe("a stacked bar with one point built by hand", () => {
  it("stacks every row by label", async () => {
    let y = (value: number) => value;
    const scene = await recordSceneGraph(
      verticalChart({
        data: [
          { label: "A", a: 1, b: 10 },
          { label: "B", a: 2, b: 20 },
        ],
        xKey: "label",
        yKeys: ["a", "b"],
        domain: { y: DOMAIN },
        explicitSize: SIZE,
        headless: true,
        children: ({ points, chartBounds, yScale }) => {
          y = yScale;
          return createElement(StackedBar, {
            points: [
              points.a,
              points.b.map((point, i) => (i === 1 ? { ...point } : point)),
            ],
            chartBounds,
            colors: COLORS,
          });
        },
      }),
    );
    const tops = getBarRects((scene.paths[COLORS[1]!] ?? []).join(" "));
    const atB = tops.reduce((a, b) => (b.x0 > a.x0 ? b : a));

    expect(atB.y1).toBeCloseTo(y(2), 3);
    expect(atB.y0).toBeCloseTo(y(22), 3);
  });
});

describe("a stacked bar on a second y axis", () => {
  it.each([
    ["alone", false],
    ["after an empty layer", true],
  ] as const)(
    "measures from that axis and has a width (%s)",
    async (_, leadingEmpty) => {
      let topOf20 = NaN;
      const scene = await recordSceneGraph(
        verticalChart({
          data: [{ label: "A", p: 0.5, s: 20 }],
          xKey: "label",
          yKeys: ["p", "s"],
          yAxis: [
            { yKeys: ["p"], domain: [0, 1] },
            { yKeys: ["s"], domain: [0, 100] },
          ],
          explicitSize: SIZE,
          headless: true,
          children: ({ points, chartBounds, yScale }) => {
            // Both axes span the same height: 20 of 100 is 0.2 of 1.
            topOf20 = yScale(0.2);
            return createElement(StackedBar, {
              points: leadingEmpty ? [[], points.s] : [points.s],
              chartBounds,
              colors: leadingEmpty ? COLORS : [COLORS[1]!],
            });
          },
        }),
      );
      const [bar] = getBarRects((scene.paths[COLORS[1]!] ?? []).join(" "));

      expect(bar!.y0).toBeCloseTo(topOf20, 3);
      expect(bar!.x1 - bar!.x0).toBeGreaterThan(0);
    },
  );
});
