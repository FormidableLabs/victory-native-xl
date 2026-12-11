import { describe, expect, it } from "vitest";
import type { PieSliceData } from "victory-native";
import { getFontGlyphWidth } from "../../src/utils/getFontGlyphWidth";
import {
  CHILD_COLOR,
  PROP_COLOR,
  renderNumberLabelPieChart,
  renderPieLabelPropChart,
} from "./fixtures/pieLabelProp";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// `Pie.Slice`'s `label` prop draws the slice's label as a `Pie.Label` child
// with the same props does. A `Pie.Label` child replaces it.

const font = loadTestFont();
const RADIAN = Math.PI / 180;

/** Where a label sits: `offset` of the radius out along the mid angle. */
const expectLabels = (
  texts: (string | number)[][],
  slices: PieSliceData[],
  offset: number,
  textOf: (slice: PieSliceData) => string,
) => {
  expect(texts).toHaveLength(slices.length);
  texts.forEach(([text, x, y], i) => {
    const slice = slices[i]!;
    const mid = ((slice.startAngle + slice.endAngle) / 2) * RADIAN;
    const r = slice.radius * offset;
    const label = textOf(slice);
    expect(text).toBe(label);
    expect(Number(x)).toBeCloseTo(
      slice.center.x + r * Math.cos(mid) - getFontGlyphWidth(label, font) / 2,
      3,
    );
    expect(Number(y)).toBeCloseTo(slice.center.y + r * Math.sin(mid), 3);
  });
};

describe("Pie.Slice label prop", () => {
  it("draws one label per slice, and a Pie.Label child replaces it", async () => {
    const slices: PieSliceData[] = [];
    const scene = await recordSceneGraph(
      renderPieLabelPropChart("prop", font, slices),
    );
    expectLabels(
      scene.texts[PROP_COLOR] ?? [],
      slices.slice(-4),
      0.7,
      (slice) => slice.label,
    );

    const withChild = await recordSceneGraph(
      renderPieLabelPropChart("child", font, []),
    );
    expect(withChild.texts[PROP_COLOR]).toBeUndefined();
    expect(withChild.texts[CHILD_COLOR]).toHaveLength(4);
  });

  it("takes the label's text from the prop, at the default offset", async () => {
    const slices: PieSliceData[] = [];
    const scene = await recordSceneGraph(
      renderPieLabelPropChart("text", font, slices),
    );
    expectLabels(
      scene.texts[PROP_COLOR] ?? [],
      slices.slice(-4),
      0.5,
      (slice) => `${slice.value} items`,
    );
  });

  it("draws a number label as its text, centred on its point", async () => {
    const slices: PieSliceData[] = [];
    const scene = await recordSceneGraph(
      renderNumberLabelPieChart(font, slices),
    );
    const drawn = slices.slice(-4);
    expect(drawn.map((slice) => slice.label)).toEqual([
      "2021",
      "2022",
      "2023",
      "2024",
    ]);
    expectLabels(
      scene.texts[PROP_COLOR] ?? [],
      drawn,
      0.5,
      (slice) => slice.label,
    );
  });
});
