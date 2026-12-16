import React from "react";
import { makeMutable } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  PolarActionsHandle,
  PolarChartRef,
  PolarPressState,
  usePolarPressState,
} from "victory-native";
import {
  __enableReactions,
  __flushReactions,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGestureWith,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import { createTransformState } from "./fixtures/mountedCharts";
import {
  FOUR_SLICES,
  HookSelectionPolarChart,
  polarPoint,
  POLAR_CENTER,
  selectionPolarChart,
} from "./fixtures/mountedPolarCharts";
import { mountHeadless } from "./utils/mountHeadless";
import { gestureCallbacks } from "./utils/gestureCallbacks";
import { createPolarPressState } from "../../src/polar/utils/polarPressState";

// Mounted PolarChart selections: the recorded press Pan chain stands in for the
// gesture handler, a tap is a DOWN and UP that never activates, and reactions
// run on __flushReactions().
//
// The donut: radius 160, hole 80, 10° pads. FOUR_SLICES' slots are
// [0, 42), [42, 116), [116, 222) and [222, 360); each draws 5° in from
// both ends.

beforeEach(() => {
  __recordPanGestures(true);
  __enableReactions(true);
});
afterEach(() => {
  __recordPanGestures(false);
  __enableReactions(false);
  vi.restoreAllMocks();
});

// The press Pan: a transformed chart builds its transform Pans after it.
const pan = () => {
  const gesture = __lastPanGestureWith("onTouchesDown");
  if (!gesture) throw new Error("no press Pan gesture was built");
  return gestureCallbacks(gesture);
};
const down = (angle: number, radius: number, m?: { fail: () => void }) =>
  pan().onTouchesDown(
    { changedTouches: [{ id: 1, ...polarPoint(angle, radius) }] },
    m,
  );
const up = (activated: boolean) => {
  pan().onTouchesUp({ changedTouches: [{ id: 1 }] });
  if (activated) pan().onEnd();
  pan().onFinalize({}, activated);
};
const tap = (angle: number, radius: number) => {
  down(angle, radius);
  up(false);
};
const press = (from: number, to: number, radius: number) => {
  down(from, radius);
  pan().onStart();
  pan().onTouchesMove({
    changedTouches: [{ id: 1, ...polarPoint(to, radius) }],
  });
  up(true);
};

const snapshot = (state: PolarPressState) => ({
  isActive: state.isActive.value,
  isSelected: state.isSelected.value,
  matchedIndex: state.matchedIndex.value,
  value: state.value.value,
});

const newState = (initialSelectedIndex?: number) =>
  createPolarPressState(makeMutable, initialSelectedIndex);

const mount = async (props: Parameters<typeof selectionPolarChart>[0]) => {
  const chart = await mountHeadless(selectionPolarChart(props));
  __flushReactions();
  return chart;
};

describe("PolarChart tap", () => {
  it("does nothing on a quick tap unless tap is set", async () => {
    const state = newState();
    const chart = await mount({ chartPressState: state });
    tap(79, 120);
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: false,
      matchedIndex: -1,
      value: 0,
    });
    await chart.unmount();
  });

  it("selects the drawn slice and shows it at its centroid; the same slice clears", async () => {
    const state = newState();
    const chart = await mount({
      chartPressState: state,
      chartPressConfig: { tap: true },
    });
    tap(79, 150);
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 1,
      value: 20,
    });
    // The slot's middle at the middle of the ring, wherever the tap was.
    expect(state.angle.value).toBeCloseTo(79, 9);
    expect(state.radius.value).toBeCloseTo(120, 9);
    expect(state.centroid.x.value).toBeCloseTo(polarPoint(79, 120).x, 9);
    expect(state.centroid.y.value).toBeCloseTo(polarPoint(79, 120).y, 9);

    tap(100, 100);
    expect(snapshot(state).isSelected).toBe(false);
    await chart.unmount();
  });

  it("misses (and clears) in the hole, on a pad gap and outside", async () => {
    const state = newState();
    const chart = await mount({
      chartPressState: state,
      chartPressConfig: { tap: true },
    });
    for (const [angle, radius] of [
      [79, 40], // the hole: the press would hit slice 1 here
      [42, 120], // the gap between slices 0 and 1
      [79, 165], // outside the outer radius
    ] as const) {
      tap(169, 120);
      expect(snapshot(state).matchedIndex).toBe(2);
      tap(angle, radius);
      expect(snapshot(state), `${angle}° ${radius}`).toEqual({
        isActive: false,
        isSelected: false,
        matchedIndex: -1,
        value: 0,
      });
    }
    await chart.unmount();
  });

  it("returns to the selection after a press, or keeps the last slice with selectOnRelease", async () => {
    const preview = newState();
    const first = await mount({
      chartPressState: preview,
      chartPressConfig: { tap: true },
    });
    tap(20, 120);
    press(79, 300, 120);
    expect(snapshot(preview)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 0,
      value: 10,
    });
    await first.unmount();

    const keep = newState();
    const second = await mount({
      chartPressState: keep,
      chartPressConfig: { selectOnRelease: true },
    });
    // The press hits by angle, so the hole does not stop it.
    press(79, 300, 40);
    expect(snapshot(keep)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 3,
      value: 40,
    });
    await second.unmount();
  });

  it("hits the drawn slice through a transform", async () => {
    const state = newState();
    const transformState = createTransformState();
    const chart = await mount({
      chartPressState: state,
      chartPressConfig: { tap: true },
      transformState,
      transformConfig: { pinch: { enabled: false } },
    });
    // The transform scales by 2 and translates by (-40, -30): a canvas
    // point p shows at 2p + (-40, -30).
    const shown = (angle: number, radius: number) => {
      const p = polarPoint(angle, radius);
      return { x: 2 * p.x - 40, y: 2 * p.y - 30 };
    };
    const tapAt = ({ x, y }: { x: number; y: number }) => {
      pan().onTouchesDown({ changedTouches: [{ id: 1, x, y }] });
      up(false);
    };
    tapAt(shown(169, 120));
    expect(snapshot(state).matchedIndex).toBe(2);
    tapAt(shown(169, 40));
    expect(snapshot(state).isSelected).toBe(false);
    await chart.unmount();
  });
});

