import { createElement, Fragment } from "react";
import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGestureWith,
  __recordPanGestures,
  type RecordedGesture,
} from "./stubs/react-native-gesture-handler";
import type { ChartTransformState } from "../../src/shared/viewport/useChartTransformState";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import { createPolarPressState } from "../../src/polar/utils/polarPressState";
import { createTransformState } from "./fixtures/mountedCharts";
import { selectionPolarChart } from "./fixtures/mountedPolarCharts";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallback } from "./utils/gestureCallbacks";

// Android's and web's gesture orchestrators record the gestures again on a
// new pointer, so a press that lost the race to the transform pan begins
// again with a second finger, activates after its long-press delay and
// cancels the pan and the pinch. A press finger that lands while this chart's
// transform gesture is active must fail; one on another chart that shares the
// transformState must not.

beforeEach(() => {
  __recordPanGestures(true);
  __enableReactions(true);
});
afterEach(() => {
  __recordPanGestures(false);
  __enableReactions(false);
});

const call = (gesture: RecordedGesture, name: string, ...args: unknown[]) =>
  gestureCallback(gesture, name)(...args);

/**
 * Gesture Handler's state manager as on web, where these tests run: a press's
 * first onTouchesDown comes before the press begins, and fail() does nothing
 * until it has begun.
 */
const manager = () => {
  const m = {
    state: "undetermined",
    begin: vi.fn(() => {
      if (m.state === "undetermined") m.state = "began";
    }),
    fail: vi.fn(() => {
      if (m.state === "began") m.state = "failed";
    }),
    activate: vi.fn(),
    end: vi.fn(),
  };
  return m;
};

const charts: [string, (state: ChartTransformState) => React.ReactElement][] = [
  [
    "PolarChart",
    (transformState) =>
      selectionPolarChart({
        chartPressState: createPolarPressState(makeMutable),
        transformState,
      }),
  ],
  [
    "CartesianChart",
    (transformState) =>
      verticalChart({
        data: [
          { x: 0, y: 1 },
          { x: 1, y: 3 },
          { x: 2, y: 2 },
        ],
        xKey: "x",
        yKeys: ["y"],
        explicitSize: { width: 300, height: 200 },
        headless: true,
        chartPressState: createChartPressState<{
          x: number;
          y: { y: number };
        }>({ x: 0, y: { y: 0 } }, makeMutable),
        transformState,
        children: () => null,
      }),
  ],
];

describe("a press finger that lands during a transform gesture", () => {
  for (const [name, chart] of charts) {
    it(`${name}: fails the press, so the pinch can start`, async () => {
      const transformState = createTransformState();
      const mounted = await mountHeadless(chart(transformState));
      __flushReactions();
      const press = __lastPanGestureWith("onTouchesCancelled")!;
      const pan = __lastPanGestureWith("onChange")!;

      // The first finger begins both; the pan moves first and wins the race.
      call(
        press,
        "onTouchesDown",
        { changedTouches: [{ id: 1, x: 100, y: 100 }] },
        manager(),
      );
      call(pan, "onBegin");
      call(pan, "onStart");
      call(pan, "onChange", { changeX: 20, changeY: 0 });
      call(press, "onTouchesCancelled", { changedTouches: [{ id: 1 }] });
      call(press, "onFinalize", {}, false);
      __flushReactions();
      expect(transformState.phase.value).toBe("gesturing");

      // The press is recorded again with the second finger.
      const second = manager();
      call(
        press,
        "onTouchesDown",
        { changedTouches: [{ id: 2, x: 160, y: 100 }] },
        second,
      );
      expect(second.state).toBe("failed");
      await mounted.unmount();
    });
  }
});

it("keeps a press on one chart while another chart on the same transformState pans", async () => {
  const transformState = createTransformState();
  const [, cartesian] = charts[1]!;
  const one = (key: string) =>
    createElement(Fragment, { key }, cartesian(transformState));
  const mounted = await mountHeadless(one("a"));
  __flushReactions();
  const pan = __lastPanGestureWith("onChange")!;
  await mounted.rerender(createElement(Fragment, null, one("a"), one("b")));
  __flushReactions();
  const press = __lastPanGestureWith("onTouchesCancelled")!;
  expect(__lastPanGestureWith("onChange")).not.toBe(pan);

  call(pan, "onBegin");
  call(pan, "onStart");
  call(pan, "onChange", { changeX: 20, changeY: 0 });
  __flushReactions();
  expect(transformState.phase.value).toBe("gesturing");

  const other = manager();
  call(
    press,
    "onTouchesDown",
    { changedTouches: [{ id: 2, x: 160, y: 100 }] },
    other,
  );
  expect(other.fail).not.toHaveBeenCalled();
  await mounted.unmount();
});
