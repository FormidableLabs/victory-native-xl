import { createRequire } from "node:module";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import type { PolarChartContextValue } from "victory-native";
import { ContextProbe, contextPolarChart } from "./fixtures/polarContextCharts";
import { mountHeadless } from "./utils/mountHeadless";

// react-dom ships no types here; its server renderer throws render errors
// synchronously, which the Skia reconciler only logs.
const {
  renderToString,
}: { renderToString: (element: React.ReactElement) => string } = createRequire(
  import.meta.url,
)("react-dom/server");

// Without explicitSize the chart measures its container: the View stub
// reports this layout once mounted, and the Canvas renders its children.
const MEASURED = { width: 280, height: 210 };

vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  const { useEffect } = await import("react");
  const View = ({
    children,
    onLayout,
  }: {
    children?: React.ReactNode;
    onLayout?: (event: unknown) => void;
  }) => {
    useEffect(() => {
      onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, ...MEASURED } } });
    }, [onLayout]);
    return children;
  };
  const StyleSheet = {
    ...actual.StyleSheet,
    flatten: (style: unknown) => style,
  };
  return { ...actual, StyleSheet, View };
});

// GestureHandler's overlay (Animated.View) renders nothing here.
vi.mock("react-native-reanimated", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, default: actual.Animated };
});

vi.mock("react-native-skia", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native-skia")>();
  return {
    ...actual,
    Canvas: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(actual.Group, null, children),
  };
});

describe("usePolarChartContext", () => {
  it("reports the explicit size", async () => {
    const values: PolarChartContextValue[] = [];
    const chart = await mountHeadless(
      contextPolarChart({
        onValue: (value) => values.push(value),
        explicitSize: { width: 320, height: 240 },
      }),
    );

    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toEqual({ canvasSize: { width: 320, height: 240 } });
    }
    await chart.unmount();
  });

  it("reports the measured size once the chart is laid out", async () => {
    const values: PolarChartContextValue[] = [];
    const chart = await mountHeadless(
      contextPolarChart({ onValue: (value) => values.push(value) }),
    );

    // Children render once the layout is measured.
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) expect(value).toEqual({ canvasSize: MEASURED });
    await chart.unmount();
  });

  it("keeps its identity while the size is unchanged", async () => {
    const values: PolarChartContextValue[] = [];
    const onValue = (value: PolarChartContextValue) => values.push(value);
    const element = contextPolarChart({
      onValue,
      explicitSize: { width: 320, height: 240 },
    });
    const chart = await mountHeadless(element);
    await chart.rerender(
      contextPolarChart({
        onValue,
        explicitSize: { width: 320, height: 240 },
      }),
    );

    expect(values.length).toBeGreaterThan(1);
    expect(new Set(values).size).toBe(1);
    await chart.unmount();
  });

  it("throws outside a PolarChart, naming it", () => {
    expect(() =>
      renderToString(React.createElement(ContextProbe, { onValue: () => {} })),
    ).toThrow("usePolarChartContext must be used inside a PolarChart");
  });
});
