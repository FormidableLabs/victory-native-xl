import React, { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CartesianChartRef } from "victory-native";
import {
  createTransformState,
  transformedChart,
} from "./fixtures/mountedCharts";
import { transformedPolarChart } from "./fixtures/mountedPolarCharts";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallback } from "./utils/gestureCallbacks";
import {
  __lastPanGestureWith,
  __recordPanGestures,
  type RecordedGesture,
} from "./stubs/react-native-gesture-handler";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  getTransformComponents,
  identity4,
  setScale,
  setTranslate,
} from "../../src/utils/transform";

// Mounted charts that share one transformState: one viewport, which any of
// them moves, and one settle loop, which runs while any of them is mounted.

const IDENTITY_WINDOW = { x: [0, 1], y: [0, 1] };

let callbacks: ((timestamp: number) => void)[] = [];
let now = 0;
const frames = (count: number) => {
  for (let i = 0; i < count; i++) {
    const due = callbacks;
    callbacks = [];
    now += 16;
    due.forEach((callback) => callback(now));
    __flushReactions();
  }
};

beforeEach(() => {
  __enableReactions(true);
  callbacks = [];
  now = 0;
  vi.stubGlobal(
    "requestAnimationFrame",
    (callback: (timestamp: number) => void) => callbacks.push(callback),
  );
});
afterEach(() => {
  __enableReactions(false);
  vi.unstubAllGlobals();
});

const cartesian = (
  key: string,
  transformState: ReturnType<typeof createTransformState>,
  ref?: React.RefObject<CartesianChartRef | null>,
) => React.cloneElement(transformedChart({ transformState }), { key, ref });

describe("the warning for synced charts with different limits", () => {
  const message = expect.stringContaining(
    "Give every synced chart the same transformConfig",
  );
  const pair = (
    transformState: ReturnType<typeof createTransformState>,
    second?: { zoomLimits: { x: { max: number } } },
  ) =>
    React.createElement(
      React.Fragment,
      null,
      React.cloneElement(
        transformedChart({
          transformState,
          transformConfig: { zoomLimits: { x: { max: 4 } } },
        }),
        { key: "a" },
      ),
      React.cloneElement(
        transformedChart({ transformState, transformConfig: second }),
        { key: "b" },
      ),
    );

  it("warns once per transformState", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const transformState = createTransformState();
    const chart = await mountHeadless(
      pair(transformState, { zoomLimits: { x: { max: 8 } } }),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(message);
    await chart.rerender(
      pair(transformState, { zoomLimits: { x: { max: 16 } } }),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    await chart.unmount();
    warn.mockRestore();
  });

  it("does not warn when the charts have the same limits", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const transformState = createTransformState();
    const chart = await mountHeadless(
      pair(transformState, { zoomLimits: { x: { max: 4 } } }),
    );
    expect(warn).not.toHaveBeenCalled();
    // A change after the mount is seen too.
    await chart.rerender(pair(transformState));
    expect(warn).toHaveBeenCalledWith(message);
    await chart.unmount();
    warn.mockRestore();
  });
});

