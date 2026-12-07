import { describe, expect, it } from "vitest";
import { downsampleTicks } from "../../src/utils/tickHelpers";
import { type ChartOverrides, verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph, type SceneText } from "./utils/recordSceneGraph";

const X_LABEL = "#000003";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Overrides = ChartOverrides<{ x: string; y: number }, "x", "y">;

const render = (
  labels: string[],
  width: number,
  xAxis: Overrides["xAxis"] = {},
  chart: Overrides = {},
) => {
  const font = loadTestFont();
  return recordSceneGraph(
    verticalChart({
      data: labels.map((x, i) => ({ x, y: i + 1 })),
      xKey: "x",
      yKeys: ["y"],
      explicitSize: { width, height: 200 },
      headless: true,
      children: () => null,
      xAxis: { font, labelColor: X_LABEL, ...xAxis },
      ...chart,
    }),
  );
};

const drawnLabels = (texts: SceneText[] | undefined) =>
  (texts ?? []).map(([text, x]) => ({ text: String(text), x }));

describe("category x labels without tickCount", () => {
  it("draws every category when the labels fit", async () => {
    const scene = await render(DAYS, 320);
    expect(drawnLabels(scene.texts[X_LABEL]).map(({ text }) => text)).toEqual(
      DAYS,
    );
  });

  it("thins the labels so they do not overlap", async () => {
    const font = loadTestFont();
    const labels = Array.from(
      { length: 12 },
      (_, i) => `Category ${String(i + 1).padStart(2, "0")}`,
    );
    const scene = await render(labels, 200);
    const drawn = drawnLabels(scene.texts[X_LABEL]);
    expect(drawn.length).toBeGreaterThan(0);
    const width = font.measureText(labels[0]!).width;
    for (let i = 1; i < drawn.length; i++) {
      expect(drawn[i]!.x - drawn[i - 1]!.x).toBeGreaterThanOrEqual(width);
    }
  });

  it("measures every category of a long list", async () => {
    const font = loadTestFont();
    // Short labels at the indexes a 100-label sample measures, long ones
    // elsewhere.
    const indexes = Array.from({ length: 250 }, (_, i) => i);
    const sampled = new Set(downsampleTicks(indexes, 100));
    const labels = indexes.map((i) =>
      sampled.has(i) ? `${i}` : `Category ${String(i).padStart(3, "0")}`,
    );
    const scene = await render(labels, 600);
    const drawn = drawnLabels(scene.texts[X_LABEL]);
    expect(drawn.length).toBeGreaterThan(1);
    for (let i = 1; i < drawn.length; i++) {
      const previous = font.measureText(drawn[i - 1]!.text).width;
      expect(drawn[i]!.x - drawn[i - 1]!.x).toBeGreaterThanOrEqual(previous);
    }
  });

  it("thins to every Nth category from the first", async () => {
    const labels = Array.from(
      { length: 12 },
      (_, i) => `Category ${String(i + 1).padStart(2, "0")}`,
    );
    const scene = await render(labels, 360);
    const drawn = drawnLabels(scene.texts[X_LABEL]).map(({ text }) =>
      labels.indexOf(text),
    );
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn.length).toBeLessThan(labels.length);
    const stride = drawn[1]! - drawn[0]!;
    expect(drawn).toEqual(drawn.map((_, i) => i * stride));
  });

  it("keeps the same categories labelled when the viewport pans", async () => {
    const labels = Array.from(
      { length: 24 },
      (_, i) => `Category ${String(i + 1).padStart(2, "0")}`,
    );
    const shown = async (x: [number, number]) =>
      drawnLabels(
        (await render(labels, 200, {}, { viewport: { x } })).texts[X_LABEL],
      ).map(({ text }) => labels.indexOf(text));
    const first = await shown([0.5, 9.5]);
    const panned = await shown([1.5, 10.5]);
    expect(first.length).toBeGreaterThan(1);
    const stride = first[1]! - first[0]!;
    expect(stride).toBeGreaterThan(1);
    for (const index of [...first, ...panned]) {
      expect(index % stride).toBe(0);
    }
  });

  it("keeps the same stride at every viewport offset", async () => {
    const font = loadTestFont();
    const labels = Array.from(
      { length: 24 },
      (_, i) => `Category ${String(i + 1).padStart(2, "0")}`,
    );
    const width = font.measureText(labels[0]!).width;
    const strides = new Set<number>();
    for (let offset = 0; offset <= 2; offset += 0.125) {
      const drawn = drawnLabels(
        (
          await render(
            labels,
            200,
            {},
            {
              viewport: { x: [offset, offset + 9] },
            },
          )
        ).texts[X_LABEL],
      );
      const indexes = drawn.map(({ text }) => labels.indexOf(text));
      for (let i = 1; i < drawn.length; i++) {
        strides.add(indexes[i]! - indexes[i - 1]!);
        expect(drawn[i]!.x - drawn[i - 1]!.x).toBeGreaterThanOrEqual(width);
      }
    }
    expect([...strides]).toHaveLength(1);
  });

  it("keeps a tickCount that is set", async () => {
    const scene = await render(DAYS, 320, { tickCount: 3 });
    expect(drawnLabels(scene.texts[X_LABEL])).toHaveLength(3);
  });
});
