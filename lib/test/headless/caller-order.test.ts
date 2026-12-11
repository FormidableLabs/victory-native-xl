import React, { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChartScale } from "victory-native";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGesture,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import {
  OrderChart,
  type OrderRecord,
  type OrderRef,
  type OrderRow,
  type OrderState,
} from "./fixtures/callerOrderCharts";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallbacks } from "./utils/gestureCallbacks";

// Numeric x out of order: the chart draws a sorted copy, and every index it
// takes or reports is an index into the caller's `data`.

beforeEach(() => {
  __enableReactions(true);
  __recordPanGestures(true);
});
afterEach(() => {
  __enableReactions(false);
  __recordPanGestures(false);
  vi.restoreAllMocks();
});

const row = (x: number, o: number, h: number, l: number, c: number) =>
  Object.freeze({ x, o, h, l, c });

/** x 30, 10, 20: sorted, the chart draws index 1, then 2, then 0. */
const ROWS: OrderRow[] = [
  row(30, 3, 5, 1, 4),
  row(10, 1, 3, 0.5, 2),
  row(20, 2, 4, 1, 3),
];
Object.freeze(ROWS);

const snapshot = (state: OrderState) => ({
  matchedIndex: state.matchedIndex.value,
  x: state.x.value.value,
  c: state.y.c.value.value,
});

const mount = async (
  options: {
    initialSelectedIndex?: number;
    chartPressConfig?: { tap?: boolean | { target?: "mark" } };
    record?: OrderRecord;
  } = {},
) => {
  const changes: (number | null)[] = [];
  const chartRef: OrderRef = createRef();
  const scales: ChartScale[] = [];
  let state: OrderState | undefined;
  const element = (rows: OrderRow[]) =>
    React.createElement(OrderChart, {
      rows,
      chartRef,
      initialSelectedIndex: options.initialSelectedIndex,
      onSelectionChange: (index: number | null) => {
        changes.push(index);
      },
      onState: (next: OrderState) => {
        state = next;
      },
      onScaleChange: (xScale: ChartScale) => {
        scales.push(xScale);
      },
      chartPressConfig: options.chartPressConfig,
      record: options.record,
      font: options.record ? loadTestFont() : undefined,
    });
  const chart = await mountHeadless(element(ROWS));
  __flushReactions();
  await chart.rerender(element(ROWS));
  return {
    changes,
    actions: () => chartRef.current!.actions,
    state: () => state!,
    xScale: () => scales[scales.length - 1]!,
    settle: async () => {
      __flushReactions();
      await chart.rerender(element(ROWS));
    },
    setRows: async (rows: OrderRow[]) => {
      await chart.rerender(element(rows));
      __flushReactions();
      await chart.rerender(element(rows));
    },
    unmount: () => chart.unmount(),
  };
};

const tap = (x: number, y: number) => {
  const gesture = __lastPanGesture();
  if (!gesture) throw new Error("no Pan gesture was built");
  const pan = gestureCallbacks(gesture);
  pan.onTouchesDown({ changedTouches: [{ id: 1, x, y }] });
  pan.onTouchesUp({ changedTouches: [{ id: 1 }] });
  pan.onFinalize({}, false);
};

describe("indexes are in the caller's data order", () => {
  it("initialSelectedIndex, select and onSelectionChange", async () => {
    const chart = await mount({ initialSelectedIndex: 0 });
    // The caller's array is never sorted (it is frozen, so a sort throws).
    expect(ROWS.map((r) => r.x)).toEqual([30, 10, 20]);
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 0, x: 30, c: 4 });

    chart.actions().select(chart.state(), 1);
    await chart.settle();
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 1, x: 10, c: 2 });
    expect(chart.changes).toEqual([1]);
    await chart.unmount();
  });

  it("a tap and selectAt report the caller's index", async () => {
    const chart = await mount({ chartPressConfig: { tap: true } });
    tap(chart.xScale()(30), 100);
    await chart.settle();
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 0, x: 30, c: 4 });
    expect(chart.changes).toEqual([0]);

    chart.actions().selectAt(chart.state(), chart.xScale()(20), 100);
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 2, x: 20, c: 3 });
    await chart.unmount();
  });

  it("a data change keeps the selection by its x value", async () => {
    const chart = await mount({ initialSelectedIndex: 0 });
    await chart.setRows([ROWS[2]!, ROWS[1]!, ROWS[0]!]);
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 2, x: 30, c: 4 });
    await chart.unmount();
  });

  it("a mark tap reports the caller's index", async () => {
    const record: OrderRecord = { labels: [], stacked: [], candles: [] };
    const chart = await mount({
      chartPressConfig: { tap: { target: "mark" } },
      record,
    });
    // Inside the candle body (open 3, close 4) at x 30.
    tap(chart.xScale()(30), 200 * (1 - 3.5 / 6));
    await chart.settle();
    expect(snapshot(chart.state())).toEqual({ matchedIndex: 0, x: 30, c: 4 });
    await chart.unmount();
  });

  it("mark callbacks get the caller's index", async () => {
    const record: OrderRecord = { labels: [], stacked: [], candles: [] };
    const chart = await mount({ record });
    const byIndex = (contexts: OrderRecord["labels"]) =>
      contexts.map(({ datumIndex, xValue }) => ({ datumIndex, xValue }));
    // Drawn in x order: 10, 20, 30.
    expect(byIndex(record.labels).slice(0, 3)).toEqual([
      { datumIndex: 1, xValue: 10 },
      { datumIndex: 2, xValue: 20 },
      { datumIndex: 0, xValue: 30 },
    ]);
    expect(
      record.candles.slice(0, 3).map(({ datumIndex }) => datumIndex),
    ).toEqual([1, 2, 0]);
    expect(
      record.stacked
        .slice(0, 3)
        .map(({ datumIndex, rowIndex }) => [datumIndex, rowIndex]),
    ).toEqual([
      [1, 1],
      [2, 2],
      [0, 0],
    ]);
    await chart.unmount();
  });

  it("bar group label callbacks get the caller's index", async () => {
    const record: OrderRecord = {
      labels: [],
      groupLabels: [],
      stacked: [],
      candles: [],
    };
    const chart = await mount({ record });
    expect(
      record.groupLabels!.slice(0, 6).map(({ datumIndex }) => datumIndex),
    ).toEqual([1, 2, 0, 1, 2, 0]);
    await chart.unmount();
  });
});
