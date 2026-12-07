import { createRef } from "react";
import { makeMutable } from "react-native-reanimated";
import { describe, expect, it } from "vitest";
import type { PointsArray } from "victory-native";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import {
  AXIS_COLORS,
  INHERITED_KEY_DATA,
  renderInheritedKeyBar,
  renderSecondaryAxisBars,
  renderSecondaryAxisStackPress,
  SECONDARY_AXIS_DATA,
  type SecondaryAxisCapture,
  type SecondaryAxisPressLayout,
  type SecondaryAxisPressRef,
  VOL_LABEL_COLOR,
} from "./fixtures/secondaryAxisBars";
import { getBarRects } from "./utils/barRects";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// A bar takes its value scale from the y axis of its points' key, not from
// the first y axis.

// float32 path coordinates.
const PX = 3;

/**
 * The second axis is linear: its pixel for any value, from two `vol` points.
 * Its 0 must differ from the first axis's, or a test shows nothing.
 */
const getSecondScale = (capture: SecondaryAxisCapture, vol: PointsArray) => {
  const [a, b] = [vol[1]!, vol[3]!];
  const [pa, pb] = [Number(a.y), Number(b.y)];
  const [va, vb] = [Number(a.yValue), Number(b.yValue)];
  const secondScale = (v: number) => pa + ((pb - pa) * (v - va)) / (vb - va);
  expect(Math.abs(secondScale(0) - capture.firstZero!)).toBeGreaterThan(20);
  return secondScale;
};

const render = async (
  mark: "Bar" | "BarGroup" | "StackedBar",
  options?: Parameters<typeof renderSecondaryAxisBars>[2],
) => {
  const capture: SecondaryAxisCapture = {};
  const scene = await recordSceneGraph(
    renderSecondaryAxisBars(mark, capture, options),
  );
  const secondScale = getSecondScale(capture, capture.points!.vol);
  return { scene, capture, secondScale };
};

const expectSpans = (svg: string, spans: [number, number][]) => {
  const rects = getBarRects(svg);
  expect(rects).toHaveLength(spans.length);
  rects.forEach((rect, i) => {
    const [from, to] = spans[i]!;
    expect(rect.y0).toBeCloseTo(Math.min(from, to), PX);
    expect(rect.y1).toBeCloseTo(Math.max(from, to), PX);
  });
};

describe("bars on a second y axis", () => {
  it("a Bar starts at that axis's zero", async () => {
    const { scene, secondScale } = await render("Bar");
    expectSpans(
      scene.paths[AXIS_COLORS.vol]![0]!,
      SECONDARY_AXIS_DATA.map(({ vol }) => [secondScale(0), secondScale(vol)]),
    );
  });

  it("a key listed on two axes measures from the last one", async () => {
    const { scene, secondScale } = await render("Bar", {
      layout: "lastWins",
      barKey: "temp",
    });
    expectSpans(
      scene.paths[AXIS_COLORS.temp]![0]!,
      SECONDARY_AXIS_DATA.map(({ temp }) => [
        secondScale(0),
        secondScale(temp),
      ]),
    );
  });

  it("a key named like an Object.prototype member stays on its axis", async () => {
    const capture: SecondaryAxisCapture = {};
    const scene = await recordSceneGraph(renderInheritedKeyBar(capture));
    getSecondScale(capture, capture.inheritedVolPoints!);
    expect(capture.inheritedPoints).toHaveLength(INHERITED_KEY_DATA.length);
    expectSpans(
      scene.paths[AXIS_COLORS.temp]![0]!,
      capture.inheritedPoints!.map((p) => [capture.firstZero!, Number(p.y)]),
    );
  });

  it("a BarGroup child's side labels center between its value and its axis's zero", async () => {
    const font = loadTestFont();
    const { scene, secondScale } = await render("BarGroup", { font });
    const texts = scene.texts[VOL_LABEL_COLOR]!;
    expect(texts).toHaveLength(SECONDARY_AXIS_DATA.length);
    SECONDARY_AXIS_DATA.forEach(({ vol }, i) => {
      const [, , y] = texts[i]!;
      expect(y).toBeCloseTo(
        (secondScale(vol) + secondScale(0)) / 2 + font.getSize() / 3,
        PX,
      );
    });
  });

  it("each BarGroup child starts at its own axis's zero", async () => {
    const { scene, capture, secondScale } = await render("BarGroup");
    expectSpans(
      scene.paths[AXIS_COLORS.temp]![0]!,
      capture.points!.temp.map((p) => [capture.firstZero!, Number(p.y)]),
    );
    expectSpans(
      scene.paths[AXIS_COLORS.vol]![0]!,
      SECONDARY_AXIS_DATA.map(({ vol }) => [secondScale(0), secondScale(vol)]),
    );
  });

  it("a StackedBar stacks in that axis's units", async () => {
    const { scene, secondScale } = await render("StackedBar");
    const lower = scene.paths[AXIS_COLORS.vol]!;
    const upper = scene.paths[AXIS_COLORS.vol2]!;
    SECONDARY_AXIS_DATA.forEach(({ vol, vol2 }, i) => {
      expectSpans(lower[i]!, [[secondScale(0), secondScale(vol)]]);
      expectSpans(upper[i]!, [[secondScale(vol), secondScale(vol + vol2)]]);
    });
  });
});

