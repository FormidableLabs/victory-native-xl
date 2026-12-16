import { describe, expect, it } from "vitest";
import { makeTransform } from "../../../test/press/pressCore";
import {
  createPressModel,
  PRESS_OUTPUT_APPLY,
  PRESS_OUTPUT_FREE,
  PRESS_OUTPUT_NONE,
  PRESS_OUTPUT_RESET,
  type PressModel,
} from "../../shared/press/reduceChartPress";
import { computePieSlices } from "../../pie/utils/computePieSlices";
import { applyPolarPressOutputs } from "./applyPolarPressOutputs";
import { createPolarHitLayer } from "./getPolarPressHit";
import { createPolarPressState, type PolarPressState } from "./polarPressState";
import { fakeSharedValue as plainValue } from "../../../test/utils/fakeSharedValue";

const center = { x: 200, y: 200 };
const layer = createPolarHitLayer({
  order: 0,
  slices: computePieSlices({
    data: [10, 20, 30, 40].map((value) => ({ value, label: String(value) })),
    valueKey: "value",
    labelKey: "label",
    colorKey: "color",
    startAngle: 0,
    circleSweepDegrees: 360,
    innerRadius: 0,
    radius: 200,
    center,
  }),
  center,
  innerRadius: 0,
  outerRadius: 200,
  startAngle: 0,
  sweep: 360,
});

const snapshot = (state: PolarPressState) => ({
  isActive: state.isActive.value,
  matchedIndex: state.matchedIndex.value,
  value: state.value.value,
  angle: state.angle.value,
  radius: state.radius.value,
  centroid: [state.centroid.x.value, state.centroid.y.value],
});

const modelWith = (
  out: number[],
  pointer = { x: 200, y: 300 },
): PressModel => ({
  ...createPressModel(out.length),
  lastPointer: out.map(() => pointer),
  out,
});

describe("applyPolarPressOutputs", () => {
  it("APPLY activates and writes the hit at the last pointer", () => {
    const state = createPolarPressState(plainValue);
    applyPolarPressOutputs(
      modelWith([PRESS_OUTPUT_APPLY]),
      { layers: [layer], transform: undefined },
      [state],
    );
    const result = snapshot(state);
    expect(result).toMatchObject({
      isActive: true,
      matchedIndex: 1,
      value: 20,
      angle: 90,
      radius: 100,
    });
    expect(result.centroid[0]).toBeCloseTo(230.901699, 5);
    expect(result.centroid[1]).toBeCloseTo(295.105652, 5);
  });

  it("inverts the pointer through the transform", () => {
    const state = createPolarPressState(plainValue);
    applyPolarPressOutputs(
      modelWith([PRESS_OUTPUT_APPLY], { x: 200, y: 400 }),
      { layers: [layer], transform: makeTransform(2, 2, -200, -200) },
      [state],
    );
    expect(snapshot(state)).toMatchObject({ matchedIndex: 1, radius: 100 });
  });

  it("FREE keeps the outputs, RESET restores the reset values, NONE leaves the state", () => {
    const states = [0, 1, 2].map(() => createPolarPressState(plainValue));
    const ctx = { layers: [layer], transform: undefined };
    applyPolarPressOutputs(
      modelWith([PRESS_OUTPUT_APPLY, PRESS_OUTPUT_APPLY, PRESS_OUTPUT_APPLY]),
      ctx,
      states,
    );
    const held = snapshot(states[2]!);

    applyPolarPressOutputs(
      modelWith([PRESS_OUTPUT_FREE, PRESS_OUTPUT_RESET, PRESS_OUTPUT_NONE]),
      ctx,
      states,
    );
    expect(snapshot(states[0]!)).toEqual({ ...held, isActive: false });
    expect(snapshot(states[1]!)).toEqual({
      isActive: false,
      matchedIndex: -1,
      value: 0,
      angle: 0,
      radius: 0,
      centroid: [0, 0],
    });
    expect(snapshot(states[2]!)).toEqual(held);
  });

  it("writes no match, with the pointer, when no slice is hittable", () => {
    const state = createPolarPressState(plainValue);
    applyPolarPressOutputs(
      modelWith([PRESS_OUTPUT_APPLY]),
      { layers: [{ ...layer, slices: [] }], transform: undefined },
      [state],
    );
    expect(snapshot(state)).toEqual({
      isActive: true,
      matchedIndex: -1,
      value: 0,
      angle: 90,
      radius: 100,
      centroid: [0, 0],
    });
  });
});
