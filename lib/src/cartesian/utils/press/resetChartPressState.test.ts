import { describe, expect, it } from "vitest";
import type { ChartPressState } from "../../hooks/useChartPressState";
import { createChartPressState } from "./chartPressStateInit";
import { resetChartPressState } from "./resetChartPressState";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";

describe("resetChartPressState", () => {
  it("restores the hook's init values", () => {
    const init = { x: 7, y: { high: 1, low: 2 } };
    const state = createChartPressState(init, shared);
    state.isActive.value = true;
    state.matchedIndex.value = 3;
    state.yIndex.value = 1;
    state.x.value.value = 42;
    state.x.position.value = 120;
    state.y.high.value.value = 12;
    state.y.high.position.value = 80;
    state.y.low.value.value = 6;
    state.y.low.position.value = 140;

    resetChartPressState(state);

    expect(state.isActive.value).toBe(false);
    expect(state.matchedIndex.value).toBe(-1);
    expect(state.yIndex.value).toBe(-1);
    expect([state.x.value.value, state.x.position.value]).toEqual([7, 0]);
    expect([state.y.high.value.value, state.y.high.position.value]).toEqual([
      1, 0,
    ]);
    expect([state.y.low.value.value, state.y.low.position.value]).toEqual([
      2, 0,
    ]);
  });

  it("keeps the values of a hand-built state, which has no init", () => {
    const state = {
      isActive: shared(true),
      isSelected: shared(false),
      matchedIndex: shared(3),
      x: {
        value: shared(42),
        position: shared(120),
      },
      y: {
        high: {
          value: shared(12),
          position: shared(80),
        },
        low: {
          value: shared(6),
          position: shared(140),
        },
      },
      yIndex: shared(1),
    } satisfies ChartPressState<{
      x: number;
      y: { high: number; low: number };
    }>;

    resetChartPressState<{
      x: number;
      y: { high: number; low: number };
    }>(state);

    expect(state.isActive.value).toBe(false);
    expect(state.matchedIndex.value).toBe(-1);
    expect(state.yIndex.value).toBe(-1);
    expect(state.x.value.value).toBe(42);
    expect(state.x.position.value).toBe(0);
    expect(state.y.high.value.value).toBe(12);
    expect(state.y.high.position.value).toBe(0);
    expect(state.y.low.value.value).toBe(6);
    expect(state.y.low.position.value).toBe(0);
  });
});
