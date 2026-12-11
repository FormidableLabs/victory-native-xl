import { describe, expect, it } from "vitest";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";
import {
  createPressModel,
  type PressEvent,
  reduceChartPress,
} from "../../../shared/press/reduceChartPress";
import {
  type ChartPressData,
  type ChartPressLayout,
  createChartPressTouchHandler,
} from "./applyChartPressTouch";
import { createCartesianPressAdapter } from "./cartesianPressAdapter";
import {
  type ChartPressOptions,
  DEFAULT_CHART_PRESS_OPTIONS,
  getChartTapOptions,
} from "./chartPressSelection";
import { createChartPressState } from "./chartPressStateInit";
import type { ChartHitShape } from "./getChartShapeTapHit";

// x values 1, 2, 3 on the reversed x domain [3, 1]: drawn right to left,
// at x = 200, 100 and 0.
const reversed: ChartPressData = {
  ix: [1, 2, 3],
  ox: [200, 100, 0],
  categoryOrder: "descending",
  y: { y: { i: [5, 6, 7], o: [50, 40, 30] } },
};
const layout: ChartPressLayout = {
  orientation: "vertical",
  yKeys: ["y"],
  valueAxis: { range: [100, 0], domain: [0, 10], type: "linear" },
};
const options: ChartPressOptions = {
  ...DEFAULT_CHART_PRESS_OPTIONS,
  tap: getChartTapOptions(true),
  plotBounds: { left: 0, right: 200, top: 0, bottom: 100 },
};

type Init = { x: number; y: { y: number } };
const newState = () =>
  createChartPressState<Init>({ x: 0, y: { y: 0 } }, shared);

/** Run press events through the reducer and the chart's press adapter. */
const run = (data: ChartPressData, events: PressEvent[]) => {
  const adapter = createCartesianPressAdapter<Init>({
    tData: shared(data),
    pressLayout: shared(layout),
    pressOptions: shared(options),
    hitShapes: shared<ChartHitShape[]>([]),
  });
  const state = newState();
  let model = createPressModel(1);
  for (const event of events) {
    const ctx = adapter.getContext(undefined);
    model = reduceChartPress(model, event, adapter.getSelection(ctx));
    adapter.applyOutputs(model, ctx, [state]);
  }
  return state;
};

const press = (x: number): PressEvent[] => [
  { type: "DOWN", id: 1, x, y: 50 },
  { type: "ACTIVATE" },
];

// Where each touch lands, and the datum under it.
const touches: [number, number][] = [
  [100, 1],
  [200, 0],
  [0, 2],
  [160, 0],
  [40, 2],
  [-20, 2],
  [230, 0],
];

describe("press on a reversed x scale", () => {
  it.each(touches)("a press at x = %d finds datum %d", (x, index) => {
    const state = run(reversed, press(x));
    expect(state.matchedIndex.value).toBe(index);
    expect(state.x.value.value).toBe(reversed.ix[index]);
  });

  it.each(touches.filter(([x]) => x >= 0 && x <= 200))(
    "a tap at x = %d selects datum %d",
    (x, index) => {
      const state = run(reversed, [{ type: "TAP", x, y: 50 }]);
      expect(state.isSelected.value).toBe(true);
      expect(state.matchedIndex.value).toBe(index);
    },
  );

  it.each(touches)("selectAt at x = %d finds datum %d", (x, index) => {
    const state = newState();
    createChartPressTouchHandler<Init>(shared(reversed), shared(layout))(
      state,
      x,
      50,
    );
    expect(state.matchedIndex.value).toBe(index);
  });

  it("finds the nearest drawn datum across a gap", () => {
    const gap: ChartPressData = {
      ...reversed,
      ix: [1, 2, 3, 4],
      ox: [300, Number.NaN, 100, 0],
      y: { y: { i: [5, 6, 7, 8], o: [50, 40, 30, 20] } },
    };
    expect(run(gap, press(280)).matchedIndex.value).toBe(0);
    expect(run(gap, press(210)).matchedIndex.value).toBe(0);
    expect(run(gap, press(190)).matchedIndex.value).toBe(2);
  });

  it("gives a tie between two categories to the later one, as before", () => {
    const ascending: ChartPressData = {
      ...reversed,
      ox: [0, 100, 200],
      categoryOrder: "ascending",
    };
    expect(run(ascending, press(50)).matchedIndex.value).toBe(1);
    expect(run(reversed, press(50)).matchedIndex.value).toBe(2);
  });
});