describe("PolarChart actionsRef", () => {
  it("select shows a slice; clearSelection goes back to init; a data change keeps it by label", async () => {
    const state = newState();
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    const chart = await mount({ chartPressState: state, actionsRef });

    actionsRef.value!.select(state, 2);
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      value: 30,
    });
    expect(state.angle.value).toBeCloseTo(169, 9);

    // "c" moves to index 0.
    await chart.rerender(
      selectionPolarChart({
        chartPressState: state,
        actionsRef,
        data: [FOUR_SLICES[2]!, FOUR_SLICES[0]!, FOUR_SLICES[1]!],
      }),
    );
    __flushReactions();
    expect(snapshot(state)).toMatchObject({
      isSelected: true,
      matchedIndex: 0,
      value: 30,
    });

    actionsRef.value!.clearSelection(state);
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: false,
      matchedIndex: -1,
      value: 0,
    });
    expect(state.centroid.x.value).toBe(0);

    await chart.unmount();
    expect(actionsRef.value).toBeNull();
  });

  it("a ref object gets the actions from JS", async () => {
    const state = newState();
    const actionsRef = React.createRef<PolarActionsHandle>();
    const chart = await mount({ chartPressState: state, actionsRef });
    actionsRef.current!.select(state, 3);
    expect(snapshot(state)).toMatchObject({ isSelected: true, value: 40 });
    await chart.unmount();
  });

  it("a ref gets the canvas and the actions", async () => {
    const state = newState();
    const ref = React.createRef<PolarChartRef>();
    const chart = await mount({ chartPressState: state, ref });
    // Headless: no Canvas is mounted.
    expect(ref.current!.canvas).toBeNull();
    expect(typeof ref.current!.actions.resetViewport).toBe("function");
    ref.current!.actions.select(state, 1);
    expect(snapshot(state)).toMatchObject({ isSelected: true, value: 20 });
    await chart.unmount();
    expect(ref.current).toBeNull();
  });

  it("warns once for an invalid index or a state that is not the chart's", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const state = newState();
    const other = newState();
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    const chart = await mount({ chartPressState: state, actionsRef });

    actionsRef.value!.select(state, 4);
    actionsRef.value!.select(state, 0.5);
    expect(state.isSelected.value).toBe(false);
    actionsRef.value!.select(other, 1);
    actionsRef.value!.clearSelection(other);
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
    for (const data of [[], FOUR_SLICES]) {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const state = newState();
      const actionsRef = makeMutable<PolarActionsHandle | null>(null);
      const chart = await mount({ chartPressState: state, actionsRef, data });
      for (const index of [-1, 1.5, NaN, Infinity]) {
        actionsRef.value!.select(state, index);
        expect(snapshot(state)).toMatchObject({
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
    const state = newState();
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    const chart = await mount({ chartPressState: state, actionsRef, data: [] });
    actionsRef.value!.select(state, 7);
    expect(state.isSelected.value).toBe(true);
    await chart.rerender(
      selectionPolarChart({ chartPressState: state, actionsRef }),
    );
    __flushReactions();
    expect(snapshot(state)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    await chart.rerender(
      selectionPolarChart({
        chartPressState: state,
        actionsRef,
        data: FOUR_SLICES.slice(1),
      }),
    );
    __flushReactions();
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter((m) => m.includes("the data does not have")),
    ).toHaveLength(1);
    await chart.unmount();
  });
});

describe("usePolarPressState options", () => {
  it("shows initialSelectedIndex at mount without reporting it, then reports changes", async () => {
    const changes: (number | null)[] = [];
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    let press: ReturnType<typeof usePolarPressState> | undefined;
    const element = React.createElement(HookSelectionPolarChart, {
      initialSelectedIndex: 1,
      onSelectionChange: (index: number | null) => {
        changes.push(index);
      },
      actionsRef,
      onState: (next: ReturnType<typeof usePolarPressState>) => {
        press = next;
      },
    });
    const chart = await mountHeadless(element);
    __flushReactions();
    await chart.rerender(element);

    expect(snapshot(press!.state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 1,
      value: 20,
    });
    expect(press!.isSelected).toBe(true);
    expect(changes).toEqual([]);

    actionsRef.value!.select(press!.state, 3);
    __flushReactions();
    actionsRef.value!.clearSelection(press!.state);
    __flushReactions();
    await chart.rerender(element);
    expect(changes).toEqual([3, null]);
    expect(press!.isSelected).toBe(false);
    await chart.unmount();
  });

  it("reports a selection and its clearing made while a press is active", async () => {
    const changes: (number | null)[] = [];
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    let press: ReturnType<typeof usePolarPressState> | undefined;
    const element = React.createElement(HookSelectionPolarChart, {
      onSelectionChange: (index: number | null) => {
        changes.push(index);
      },
      actionsRef,
      onState: (next: ReturnType<typeof usePolarPressState>) => {
        press = next;
      },
    });
    const chart = await mountHeadless(element);
    __flushReactions();
    down(60, 120);
    pan().onStart();
    __flushReactions();
    expect(snapshot(press!.state)).toMatchObject({
      isActive: true,
      matchedIndex: 1,
    });

    actionsRef.value!.select(press!.state, 3);
    __flushReactions();
    actionsRef.value!.clearSelection(press!.state);
    __flushReactions();
    actionsRef.value!.select(press!.state, 2);
    __flushReactions();
    pan().onTouchesMove({
      changedTouches: [{ id: 1, ...polarPoint(20, 120) }],
    });
    __flushReactions();
    up(true);
    __flushReactions();
    expect(snapshot(press!.state)).toMatchObject({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
    });
    expect(changes).toEqual([3, null, 2]);
    await chart.unmount();
  });

  // A selection waiting for data stays selected with its index, so a remount
  // keeps it and data resolves it.
  it("keeps an initialSelectedIndex waiting for data across a remount", async () => {
    const state = newState(2);
    const first = await mount({ chartPressState: state, data: [] });
    await first.rerender(
      selectionPolarChart({ chartPressState: state, data: [] }),
    );
    __flushReactions();
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      value: 0,
    });
    await first.unmount();

    const second = await mount({ chartPressState: state, data: [] });
    expect(snapshot(state)).toMatchObject({
      isSelected: true,
      matchedIndex: 2,
    });
    await second.rerender(selectionPolarChart({ chartPressState: state }));
    __flushReactions();
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      value: 30,
    });
    await second.unmount();
  });

  it("keeps a selection across a remount", async () => {
    const state = newState();
    const actionsRef = makeMutable<PolarActionsHandle | null>(null);
    const first = await mount({ chartPressState: state, actionsRef });
    actionsRef.value!.select(state, 2);
    await first.unmount();
    expect(snapshot(state)).toMatchObject({ isSelected: true, value: 30 });

    const second = await mount({ chartPressState: state });
    expect(snapshot(state)).toEqual({
      isActive: false,
      isSelected: true,
      matchedIndex: 2,
      value: 30,
    });
    await second.unmount();
  });

  it("warns once when data arrives without the waiting index", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const state = newState(7);
    const chart = await mount({ chartPressState: state, data: [] });
    expect(state.isSelected.value).toBe(true);
    await chart.rerender(selectionPolarChart({ chartPressState: state }));
    __flushReactions();
    expect(snapshot(state)).toMatchObject({
      isSelected: false,
      matchedIndex: -1,
    });
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter((m) => m.includes("the data does not have")),
    ).toHaveLength(1);
    await chart.unmount();
  });

  it("clears and warns once for an initialSelectedIndex the data at mount does not have", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const state = newState(7);
    const chart = await mount({ chartPressState: state });
    expect(snapshot(state)).toMatchObject({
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
      let press: ReturnType<typeof usePolarPressState> | undefined;
      const element = React.createElement(HookSelectionPolarChart, {
        initialSelectedIndex,
        onState: (next: ReturnType<typeof usePolarPressState>) => {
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
});

describe("PolarChart press vs pinch", () => {
  const manager = () => ({ fail: vi.fn() });
  const mountPinch = async (pinch: boolean) => {
    const state = newState();
    const chart = await mount({
      chartPressState: state,
      transformState: createTransformState(),
      transformConfig: { pinch: { enabled: pinch } },
    });
    return { chart, state };
  };
  const second = (m: { fail: () => void }) =>
    pan().onTouchesDown(
      { changedTouches: [{ id: 2, x: POLAR_CENTER.x, y: 10 }] },
      m,
    );

  it("fails the press when a second finger lands before it activates", async () => {
    const { chart, state } = await mountPinch(true);
    const m = manager();
    down(79, 120, m);
    expect(m.fail).not.toHaveBeenCalled();
    second(m);
    expect(m.fail).toHaveBeenCalledTimes(1);
    pan().onStart();
    expect(snapshot(state).isActive).toBe(false);
    await chart.unmount();
  });

  it("keeps an active press when a second finger lands", async () => {
    const { chart, state } = await mountPinch(true);
    const m = manager();
    down(79, 120, m);
    pan().onStart();
    second(m);
    expect(m.fail).not.toHaveBeenCalled();
    expect(snapshot(state).isActive).toBe(true);
    await chart.unmount();
  });

  it("does not fail the press with pinch disabled", async () => {
    const { chart } = await mountPinch(false);
    const m = manager();
    down(79, 120, m);
    second(m);
    expect(m.fail).not.toHaveBeenCalled();
    await chart.unmount();
  });
});