describe("charts that share a transformState", () => {
  it("pans with the first chart's overscroll as it is now, after a change at rest", async () => {
    __recordPanGestures(true);
    try {
      const transformState = createTransformState();
      transformState.matrix.value = identity4;
      const chart = (key: string, overscroll: "clamp" | "rubberBand") =>
        React.cloneElement(
          transformedChart({
            transformState,
            transformConfig: { panBounds: { x: "data" }, overscroll },
          }),
          { key },
        );
      const pan = (gesture: RecordedGesture, dx: number) => {
        const call = (name: string, e: object = {}) =>
          gestureCallback(gesture, name)(e);
        call("onBegin");
        call("onStart");
        call("onChange", { changeX: dx, changeY: 0 });
        __flushReactions();
        return () => {
          call("onEnd", { velocityX: 0, velocityY: 0 });
          call("onFinalize");
          __flushReactions();
        };
      };

      const mounted = await mountHeadless(chart("top", "rubberBand"));
      const top = __lastPanGestureWith("onChange")!;
      await mounted.rerender(
        React.createElement(
          React.Fragment,
          null,
          chart("top", "rubberBand"),
          chart("bottom", "rubberBand"),
        ),
      );
      const bottom = __lastPanGestureWith("onChange")!;
      expect(bottom).not.toBe(top);
      __flushReactions();
      frames(5);
      expect(transformState.window.value).toEqual(IDENTITY_WINDOW);

      // A rubber-band pan on the top chart, which springs back.
      const pulled = pan(top, 40);
      expect(transformState.window.value.x[0]).toBeLessThan(0);
      pulled();
      frames(60);
      expect(transformState.window.value).toEqual(IDENTITY_WINDOW);

      // Both charts change to clamp at rest; then a pan on the bottom chart.
      await mounted.rerender(
        React.createElement(
          React.Fragment,
          null,
          chart("top", "clamp"),
          chart("bottom", "clamp"),
        ),
      );
      __flushReactions();
      frames(5);
      const clamped = pan(bottom, 40);
      expect(transformState.window.value).toEqual(IDENTITY_WINDOW);
      clamped();
      await mounted.unmount();
    } finally {
      __recordPanGestures(false);
    }
  });

  it("finishes an animated move when the chart that started it unmounts", async () => {
    const transformState = createTransformState();
    const ref = createRef<CartesianChartRef>();
    const both = React.createElement(
      React.Fragment,
      null,
      cartesian("a", transformState, ref),
      cartesian("b", transformState),
    );
    const chart = await mountHeadless(both);
    __flushReactions();
    frames(5);
    expect(transformState.phase.value).toBe("idle");
    expect(transformState.window.value).not.toEqual(IDENTITY_WINDOW);

    ref.current!.actions.resetViewport({ animate: true });
    __flushReactions();
    frames(2);
    expect(transformState.phase.value).toBe("settling");
    const midway = transformState.window.value;
    expect(midway).not.toEqual(IDENTITY_WINDOW);

    await chart.rerender(
      React.createElement(React.Fragment, null, cartesian("b", transformState)),
    );
    __flushReactions();
    expect(transformState.phase.value).toBe("settling");
    frames(100);

    expect(transformState.phase.value).toBe("idle");
    expect(transformState.window.value).toEqual(IDENTITY_WINDOW);
    await chart.unmount();
  });

  it("ends the move and hands the phase back when the last chart unmounts", async () => {
    const transformState = createTransformState();
    const ref = createRef<CartesianChartRef>();
    const chart = await mountHeadless(
      React.createElement(
        React.Fragment,
        null,
        cartesian("a", transformState, ref),
        cartesian("b", transformState),
      ),
    );
    __flushReactions();
    frames(5);
    ref.current!.actions.resetViewport({ animate: true });
    __flushReactions();
    frames(2);
    expect(transformState.phase.value).toBe("settling");

    await chart.unmount();
    __flushReactions();
    expect(transformState.phase.value).toBe("idle");
    const matrix = transformState.matrix.value;
    frames(10);
    expect(transformState.matrix.value).toBe(matrix);
    expect(callbacks).toHaveLength(0);
  });

  it("keeps the first chart's limits under Strict Mode's double effects", async () => {
    // The cartesian chart is first and has no bounds; the polar chart's
    // would pull this view to the canvas edge.
    const mounted = async (strict: boolean) => {
      const transformState = createTransformState();
      transformState.matrix.value = setTranslate(
        setScale(identity4, 2, 2),
        100,
        100,
      );
      const chart = await mountHeadless(
        React.createElement(
          strict ? React.StrictMode : React.Fragment,
          null,
          cartesian("cartesian", transformState),
          React.cloneElement(
            transformedPolarChart(transformState, { panBounds: "canvas" }),
            { key: "polar" },
          ),
        ),
      );
      __flushReactions();
      frames(5);
      const { scaleX, translateX, translateY } = getTransformComponents(
        transformState.matrix.value,
      );
      await chart.unmount();
      return [scaleX, translateX, translateY];
    };
    expect(await mounted(false)).toEqual([2, 100, 100]);
    expect(await mounted(true)).toEqual([2, 100, 100]);
  });

  it("hands the limits to the chart left on the frame after the first chart unmounts", async () => {
    const transformState = createTransformState();
    transformState.matrix.value = setTranslate(
      setScale(identity4, 2, 2),
      100,
      100,
    );
    const polar = React.cloneElement(
      transformedPolarChart(transformState, { panBounds: "canvas" }),
      { key: "polar" },
    );
    const chart = await mountHeadless(
      React.createElement(
        React.Fragment,
        null,
        cartesian("cartesian", transformState),
        polar,
      ),
    );
    __flushReactions();
    frames(5);
    await chart.rerender(React.createElement(React.Fragment, null, polar));
    __flushReactions();
    expect(getTransformComponents(transformState.matrix.value).translateX).toBe(
      100,
    );
    frames(5);
    const rest = getTransformComponents(transformState.matrix.value);
    expect(rest.translateX).toBeCloseTo(0, 9);
    expect(rest.translateY).toBeCloseTo(0, 9);
    await chart.unmount();
  });

  it("runs a polar and a cartesian chart on one viewport, with the first chart's limits", async () => {
    const transformState = createTransformState();
    const ref = createRef<CartesianChartRef>();
    const chart = await mountHeadless(
      React.createElement(
        React.Fragment,
        null,
        React.cloneElement(
          transformedPolarChart(transformState, { panBounds: "canvas" }),
          { key: "polar" },
        ),
        cartesian("cartesian", transformState, ref),
      ),
    );
    __flushReactions();
    frames(5);

    // An external write past the canvas: the polar chart's bounds hold.
    transformState.matrix.value = setTranslate(
      setScale(identity4, 2, 2),
      100,
      100,
    );
    __flushReactions();
    frames(5);
    const held = getTransformComponents(transformState.matrix.value);
    expect(held.scaleX).toBeCloseTo(2, 9);
    expect(held.translateX).toBeCloseTo(0, 9);
    expect(held.translateY).toBeCloseTo(0, 9);

    // The cartesian chart's action moves the same viewport.
    ref.current!.actions.resetViewport({ animate: true });
    __flushReactions();
    frames(100);
    expect(transformState.phase.value).toBe("idle");
    const rest = getTransformComponents(transformState.matrix.value);
    expect(rest.scaleX).toBeCloseTo(1, 9);
    expect(rest.translateX).toBeCloseTo(0, 9);
    await chart.unmount();
  });
});
