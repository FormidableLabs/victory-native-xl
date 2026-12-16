import React, { createRef } from "react";
import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scale } from "victory-native";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGesture,
  __lastPanGestureWith,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import { createChartPressState } from "../../src/cartesian/utils/press/chartPressStateInit";
import {
  HookSelectionChart,
  ROTATED_ROWS,
  SELECTION_ROWS,
  selectionChart,
  type SelectionRef,
  type SelectionState,
} from "./fixtures/mountedSelectionCharts";
import { createTransformState } from "./fixtures/mountedCharts";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallbacks } from "./utils/gestureCallbacks";

// Mounted CartesianChart selections: the actions, the seed at mount, and data
// changes through the chart's reaction, which runs on __flushReactions().

beforeEach(() => __enableReactions(true));
afterEach(() => {
  __enableReactions(false);
  vi.restoreAllMocks();
});

const createState = (initialSelectedIndex?: number): SelectionState =>
  createChartPressState(
    { x: "", y: { y: 0 } },
    makeMutable,
    initialSelectedIndex,
  );

const snapshot = (state: SelectionState) => ({
  isActive: state.isActive.value,
  isSelected: state.isSelected.value,
  matchedIndex: state.matchedIndex.value,
  x: state.x.value.value,
  position: state.x.position.value,
  y: state.y.y.value.value,
});

type PressConfig = Parameters<typeof selectionChart>[0]["chartPressConfig"];

const mount = async (
  rows = SELECTION_ROWS,
  state: SelectionState | undefined = createState(),
  chartPressConfig?: PressConfig,
) => {
  const chartRef: SelectionRef = createRef();
  const scales: Scale[] = [];
  const onScaleChange = (xScale: Scale) => {
    scales.push(xScale);
  };
  const chart = await mountHeadless(
    selectionChart({ rows, state, chartRef, onScaleChange, chartPressConfig }),
  );
  __flushReactions();
  return {
    chart,
    chartRef,
    state,
    xScale: () => scales[scales.length - 1]!,
    rerender: async (next: typeof rows) => {
      await chart.rerender(
        selectionChart({
          rows: next,
          state,
          chartRef,
          onScaleChange,
          chartPressConfig,
        }),
      );
      __flushReactions();
    },
  };
};

describe("handleTouch", () => {
  it("selects the category, and a data change keeps it by key", async () => {
    const { chart, chartRef, state, xScale, rerender } = await mount();
    chartRef.current!.actions.handleTouch(state!, xScale()(2), 50);

    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      x: "c",
      position: xScale()(2),
      y: 3,
    });

    // c moves to index 0: the selection follows the key; it used to
    // be reset to init.
    await rerender(ROTATED_ROWS);
    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 0,
      x: "c",
      position: xScale()(0),
      y: 3,
    });
    await chart.unmount();
  });

  it("writes a state that is not the chart's without selecting it", async () => {
    const { chart, chartRef, xScale, rerender } = await mount();
    const other = createState();
    chartRef.current!.actions.handleTouch(other, xScale()(1), 50);

    expect(snapshot(other)).toMatchObject({
      isSelected: false,
      matchedIndex: 1,
      x: "b",
    });
    // Not the chart's: a data change leaves it alone.
    await rerender(ROTATED_ROWS);
    expect(snapshot(other)).toMatchObject({ matchedIndex: 1, x: "b" });
    await chart.unmount();
  });

  it("warns once in development that it is deprecated", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, chartRef, state, xScale } = await mount();
    chartRef.current!.actions.handleTouch(state!, xScale()(1), 50);
    chartRef.current!.actions.handleTouch(state!, xScale()(2), 50);
    chartRef.current!.actions.handleTouch(createState(), xScale()(2), 50);

    expect(state!.matchedIndex.value).toBe(2);
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((m) => m.includes("deprecated"))).toEqual([
      "CartesianChart: actions.handleTouch is deprecated; use selectAt, which does the same.",
    ]);
    await chart.unmount();
  });
});

describe("selectAt", () => {
  it("selects the category at a point, as handleTouch does", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, chartRef, state, xScale, rerender } = await mount();
    chartRef.current!.actions.selectAt(state!, xScale()(2), 50);

    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      x: "c",
      position: xScale()(2),
      y: 3,
    });
    await rerender(ROTATED_ROWS);
    expect(snapshot(state!)).toMatchObject({ matchedIndex: 0, x: "c" });
    expect(warn).not.toHaveBeenCalled();
    await chart.unmount();
  });

  it("writes a state that is not the chart's without selecting it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, chartRef, xScale, rerender } = await mount();
    const other = createState();
    chartRef.current!.actions.selectAt(other, xScale()(1), 50);

    expect(snapshot(other)).toMatchObject({
      isSelected: false,
      matchedIndex: 1,
      x: "b",
    });
    await rerender(ROTATED_ROWS);
    expect(snapshot(other)).toMatchObject({ matchedIndex: 1, x: "b" });
    expect(warn).not.toHaveBeenCalled();
    await chart.unmount();
  });
});

