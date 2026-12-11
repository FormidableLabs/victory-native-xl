import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  receivedCallback,
  receivedSource,
} from "../../../test/utils/receivedCallback";
import { chartHoverGesture } from "./chartHoverGesture";

/** A chainable stand-in for RNGH's hover builder. */
type Builder = Record<string, ReturnType<typeof vi.fn>>;

const CALLBACKS = ["onBegin", "onUpdate", "onEnd", "onFinalize"];

const createBuilder = (): Builder => {
  const builder: Builder = {};
  for (const method of CALLBACKS) {
    builder[method] = vi.fn(() => builder);
  }
  return builder;
};

// vi.mock is hoisted above the imports, so the builder holder is too.
const gesture = vi.hoisted((): { Hover?: () => Builder } => ({}));
let hover: Builder;

vi.mock("react-native-gesture-handler", () => ({ Gesture: gesture }));

const callback = (method: string) => receivedCallback(hover[method]);

describe("chartHoverGesture", () => {
  beforeEach(() => {
    hover = createBuilder();
    gesture.Hover = () => hover;
  });
  afterEach(() => vi.restoreAllMocks());

  it("dispatches HOVER while the pointer moves and HOVER_EXIT when it leaves", () => {
    const dispatch = vi.fn();
    expect(chartHoverGesture(dispatch)).toBe(hover);

    callback("onBegin")({ x: 10, y: 20 });
    callback("onUpdate")({ x: 30, y: 40 });
    callback("onEnd")();
    callback("onFinalize")();
    expect(dispatch.mock.calls.map(([event]) => event)).toEqual([
      { type: "HOVER", x: 10, y: 20 },
      { type: "HOVER", x: 30, y: 40 },
      { type: "HOVER_EXIT" },
      { type: "HOVER_EXIT" },
    ]);
  });

  it("marks every hover callback as a worklet", () => {
    chartHoverGesture(vi.fn());
    for (const method of CALLBACKS) {
      expect(receivedSource(hover[method]), method).toMatch(
        /^[^{]*\{\s*"worklet";/,
      );
    }
  });
});
