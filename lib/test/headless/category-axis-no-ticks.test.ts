import { makeMutable } from "react-native-reanimated";
import { describe, expect, it } from "vitest";
import type { ChartTransformState } from "../../src/shared/viewport/useChartTransformState";
import { identity4, setScale, setTranslate } from "../../src/utils/transform";
import { horizontalChart, verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import type { SceneNode } from "./utils/skiaInternals";

// `tickCount: 0` hides a category axis's labels and grid lines. Under a
// static viewport and a live transform the axis renders its ticks from the
// window list; an empty list must stay empty, at identity and after a pan
// or zoom.

const DATA = Array.from({ length: 10 }, (_, i) => ({ x: `c${i}`, y: i + 1 }));
const Y_KEYS: "y"[] = ["y"];

const transformState = (
  k: { x: number; y: number },
  t: { x: number; y: number },
): ChartTransformState => ({
  panActive: makeMutable(false),
  zoomActive: makeMutable(false),
  origin: makeMutable({ x: 0, y: 0 }),
  matrix: makeMutable(setTranslate(setScale(identity4, k.x, k.y), t.x, t.y)),
  offset: makeMutable(identity4),
  window: makeMutable<{ x: [number, number]; y: [number, number] }>({
    x: [0, 1],
    y: [0, 1],
  }),
  phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
});

const views = [
  ["at identity", 1, 0],
  ["after a pan", 1, -60],
  ["after a zoom", 2, -40],
] as const;

describe("a category axis with tickCount 0 under a live transform", () => {
  it.each(views)("draws no x label %s", async (_, k, t) => {
    const labels: unknown[] = [];
    const chart = await mountHeadless(
      verticalChart({
        data: DATA,
        xKey: "x",
        yKeys: Y_KEYS,
        explicitSize: { width: 300, height: 200 },
        headless: true,
        viewport: { x: [0, 4] },
        transformState: transformState({ x: k, y: 1 }, { x: t, y: 0 }),
        xAxis: {
          font: loadTestFont(),
          enableRescaling: true,
          tickCount: 0,
          formatXLabel: (label) => {
            labels.push(label);
            return String(label);
          },
        },
        children: () => null,
      }),
    );
    expect(labels).toEqual([]);
    await chart.unmount();
  });

  it.each(views)("draws no y label %s", async (_, k, t) => {
    const labels: unknown[] = [];
    const chart = await mountHeadless(
      horizontalChart({
        data: DATA,
        xKey: "x",
        yKeys: Y_KEYS,
        orientation: "horizontal",
        explicitSize: { width: 300, height: 200 },
        headless: true,
        viewport: { y: [0, 4] },
        transformState: transformState({ x: 1, y: k }, { x: 0, y: t }),
        yAxis: [
          {
            font: loadTestFont(),
            enableRescaling: true,
            tickCount: 0,
            formatYLabel: (label) => {
              labels.push(label);
              return String(label);
            },
          },
        ],
        children: () => null,
      }),
    );
    expect(labels).toEqual([]);
    await chart.unmount();
  });
});

/** The texts the scene renders (every rendered label, shown or not). */
const sceneTexts = (node: SceneNode, found: string[] = []) => {
  if (node.type === "skText") found.push(String(node.props?.text));
  for (const child of node.children ?? []) sceneTexts(child, found);
  return found;
};

describe("a fitted category axis whose static window holds no labelled category", () => {
  // Long labels fit every second category; the window [1, 1.6] holds none
  // of them, so the static list is empty, and a pan brings them in.
  const WIDE = Array.from({ length: 12 }, (_, i) => ({
    x: `${"W".repeat(40)}${i}`,
    y: i + 1,
  }));

  it.each([-80, -160])("renders x labels after a pan of %s", async (t) => {
    const chart = await mountHeadless(
      verticalChart({
        data: WIDE,
        xKey: "x",
        yKeys: Y_KEYS,
        explicitSize: { width: 160, height: 200 },
        headless: true,
        viewport: { x: [1, 1.6] },
        transformState: transformState({ x: 1, y: 1 }, { x: t, y: 0 }),
        xAxis: { font: loadTestFont(), enableRescaling: true },
        children: () => null,
      }),
    );
    const labels = sceneTexts(chart.scene()).filter((text) =>
      text.startsWith("WWW"),
    );
    expect(labels.length).toBeGreaterThan(0);
    await chart.unmount();
  });
});