describe("select and clearSelection", () => {
  it("select shows a data index; clearSelection goes back to init", async () => {
    const { chart, chartRef, state, xScale } = await mount();
    chartRef.current!.actions.select(state!, 3);
    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 3,
      x: "d",
      position: xScale()(3),
      y: 4,
    });

    chartRef.current!.actions.clearSelection(state!);
    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: false,
      matchedIndex: -1,
      x: "",
      position: 0,
      y: 0,
    });
    await chart.unmount();
  });

  it("drops a selection whose key leaves the data", async () => {
    const { chart, chartRef, state, rerender } = await mount();
    chartRef.current!.actions.select(state!, 1);
    await rerender(SELECTION_ROWS.filter((row) => row.x !== "b"));
    expect(snapshot(state!)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    await chart.unmount();
  });

  it("warns once for an invalid index or a state that is not the chart's", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, chartRef, state } = await mount();
    const other = createState();

    chartRef.current!.actions.select(state!, 5);
    chartRef.current!.actions.select(state!, 1.5);
    expect(state!.isSelected.value).toBe(false);
    chartRef.current!.actions.select(other, 1);
    chartRef.current!.actions.clearSelection(other);
    expect(other.isSelected.value).toBe(false);

    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((m) => m.includes("not a data index"))).toHaveLength(
      1,
    );
    expect(
      messages.filter((m) => m.includes("not one of this chart's")),
    ).toHaveLength(1);
    await chart.unmount();
  });

  it("warns once for an index that can never be valid, with or without data", async () => {
    for (const rows of [[], SELECTION_ROWS]) {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { chart, chartRef, state } = await mount(rows);
      for (const index of [-1, 1.5, NaN, Infinity]) {
        chartRef.current!.actions.select(state!, index);
        expect(snapshot(state!)).toMatchObject({
          isSelected: false,
          matchedIndex: -1,
        });
      }
      const messages = warn.mock.calls.map(([message]) => String(message));
      expect(
        messages.filter((m) => m.includes("not a data index")),
      ).toHaveLength(1);
      await chart.unmount();
      warn.mockRestore();
    }
  });

  it("clears and warns once when data arrives without an index selected before it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, chartRef, state, rerender } = await mount([]);
    chartRef.current!.actions.select(state!, 7);
    expect(state!.isSelected.value).toBe(true);
    await rerender(SELECTION_ROWS);
    expect(snapshot(state!)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    await rerender(SELECTION_ROWS.slice(1));
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter((m) => m.includes("the data does not have")),
    ).toHaveLength(1);
    await chart.unmount();
  });

  it("the actionsRef drives the same actions", async () => {
    const state = createState();
    const actionsRef = makeMutable<{
      select: (state: SelectionState, index: number) => void;
    } | null>(null);
    const chart = await mountHeadless(
      React.cloneElement(selectionChart({ rows: SELECTION_ROWS, state }), {
        actionsRef,
      }),
    );
    actionsRef.value!.select(state, 4);
    expect(snapshot(state)).toMatchObject({ isSelected: true, x: "e" });
    await chart.unmount();
    expect(actionsRef.value).toBeNull();
  });
});

