import { describe, expect, it } from "vitest";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";
import { createChartPressState } from "./chartPressStateInit";
import {
  readPressSelectionSeed,
  writePressSelectedIndex,
} from "../../../shared/press/pressStates";

describe("readPressSelectionSeed", () => {
  it("seeds the selection, not the datum a press previews", () => {
    const state = createChartPressState({ x: 0, y: { y: 0 } }, shared);
    state.isSelected.value = true;
    writePressSelectedIndex(state, { index: 2 });
    // A finger previews datum 4.
    state.isActive.value = true;
    state.matchedIndex.value = 4;
    const idle = createChartPressState({ x: 0, y: { y: 0 } }, shared);
    expect(readPressSelectionSeed([state, idle])).toEqual([2, null]);
  });

  it("reads matchedIndex from a selected state built without the hooks", () => {
    const isSelected = shared(true);
    const matchedIndex = shared(3);
    expect(readPressSelectionSeed([{ isSelected, matchedIndex }])).toEqual([3]);
  });
});