describe("a press on a StackedBar on a second y axis", () => {
  /** The pixel of a value on the axis that places `vol`, from two points. */
  const getVolScale = (vol: PointsArray) => {
    const [a, b] = [vol[1]!, vol[3]!];
    const [pa, pb] = [Number(a.y), Number(b.y)];
    const [va, vb] = [Number(a.yValue), Number(b.yValue)];
    return (v: number) => pa + ((pb - pa) * (v - va)) / (vb - va);
  };

  const mount = async (layout: SecondaryAxisPressLayout) => {
    const state = createChartPressState(
      { x: 0, y: { temp: 0, vol: 0, vol2: 0 } },
      makeMutable,
    );
    const chartRef: SecondaryAxisPressRef = createRef();
    const capture: SecondaryAxisCapture = {};
    const chart = await mountHeadless(
      renderSecondaryAxisStackPress(layout, state, chartRef, capture),
    );
    const vol = capture.points!.vol;
    const volScale = getVolScale(vol);
    const selectAt = (index: number, value: number) => {
      chartRef.current!.actions.selectAt(state, vol[index]!.x, volScale(value));
      return state.yIndex.value;
    };
    return { chart, state, capture, volScale, selectAt };
  };

  it("names the segment under the finger in that axis's units", async () => {
    const { chart, state, capture, volScale, selectAt } =
      await mount("stackSecond");
    // The stack's axis must place 0 apart from the first axis's 0.
    expect(Math.abs(volScale(0) - capture.firstZero!)).toBeGreaterThan(20);
    // Datum 0 stacks vol2 (10) on vol (20): yKeys are vol, vol2, temp.
    expect(selectAt(0, 10)).toBe(0);
    expect(state.matchedIndex.value).toBe(0);
    expect(selectAt(0, 25)).toBe(1);
    expect(selectAt(0, 60)).toBe(-1);
    await chart.unmount();
  });

  it("names a segment by its key's index in yKeys", async () => {
    const { chart, selectAt } = await mount("stackSecondApart");
    // yKeys are vol, temp, vol2: vol2 is segment 1 and key 2.
    expect(selectAt(0, 10)).toBe(0);
    expect(selectAt(0, 25)).toBe(2);
    await chart.unmount();
  });

  it("stacks only the keys of the stack's axis", async () => {
    const { chart, selectAt } = await mount("stackFirst");
    // Datum 1 stacks vol2 (20) on vol (40); temp (6) is on the other axis,
    // so 63 is above the stack.
    expect(selectAt(1, 50)).toBe(1);
    expect(selectAt(1, 63)).toBe(-1);
    await chart.unmount();
  });
});