describe("initial selection and remounts", () => {
  it("shows initialSelectedIndex at mount without reporting it", async () => {
    const changes: (number | null)[] = [];
    const chartRef: SelectionRef = createRef();
    let press: { state: SelectionState; isSelected: boolean } | undefined;
    const element = React.createElement(HookSelectionChart, {
      rows: SELECTION_ROWS,
      chartRef,
      initialSelectedIndex: 1,
      onSelectionChange: (index: number | null) => {
        changes.push(index);
      },
      onState: (next: { state: SelectionState; isSelected: boolean }) => {
        press = next;
      },
    });
    const chart = await mountHeadless(element);
    __flushReactions();
    await chart.rerender(element);

    expect(snapshot(press!.state)).toMatchObject({
      isActive: false,
      isSelected: true,
      matchedIndex: 1,
      x: "b",
      y: 2,
    });
    expect(press!.isSelected).toBe(true);
    expect(changes).toEqual([]);

    chartRef.current!.actions.select(press!.state, 3);
    __flushReactions();
    chartRef.current!.actions.select(press!.state, 3);
    __flushReactions();
    chartRef.current!.actions.clearSelection(press!.state);
    __flushReactions();
    await chart.rerender(element);
    expect(changes).toEqual([3, null]);
    expect(press!.isSelected).toBe(false);
    await chart.unmount();
  });

  // A selection waiting for data keeps isSelected and its index, so nothing is
  // reported until data resolves or drops it.
  const mountWaiting = async (initialSelectedIndex: number) => {
    const changes: (number | null)[] = [];
    let press: { state: SelectionState; isSelected: boolean } | undefined;
    const element = (rows: typeof SELECTION_ROWS) =>
      React.createElement(HookSelectionChart, {
        rows,
        initialSelectedIndex,
        onSelectionChange: (index: number | null) => {
          changes.push(index);
        },
        onState: (next: { state: SelectionState; isSelected: boolean }) => {
          press = next;
        },
      });
    const chart = await mountHeadless(element([]));
    __flushReactions();
    await chart.rerender(element([]));
    __flushReactions();
    return {
      changes,
      press: () => press!,
      setRows: async (rows: typeof SELECTION_ROWS) => {
        await chart.rerender(element(rows));
        __flushReactions();
        await chart.rerender(element(rows));
      },
      unmount: () => chart.unmount(),
    };
  };

  it("keeps an initialSelectedIndex waiting for data without reporting it", async () => {
    const waiting = await mountWaiting(2);
    expect(snapshot(waiting.press().state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      x: "",
      position: 0,
      y: 0,
    });
    expect(waiting.press().isSelected).toBe(true);

    await waiting.setRows(SELECTION_ROWS);
    expect(snapshot(waiting.press().state)).toMatchObject({
      isSelected: true,
      matchedIndex: 2,
      x: "c",
    });
    expect(waiting.changes).toEqual([]);
    await waiting.unmount();
  });

  it("reports null once when data arrives without the waiting index", async () => {
    const waiting = await mountWaiting(7);
    expect(waiting.changes).toEqual([]);
    await waiting.setRows(SELECTION_ROWS);
    expect(snapshot(waiting.press().state)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    expect(waiting.press().isSelected).toBe(false);
    expect(waiting.changes).toEqual([null]);
    await waiting.unmount();
  });

  it("warns once when data arrives without the waiting index", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const waiting = await mountWaiting(7);
    await waiting.setRows(SELECTION_ROWS);
    expect(waiting.press().isSelected).toBe(false);
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter((m) => m.includes("the data does not have")),
    ).toHaveLength(1);
    await waiting.unmount();
  });

  it("clears and warns once for an initialSelectedIndex the data at mount does not have", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { chart, state } = await mount(SELECTION_ROWS, createState(7));
    expect(snapshot(state!)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter((m) => m.includes("the data does not have")),
    ).toHaveLength(1);
    await chart.unmount();
  });

  it("warns once for an initialSelectedIndex that can never be valid", async () => {
    for (const initialSelectedIndex of [-1, 1.5, NaN, Infinity]) {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let press: { state: SelectionState; isSelected: boolean } | undefined;
      const element = React.createElement(HookSelectionChart, {
        rows: SELECTION_ROWS,
        initialSelectedIndex,
        onState: (next: { state: SelectionState; isSelected: boolean }) => {
          press = next;
        },
      });
      const chart = await mountHeadless(element);
      __flushReactions();
      await chart.rerender(element);
      expect(snapshot(press!.state)).toMatchObject({
        isSelected: false,
        matchedIndex: -1,
      });
      const messages = warn.mock.calls.map(([message]) => String(message));
      expect(
        messages.filter((m) => m.includes("initialSelectedIndex")),
      ).toHaveLength(1);
      await chart.unmount();
      warn.mockRestore();
    }
  });

  it("keeps a selection across a remount", async () => {
    const state = createState();
    const first = await mount(SELECTION_ROWS, state);
    first.chartRef.current!.actions.select(state, 2);
    await first.chart.unmount();
    expect(snapshot(state)).toMatchObject({ isSelected: true, x: "c" });

    // Remounted on rotated data: the seed (index 2) is read from the shared
    // values and resolved against the new data.
    const second = await mount(ROTATED_ROWS, state);
    expect(snapshot(state)).toMatchObject({
      isSelected: true,
      matchedIndex: 2,
      x: "b",
      position: second.xScale()(2),
    });
    await second.chart.unmount();
  });
});

