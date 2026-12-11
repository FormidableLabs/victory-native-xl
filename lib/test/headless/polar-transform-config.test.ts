import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeMutable } from "react-native-reanimated";
import type { PolarActionsHandle } from "victory-native";
import {
  __deferUI,
  __enableReactions,
  __flushReactions,
  __flushUI,
} from "./stubs/react-native-reanimated";
import { createTransformState } from "./fixtures/mountedCharts";
import { transformedPolarChart as polarChart } from "./fixtures/mountedPolarCharts";
import { mountHeadless } from "./utils/mountHeadless";
import {
  getTransformComponents,
  identity4,
  setScale,
  setTranslate,
} from "../../src/utils/transform";

// Mounted: an external write to transformState.matrix goes through the
// chart's viewport reducer (useChartViewport's reaction), so it shows the
// constraints PolarChart builds from transformConfig.

beforeEach(() => __enableReactions(true));
afterEach(() => {
  __enableReactions(false);
  __deferUI(false);
});

/** Zoomed 2x and panned 100 px right and down: past the canvas's left and top edges. */
const writePastCanvas = (state: ReturnType<typeof createTransformState>) => {
  state.matrix.value = setTranslate(setScale(identity4, 2, 2), 100, 100);
  __flushReactions();
  return getTransformComponents(state.matrix.value);
};

describe("PolarChart transformConfig", () => {
  it("clamps the view to the canvas with panBounds: canvas", async () => {
    const state = createTransformState();
    const chart = await mountHeadless(
      polarChart(state, { panBounds: "canvas" }),
    );
    __flushReactions();

    const { scaleX, translateX, translateY } = writePastCanvas(state);
    expect(scaleX).toBeCloseTo(2, 9);
    expect(translateX).toBeCloseTo(0, 9);
    expect(translateY).toBeCloseTo(0, 9);
    await chart.unmount();
  });

  it("limits zoom with zoomLimits.x.max", async () => {
    const state = createTransformState();
    const chart = await mountHeadless(
      polarChart(state, { zoomLimits: { x: { max: 1.5 }, y: { max: 1.5 } } }),
    );
    __flushReactions();

    expect(getTransformComponents(state.matrix.value).scaleX).toBeCloseTo(
      1.5,
      9,
    );
    await chart.unmount();
  });

  it("leaves the write alone without transformConfig", async () => {
    const state = createTransformState();
    const chart = await mountHeadless(polarChart(state));
    __flushReactions();

    const { translateX, translateY } = writePastCanvas(state);
    expect(translateX).toBeCloseTo(100, 9);
    expect(translateY).toBeCloseTo(100, 9);
    await chart.unmount();
  });
});

describe("PolarChart momentum and overscroll", () => {
  it("warns about a momentum it ignores", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chart = await mountHeadless(
      polarChart(createTransformState(), {
        pan: { enabled: false },
        momentum: true,
        overscroll: "rubberBand",
      }),
    );
    expect(warn.mock.calls.map(([message]) => String(message))).toEqual([
      expect.stringContaining("PolarChart: transformConfig.momentum needs"),
    ]);
    warn.mockRestore();
    await chart.unmount();
  });
});

describe("PolarChart resetViewport", () => {
  it("returns the view to the unzoomed chart through actionsRef", async () => {
    const state = createTransformState();
    const actionsRef = React.createRef<PolarActionsHandle>();
    const chart = await mountHeadless(
      React.cloneElement(polarChart(state), { actionsRef }),
    );
    __flushReactions();
    expect(getTransformComponents(state.matrix.value).scaleX).toBeCloseTo(2, 9);

    actionsRef.current!.resetViewport();
    __flushReactions();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(state.matrix.value).toEqual(identity4);
    expect(state.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    expect(state.phase.value).toBe("idle");
    await chart.unmount();
  });

  it("steps the reset on the UI runtime when JS calls the actionsRef worklet", async () => {
    const state = createTransformState();
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    const chart = await mountHeadless(
      React.cloneElement(polarChart(state), { actionsRef }),
    );
    __flushReactions();
    const zoomed = state.matrix.value;
    expect(getTransformComponents(zoomed).scaleX).toBeCloseTo(2, 9);

    __deferUI(true);
    actionsRef.value!.resetViewport();
    __flushReactions();
    await new Promise((resolve) => setTimeout(resolve, 0));
    // Nothing stepped on JS: the reset waits for the UI runtime.
    expect(state.matrix.value).toBe(zoomed);
    __flushUI();
    __flushReactions();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(state.matrix.value).toEqual(identity4);
    await chart.unmount();
  });
});
