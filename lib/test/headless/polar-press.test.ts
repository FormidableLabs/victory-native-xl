import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeMutable } from "react-native-reanimated";
import React from "react";
import type { PolarPressState, usePolarPressState } from "victory-native";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGesture,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import {
  FOUR_SLICES,
  HookPressedPolarChart,
  overlappingRingsPolarChart,
  polarPoint,
  POLAR_CENTER,
  pressPolarChart,
} from "./fixtures/mountedPolarCharts";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallbacks } from "./utils/gestureCallbacks";
import { createPolarPressState } from "../../src/polar/utils/polarPressState";

// Mounted PolarChart press: the recorded Pan chain's callbacks stand in for
// the gesture handler, and reactions run on __flushReactions().

beforeEach(() => {
  __recordPanGestures(true);
  __enableReactions(true);
});
afterEach(() => {
  __recordPanGestures(false);
  __enableReactions(false);
});

const pan = () => {
  const gesture = __lastPanGesture();
  if (!gesture) throw new Error("no Pan gesture was built");
  return gestureCallbacks(gesture);
};

const touch = (id: number, angle: number, radius: number) => ({
  changedTouches: [{ id, ...polarPoint(angle, radius) }],
});

const press = (angle: number, radius: number) => {
  pan().onTouchesDown(touch(1, angle, radius));
  pan().onStart();
};
const move = (angle: number, radius: number) =>
  pan().onTouchesMove(touch(1, angle, radius));
const release = () => {
  pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
  pan().onEnd();
  pan().onFinalize({}, true);
};

const read = (state: PolarPressState) => ({
  isActive: state.isActive.value,
  matchedIndex: state.matchedIndex.value,
  value: state.value.value,
});

const newState = () => createPolarPressState(makeMutable);

const mount = async (element: React.ReactElement) => {
  const chart = await mountHeadless(element);
  __flushReactions();
  return chart;
};

describe("PolarChart chartPressState", () => {
  it("selects the slice under the press angle and scrubs to the next", async () => {
    const state = newState();
    const chart = await mount(pressPolarChart({ chartPressState: state }));

    press(72, 80);
    expect(read(state)).toEqual({ isActive: true, matchedIndex: 1, value: 20 });
    expect(state.angle.value).toBeCloseTo(72, 9);
    expect(state.radius.value).toBeCloseTo(80, 9);
    // The centroid: mid-angle of [36, 108) at half the radius (0 + 160) / 2.
    expect(state.centroid.x.value).toBeCloseTo(polarPoint(72, 80).x, 9);
    expect(state.centroid.y.value).toBeCloseTo(polarPoint(72, 80).y, 9);

    move(162, 150);
    expect(read(state)).toEqual({ isActive: true, matchedIndex: 2, value: 30 });

    await chart.unmount();
  });

  it("keeps the values on release and only drops isActive", async () => {
    const state = newState();
    const chart = await mount(pressPolarChart({ chartPressState: state }));

    press(300, 40);
    release();

    expect(read(state)).toEqual({
      isActive: false,
      matchedIndex: 3,
      value: 40,
    });
    await chart.unmount();
  });

  it("resets an idle state when the data content changes, not on equal values", async () => {
    const state = newState();
    const chart = await mount(pressPolarChart({ chartPressState: state }));
    press(10, 80);
    release();
    expect(state.matchedIndex.value).toBe(0);

    // A new array with the same content is not a change; colours are not
    // content.
    await chart.rerender(
      pressPolarChart({
        chartPressState: state,
        data: FOUR_SLICES.map((datum) => ({ ...datum, color: "#000000" })),
      }),
    );
    __flushReactions();
    expect(state.matchedIndex.value).toBe(0);

    await chart.rerender(
      pressPolarChart({
        chartPressState: state,
        data: FOUR_SLICES.map((datum) => ({ ...datum, value: 25 })),
      }),
    );
    __flushReactions();
    expect(read(state)).toEqual({
      isActive: false,
      matchedIndex: -1,
      value: 0,
    });
    await chart.unmount();
  });

  it("re-hits a live press when the slices move (LAYOUT_CHANGED)", async () => {
    const state = newState();
    const chart = await mount(pressPolarChart({ chartPressState: state }));
    press(100, 80);
    expect(state.matchedIndex.value).toBe(1);

    // Equal values: [0, 90), [90, 180), ... The data change resets idle
    // states only; the live press is re-hit at the same pointer.
    await chart.rerender(
      pressPolarChart({
        chartPressState: state,
        data: FOUR_SLICES.map((datum) => ({ ...datum, value: 25 })),
      }),
    );
    __flushReactions();
    expect(read(state)).toEqual({ isActive: true, matchedIndex: 1, value: 25 });

    release();
    await chart.unmount();
  });

  it("picks the ring under the press radius with two Pie.Charts", async () => {
    const state = newState();
    const chart = await mount(
      pressPolarChart({ chartPressState: state, rings: true }),
    );

    press(162, 140);
    expect(state.matchedIndex.value).toBe(2);
    // Outer ring [120, 160]: the centroid is at radius 140.
    expect(
      Math.hypot(
        state.centroid.x.value - POLAR_CENTER.x,
        state.centroid.y.value - POLAR_CENTER.y,
      ),
    ).toBeCloseTo(140, 9);

    move(162, 60);
    // Inner pie [40, 100]: the centroid is at radius 70.
    expect(
      Math.hypot(
        state.centroid.x.value - POLAR_CENTER.x,
        state.centroid.y.value - POLAR_CENTER.y,
      ),
    ).toBeCloseTo(70, 9);

    release();
    await chart.unmount();
  });

  it("deactivates a live press on unmount", async () => {
    const state = newState();
    const chart = await mount(pressPolarChart({ chartPressState: state }));
    press(72, 80);
    expect(state.isActive.value).toBe(true);

    await chart.unmount();
    expect(state.isActive.value).toBe(false);
  });

  it("drives two states with two fingers", async () => {
    const states = [newState(), newState()];
    const chart = await mount(pressPolarChart({ chartPressState: states }));

    pan().onTouchesDown(touch(1, 10, 80));
    pan().onTouchesDown(touch(2, 300, 80));
    pan().onStart();

    expect(states.map((state) => state.matchedIndex.value)).toEqual([0, 3]);
    await chart.unmount();
  });
});