// The recorded press Pan chain stands in for the gesture handler: a tap is
// a DOWN and UP that never activates; a press activates (onStart) first.
describe("tap and selectOnRelease through the press gesture", () => {
  beforeEach(() => __recordPanGestures(true));
  afterEach(() => __recordPanGestures(false));

  const pan = () => {
    const gesture = __lastPanGesture();
    if (!gesture) throw new Error("no Pan gesture was built");
    return gestureCallbacks(gesture);
  };
  const down = (x: number, y: number) =>
    pan().onTouchesDown({ changedTouches: [{ id: 1, x, y }] });
  const up = (activated: boolean) => {
    pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
    if (activated) pan().onEnd();
    pan().onFinalize({}, activated);
  };
  const tap = (x: number, y: number) => {
    down(x, y);
    up(false);
  };
  const press = (from: number, to: number, y: number) => {
    down(from, y);
    pan().onStart();
    pan().onTouchesMove({ changedTouches: [{ id: 1, x: to, y }] });
    up(true);
  };

  it("does nothing on a quick tap unless tap is set", async () => {
    const { chart, state, xScale } = await mount();
    tap(xScale()(1), 100);
    expect(snapshot(state!).isSelected).toBe(false);
    expect(snapshot(state!).matchedIndex).toBe(-1);
    await chart.unmount();
  });

  it("a tap selects, the same tap clears, and a tap outside the plot clears", async () => {
    const { chart, state, xScale } = await mount(
      SELECTION_ROWS,
      createState(),
      {
        tap: true,
      },
    );
    tap(xScale()(1), 100);
    expect(snapshot(state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 1,
      x: "b",
      position: xScale()(1),
      y: 2,
    });
    tap(xScale()(1) + 2, 100);
    expect(snapshot(state!).isSelected).toBe(false);

    tap(xScale()(3), 100);
    expect(snapshot(state!).matchedIndex).toBe(3);
    // Below the plot (the chart is 200 px tall): a miss clears.
    tap(xScale()(3), 199.5);
    expect(snapshot(state!).isSelected).toBe(false);
    await chart.unmount();
  });

  it("a tap farther than maxDistance from the nearest category misses", async () => {
    const { chart, state, xScale } = await mount(
      SELECTION_ROWS,
      createState(),
      {
        tap: { maxDistance: 4 },
      },
    );
    tap(xScale()(2) + 5, 100);
    expect(snapshot(state!).isSelected).toBe(false);
    tap(xScale()(2) + 4, 100);
    expect(snapshot(state!).matchedIndex).toBe(2);
    await chart.unmount();
  });

  it("a press returns to the selection, or selects its last category with selectOnRelease", async () => {
    const preview = await mount(SELECTION_ROWS, createState(), { tap: true });
    tap(preview.xScale()(0), 100);
    press(preview.xScale()(1), preview.xScale()(3), 100);
    expect(snapshot(preview.state!)).toMatchObject({
      isActive: false,
      isSelected: true,
      matchedIndex: 0,
      x: "a",
    });
    await preview.chart.unmount();

    const keep = await mount(SELECTION_ROWS, createState(), {
      selectOnRelease: true,
    });
    press(keep.xScale()(1), keep.xScale()(3), 100);
    expect(snapshot(keep.state!)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 3,
      x: "d",
      position: keep.xScale()(3),
      y: 4,
    });
    await keep.chart.unmount();
  });
});

