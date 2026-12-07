import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { Gesture } from "react-native-gesture-handler";
import { GestureHandler } from "../../src/shared/GestureHandler";
import {
  __gestureDetectorRenders,
  __lastPanGestureWith,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import { createPolarPressState } from "../../src/polar/utils/polarPressState";
import { hitModeChart, type HitModeRow } from "./fixtures/mountedHitModeCharts";
import { createTransformState } from "./fixtures/mountedCharts";
import { selectionPolarChart } from "./fixtures/mountedPolarCharts";
import { mountHeadless } from "./utils/mountHeadless";

// A render with equal props, written inline, keeps the chart's gestures:
// the gesture handler then does not attach new ones on every render.

beforeEach(() => __recordPanGestures(true));
afterEach(() => __recordPanGestures(false));

const ROWS: HitModeRow[] = [0, 1, 2].map((x) => ({ x, y: x, z: x }));

// The press Pan is the one with onTouchesMove; the transform Pan has
// onChange.
const pressPan = () => __lastPanGestureWith("onTouchesMove");
const transformPan = () => __lastPanGestureWith("onChange");

describe("gesture identity across renders with equal props", () => {
  it("CartesianChart keeps its press gesture", async () => {
    const state = createChartPressState(
      { x: 0, y: { y: 0, z: 0 } },
      makeMutable,
    );
    const chart = (activateAfterLongPress = 100) =>
      hitModeChart({
        rows: ROWS,
        state,
        chartPressConfig: { pan: { activateAfterLongPress } },
      });
    const mounted = await mountHeadless(chart());
    const before = pressPan();
    await mounted.rerender(chart());

    expect(before).toBeDefined();
    expect(pressPan()).toBe(before);

    await mounted.rerender(chart(500));
    expect(pressPan()).not.toBe(before);
    await mounted.unmount();
  });

  it("PolarChart keeps its press and transform gestures", async () => {
    const chartPressState = createPolarPressState(makeMutable);
    const transformState = createTransformState();
    const chart = () =>
      selectionPolarChart({
        chartPressState,
        chartPressConfig: { pan: { activateAfterLongPress: 100 } },
        transformState,
        transformConfig: { pan: { dimensions: ["x", "y"] } },
      });
    const mounted = await mountHeadless(chart());
    const before = { press: pressPan(), transform: transformPan() };
    await mounted.rerender(chart());

    expect(before.press).toBeDefined();
    expect(before.transform).toBeDefined();
    expect(pressPan()).toBe(before.press);
    expect(transformPan()).toBe(before.transform);
    await mounted.unmount();
  });
});

describe("a new composed gesture", () => {
  // Before 3.3, Gesture Handler appends to a gesture's relation lists each
  // time a composition prepares it, so each composition gets its own press
  // gesture.
  it("CartesianChart builds it with a new press gesture", async () => {
    const state = createChartPressState(
      { x: 0, y: { y: 0, z: 0 } },
      makeMutable,
    );
    const chart = (hover: boolean) =>
      hitModeChart({
        rows: ROWS,
        state,
        chartPressConfig: { hover },
      });
    const mounted = await mountHeadless(chart(false));
    const before = pressPan();
    await mounted.rerender(chart(true));

    expect(before).toBeDefined();
    expect(pressPan()).not.toBe(before);
    await mounted.unmount();
  });

  it("PolarChart builds it with a new press gesture", async () => {
    const chartPressState = createPolarPressState(makeMutable);
    const transformState = createTransformState();
    const chart = (dimensions: "x" | ["x", "y"]) =>
      selectionPolarChart({
        chartPressState,
        transformState,
        transformConfig: { pan: { dimensions } },
      });
    const mounted = await mountHeadless(chart(["x", "y"]));
    const before = { press: pressPan(), transform: transformPan() };
    await mounted.rerender(chart("x"));

    expect(transformPan()).not.toBe(before.transform);
    expect(pressPan()).not.toBe(before.press);
    await mounted.unmount();
  });
});

describe("external gestures in the press pan config", () => {
  // Gesture Handler links an external gesture by its ref's identity, and
  // two refs read the same while neither is attached yet.
  const refA = { current: null };
  const refB = { current: null };

  it("CartesianChart builds a new press gesture for another ref", async () => {
    const state = createChartPressState(
      { x: 0, y: { y: 0, z: 0 } },
      makeMutable,
    );
    const chart = (ref: { current: null }) =>
      hitModeChart({
        rows: ROWS,
        state,
        chartPressConfig: {
          pan: { simultaneousWithExternalGesture: [ref] },
        },
      });
    const mounted = await mountHeadless(chart(refA));
    const before = pressPan();
    await mounted.rerender(chart(refA));
    expect(pressPan()).toBe(before);

    await mounted.rerender(chart(refB));
    expect(pressPan()).not.toBe(before);
    await mounted.unmount();
  });

  it("PolarChart builds a new press gesture for another ref", async () => {
    const chartPressState = createPolarPressState(makeMutable);
    const chart = (ref: { current: null }) =>
      selectionPolarChart({
        chartPressState,
        chartPressConfig: { pan: { simultaneousWithExternalGesture: ref } },
      });
    const mounted = await mountHeadless(chart(refA));
    const before = pressPan();
    await mounted.rerender(chart(refA));
    expect(pressPan()).toBe(before);

    await mounted.rerender(chart(refB));
    expect(pressPan()).not.toBe(before);
    await mounted.unmount();
  });
});

describe("gesture detector across renders with equal props", () => {
  it("does not re-render for the same gesture and an equal inline config", async () => {
    const gesture = Gesture.Race();
    const overlay = () =>
      createElement(GestureHandler, {
        gesture,
        config: { userSelect: "none" },
      });
    const mounted = await mountHeadless(overlay());
    const before = __gestureDetectorRenders();
    await mounted.rerender(overlay());

    expect(before).toBeGreaterThan(0);
    expect(__gestureDetectorRenders()).toBe(before);
    await mounted.unmount();
  });
});
