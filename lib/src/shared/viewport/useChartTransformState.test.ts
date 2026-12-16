import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ChartTransformState } from "./useChartTransformState";
import { useChartTransformState } from "./useChartTransformState";

// A shared value is a stable box owned by the component, like Reanimated's;
// makeMutable makes a fresh one per call.
vi.mock("react-native-reanimated", async () => {
  const { useState: useReactState } = await import("react");
  return {
    useSharedValue: <T>(init: T) => useReactState(() => ({ value: init }))[0],
    makeMutable: <T>(init: T) => ({ value: init }),
  };
});

/**
 * Render a component that calls the hook, then re-render it once from inside
 * render (a render-phase update), which keeps the component's hook state the
 * way a host re-render does. Returns the state each render saw.
 */
const renderTwice = (
  between: (first: ChartTransformState) => void,
  config?: Parameters<typeof useChartTransformState>[0],
) => {
  const seen: ChartTransformState[] = [];
  const Host = () => {
    const [renders, setRenders] = useState(0);
    const { state } = useChartTransformState(config);
    seen.push(state);
    if (renders === 0) {
      between(state);
      setRenders(1);
    }
    return null;
  };
  renderToStaticMarkup(createElement(Host));
  return seen;
};

describe("useChartTransformState", () => {
  it("keeps the gesture flags across a re-render mid-gesture", () => {
    // A gesture captured the first render's flags and raised them; the host
    // re-renders; the gesture's end lowers the flag it holds.
    let held: ChartTransformState | undefined;
    const [first, second] = renderTwice((state) => {
      held = state;
      state.panActive.value = true;
      state.zoomActive.value = true;
    });

    expect(second).toBeDefined();
    expect(second!.panActive).toBe(first!.panActive);
    expect(second!.zoomActive).toBe(first!.zoomActive);
    expect(second!.panActive.value).toBe(true);

    held!.panActive.value = false;
    // A reaction reading the re-rendered state sees the falling edge.
    expect(second!.panActive.value).toBe(false);
  });

  it("returns the same state object and shared values on every render", () => {
    const [first, second] = renderTwice(() => {});
    expect(second).toBe(first);
    const secondValues = new Map(Object.entries(second!));
    for (const [key, value] of Object.entries(first!)) {
      expect(secondValues.get(key), key).toBe(value);
    }
  });

  it("starts idle at the identity window", () => {
    const [state] = renderTwice(() => {});
    expect(state!.phase.value).toBe("idle");
    expect(state!.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    expect(state!.panActive.value).toBe(false);
    expect(state!.zoomActive.value).toBe(false);
  });

  it("starts the matrix at the configured scale about the canvas origin", () => {
    const [state] = renderTwice(() => {}, { scaleX: 2, scaleY: 3 });
    const m = state!.matrix.value;
    expect([m[0], m[5], m[3], m[7]]).toEqual([2, 3, 0, 0]);
  });
});