describe("press vs pinch through the press gesture", () => {
  beforeEach(() => __recordPanGestures(true));
  afterEach(() => __recordPanGestures(false));

  type Touch = { id: number; x: number; y: number };
  const pan = () => {
    const gesture = __lastPanGesture();
    if (!gesture) throw new Error("no Pan gesture was built");
    return gestureCallbacks(gesture);
  };
  const manager = () => ({ fail: vi.fn() });
  const touchesDown = (touches: Touch[], m: { fail: () => void }) =>
    pan().onTouchesDown({ changedTouches: touches }, m);

  const mountPinch = async (pinch: boolean, state = createState()) => {
    const chart = await mountHeadless(
      selectionChart({
        rows: SELECTION_ROWS,
        state,
        transformState: createTransformState(),
        transformConfig: { pinch: { enabled: pinch } },
      }),
    );
    __flushReactions();
    return { chart, state };
  };

  it("fails the press when a second finger lands before it activates", async () => {
    const { chart, state } = await mountPinch(true);
    const m = manager();
    touchesDown([{ id: 1, x: 100, y: 100 }], m);
    expect(m.fail).not.toHaveBeenCalled();
    touchesDown([{ id: 2, x: 200, y: 100 }], m);
    expect(m.fail).toHaveBeenCalledTimes(1);
    pan().onStart();
    expect(snapshot(state).isActive).toBe(false);
    expect(snapshot(state).matchedIndex).toBe(-1);
    await chart.unmount();
  });

  it("fails the press when both fingers land in one event", async () => {
    const { chart } = await mountPinch(true);
    const m = manager();
    touchesDown(
      [
        { id: 1, x: 100, y: 100 },
        { id: 2, x: 200, y: 100 },
      ],
      m,
    );
    expect(m.fail).toHaveBeenCalledTimes(1);
    await chart.unmount();
  });

  it("keeps an active press when a second finger lands", async () => {
    const { chart, state } = await mountPinch(true);
    const m = manager();
    touchesDown([{ id: 1, x: 100, y: 100 }], m);
    pan().onStart();
    touchesDown([{ id: 2, x: 200, y: 100 }], m);
    expect(m.fail).not.toHaveBeenCalled();
    expect(snapshot(state).isActive).toBe(true);
    await chart.unmount();
  });

  it("does not fail the press with pinch disabled", async () => {
    const { chart } = await mountPinch(false);
    const m = manager();
    touchesDown([{ id: 1, x: 100, y: 100 }], m);
    touchesDown([{ id: 2, x: 200, y: 100 }], m);
    expect(m.fail).not.toHaveBeenCalled();
    await chart.unmount();
  });
});

// While a finger drives the state, `matchedIndex` is the preview; the
// selection still reaches onSelectionChange.
describe("onSelectionChange while a press is active", () => {
  beforeEach(() => __recordPanGestures(true));
  afterEach(() => __recordPanGestures(false));

  const mountPressed = async () => {
    const changes: (number | null)[] = [];
    const chartRef: SelectionRef = createRef();
    const scales: Scale[] = [];
    let press: { state: SelectionState; isSelected: boolean } | undefined;
    const element = React.createElement(HookSelectionChart, {
      rows: SELECTION_ROWS,
      chartRef,
      onSelectionChange: (index: number | null) => {
        changes.push(index);
      },
      onState: (next: { state: SelectionState; isSelected: boolean }) => {
        press = next;
      },
      onScaleChange: (xScale: Scale) => {
        scales.push(xScale);
      },
    });
    const chart = await mountHeadless(element);
    __flushReactions();
    const gesture = __lastPanGestureWith("onTouchesDown");
    if (!gesture) throw new Error("no press Pan gesture was built");
    const pan = gestureCallbacks(gesture);
    const x = (index: number) => scales[scales.length - 1]!(index);
    pan.onTouchesDown({ changedTouches: [{ id: 1, x: x(3), y: 100 }] });
    pan.onStart();
    __flushReactions();
    return {
      changes,
      state: () => press!.state,
      actions: () => chartRef.current!.actions,
      move: (index: number) => {
        pan.onTouchesMove({ changedTouches: [{ id: 1, x: x(index), y: 100 }] });
        __flushReactions();
      },
      release: () => {
        pan.onTouchesUp({ changedTouches: [{ id: 1 }] });
        pan.onEnd();
        pan.onFinalize({}, true);
        __flushReactions();
      },
      unmount: () => chart.unmount(),
    };
  };

  it("reports a selection and its clearing made during the press", async () => {
    const pressed = await mountPressed();
    expect(snapshot(pressed.state())).toMatchObject({
      isActive: true,
      matchedIndex: 3,
    });
    pressed.actions().select(pressed.state(), 1);
    __flushReactions();
    pressed.actions().clearSelection(pressed.state());
    __flushReactions();
    expect(pressed.changes).toEqual([1, null]);
    await pressed.unmount();
  });

  it("reports each new selection during the press, and no preview", async () => {
    const pressed = await mountPressed();
    pressed.actions().select(pressed.state(), 1);
    __flushReactions();
    pressed.move(4);
    pressed.actions().select(pressed.state(), 2);
    __flushReactions();
    pressed.move(0);
    expect(snapshot(pressed.state()).matchedIndex).toBe(0);
    pressed.release();
    expect(snapshot(pressed.state())).toMatchObject({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
    });
    expect(pressed.changes).toEqual([1, 2]);
    await pressed.unmount();
  });
});