describe("usePolarPressState", () => {
  it("mirrors isActive for React rendering", async () => {
    const seen: ReturnType<typeof usePolarPressState>[] = [];
    const chart = await mount(
      React.createElement(HookPressedPolarChart, {
        onRender: (result) => seen.push(result),
      }),
    );
    const first = seen[seen.length - 1]!;
    expect(first.isActive).toBe(false);

    press(72, 80);
    __flushReactions();
    await chart.rerender(
      React.createElement(HookPressedPolarChart, {
        onRender: (result) => seen.push(result),
      }),
    );

    const last = seen[seen.length - 1]!;
    expect(last.isActive).toBe(true);
    // The state is created once.
    expect(last.state).toBe(first.state);
    await chart.unmount();
  });
});

// Hit order is draw order, not mount order. At 20° ring A (start 0) has slice 0
// and ring B (start 90) has slice 3.
describe("overlapping rings after ring A remounts", () => {
  const remounted = async (tapMode: boolean) => {
    const state = newState();
    const element = (firstKey: string) =>
      overlappingRingsPolarChart({
        chartPressState: state,
        firstKey,
        tap: tapMode,
      });
    const chart = await mount(element("a1"));
    const hit = () => {
      if (tapMode) {
        pan().onTouchesDown(touch(1, 20, 140));
        pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
        pan().onFinalize({}, false);
      } else {
        press(20, 140);
        release();
      }
      __flushReactions();
      const index = state.matchedIndex.value;
      if (tapMode) {
        // A second tap on the same slice clears the selection.
        pan().onTouchesDown(touch(1, 20, 140));
        pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
        pan().onFinalize({}, false);
        __flushReactions();
      }
      return index;
    };
    const before = hit();
    await chart.rerender(element("a2"));
    __flushReactions();
    const after = hit();
    await chart.unmount();
    return { before, after };
  };

  it("a press tie still goes to the lower ring in draw order", async () => {
    expect(await remounted(false)).toEqual({ before: 0, after: 0 });
  });

  it("a tap still hits the topmost drawn ring", async () => {
    expect(await remounted(true)).toEqual({ before: 3, after: 3 });
  });
});
