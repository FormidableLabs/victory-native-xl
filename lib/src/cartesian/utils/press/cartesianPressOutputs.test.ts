import { describe, expect, it } from "vitest";
import {
  createPressModel,
  type PressEvent,
  type PressModel,
  reduceChartPress,
} from "../../../shared/press/reduceChartPress";
import type { ChartPressState } from "../../hooks/useChartPressState";
import { applyPressOutputs, type PressContext } from "./cartesianPressOutputs";
import { createChartPressState } from "./chartPressStateInit";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";

const down = (id: number, x = 130, y = 50): PressEvent => ({
  type: "DOWN",
  id,
  x,
  y,
});
const up = (id: number): PressEvent => ({ type: "UP", id });
const ACTIVATE: PressEvent = { type: "ACTIVATE" };
const data = (version: number): PressEvent => ({
  type: "DATA_CHANGED",
  version,
});

const reduceAll = (model: PressModel, events: PressEvent[]) =>
  events.reduce((current, event) => reduceChartPress(current, event), model);

describe("applyPressOutputs", () => {
  const init = { x: -1, y: { a: -2 } };
  const ctx: PressContext = {
    orientation: "vertical",
    yKeys: ["a"],
    categoryPositions: [0, 100, 200, 300, 400],
    xValues: [0, 1, 2, 3, 4],
    series: {
      a: { positions: [400, 300, 200, 100, 0], values: [0, 10, 20, 30, 40] },
    },
    valueAxis: { range: [400, 0], domain: [0, 40], type: "linear" },
    transform: undefined,
  };
  const output = (state: ChartPressState<typeof init>) => ({
    isActive: state.isActive.value,
    matchedIndex: state.matchedIndex.value,
    x: [state.x.value.value, state.x.position.value],
    a: [state.y.a.value.value, state.y.a.position.value],
  });

  it("applies, frees, and resets the five-point fixture", () => {
    const pressStates = [
      createChartPressState(init, shared),
      createChartPressState(init, shared),
    ];

    let model = reduceAll(createPressModel(2), [
      down(1, 130, 50),
      down(2, 330, 50),
      ACTIVATE,
    ]);
    applyPressOutputs(model, ctx, pressStates);
    expect(pressStates.map(output)).toEqual([
      { isActive: true, matchedIndex: 1, x: [1, 100], a: [10, 300] },
      { isActive: true, matchedIndex: 3, x: [3, 300], a: [30, 100] },
    ]);

    model = reduceChartPress(model, up(2));
    applyPressOutputs(model, ctx, pressStates);
    expect(pressStates.map(output)[1]).toEqual({
      isActive: false,
      matchedIndex: 3,
      x: [3, 300],
      a: [30, 100],
    });

    model = reduceChartPress(model, data(2));
    applyPressOutputs(model, ctx, pressStates);
    expect(pressStates.map(output)).toEqual([
      { isActive: true, matchedIndex: 1, x: [1, 100], a: [10, 300] },
      { isActive: false, matchedIndex: -1, x: [-1, 0], a: [-2, 0] },
    ]);
  });

  it("inverts the pointer through the transform", () => {
    const state = createChartPressState(init, shared);
    const model = reduceAll(createPressModel(1), [down(1, 130, 50), ACTIVATE]);
    applyPressOutputs(
      model,
      // translate by +100: the pointer at 130 is canvas x 30
      { ...ctx, transform: [1, 0, 0, 100, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
      [state],
    );
    expect(state.matchedIndex.value).toBe(0);
  });

  it("skips press states it has no outputs for", () => {
    const model = reduceAll(createPressModel(2), [down(1), ACTIVATE]);
    expect(() => applyPressOutputs(model, ctx, [])).not.toThrow();
  });
});
