import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  composeTransformGestures,
  panTransformGesture,
  pinchTransformGesture,
} from "./transformGestures";
import {
  receivedCallback,
  receivedSource,
} from "../../../test/utils/receivedCallback";

/** A chainable stand-in for RNGH's pan builder, with or without a method. */
type Builder = Record<string, ReturnType<typeof vi.fn>>;
let pan: Builder;
let pinch: Builder;

const createBuilder = (methods: string[]): Builder => {
  const builder: Builder = {};
  for (const method of methods) {
    builder[method] = vi.fn(() => builder);
  }
  return builder;
};

const CALLBACKS = ["onBegin", "onStart", "onChange", "onEnd", "onFinalize"];

vi.mock("react-native-gesture-handler", () => ({
  Gesture: {
    Pan: () => pan,
    Pinch: () => pinch,
    Simultaneous: (...gestures: unknown[]) => ({ gestures }),
  },
}));

/** The callback a builder method received. */
const callback = (builder: Builder, method: string) =>
  receivedCallback(builder[method]);

describe("panTransformGesture", () => {
  beforeEach(() => {
    pan = createBuilder([
      ...CALLBACKS,
      "averageTouches",
      "activeOffsetX",
      "activeOffsetY",
      "failOffsetX",
      "failOffsetY",
      "onTouchesDown",
    ]);
  });

  it("follows the centroid of the fingers", () => {
    expect(panTransformGesture(vi.fn())).toBe(pan);
    expect(pan.averageTouches).toHaveBeenCalledWith(true);
  });

  it("still returns a pan from a builder without averageTouches", () => {
    pan = createBuilder(CALLBACKS);
    expect(panTransformGesture(vi.fn())).toBe(pan);
    expect(pan.onChange).toHaveBeenCalledTimes(1);
  });

  // A pan along one axis activates on a drag along it and
  // fails on a drag along the other, so a parent ScrollView can scroll. iOS
  // needs both: a pan without an activation criterion activates before its
  // fail offset is reached.
  const OFFSETS = [
    "activeOffsetX",
    "activeOffsetY",
    "failOffsetX",
    "failOffsetY",
  ];
  it("fails an x-only pan on a vertical drag, and a y-only pan on a horizontal one", () => {
    panTransformGesture(vi.fn(), { dimensions: "x" });
    expect(pan.activeOffsetX).toHaveBeenCalledWith([-10, 10]);
    expect(pan.failOffsetY).toHaveBeenCalledWith([-10, 10]);
    expect(pan.activeOffsetY).not.toHaveBeenCalled();
    expect(pan.failOffsetX).not.toHaveBeenCalled();

    pan = createBuilder([...CALLBACKS, ...OFFSETS, "onTouchesDown"]);
    panTransformGesture(vi.fn(), { dimensions: ["y"] });
    expect(pan.activeOffsetY).toHaveBeenCalledWith([-10, 10]);
    expect(pan.failOffsetX).toHaveBeenCalledWith([-10, 10]);
    expect(pan.activeOffsetX).not.toHaveBeenCalled();
    expect(pan.failOffsetY).not.toHaveBeenCalled();
  });

  it("sets no offsets on a pan in both dimensions", () => {
    panTransformGesture(vi.fn());
    panTransformGesture(vi.fn(), { dimensions: ["x", "y"] });
    for (const method of OFFSETS) {
      expect(pan[method], method).not.toHaveBeenCalled();
    }
  });

  it("lets the pan config's own offsets win", () => {
    panTransformGesture(vi.fn(), {
      dimensions: "x",
      activeOffsetX: [-20, 20],
      failOffsetY: [-30, 30],
    });
    expect(pan.activeOffsetX!.mock.calls).toEqual([[[-10, 10]], [[-20, 20]]]);
    expect(pan.failOffsetY!.mock.calls).toEqual([[[-10, 10]], [[-30, 30]]]);
  });

  // The cross-axis fail applies only while one finger is down. A
  // second finger means a pinch, not a scroll, so it activates the pan
  // before a drifting centroid can fail it and hand the touch to the parent.
  it("activates a one-axis pan with a pinch when a second finger lands", () => {
    const oneAxis: ("x" | ["y"])[] = ["x", ["y"]];
    for (const dimensions of oneAxis) {
      pan = createBuilder([...CALLBACKS, ...OFFSETS, "onTouchesDown"]);
      panTransformGesture(vi.fn(), { dimensions }, { withPinch: true });
      const onTouchesDown = callback(pan, "onTouchesDown");
      const manager = { activate: vi.fn() };
      onTouchesDown({ numberOfTouches: 1 }, manager);
      expect(manager.activate, String(dimensions)).not.toHaveBeenCalled();
      onTouchesDown({ numberOfTouches: 2 }, manager);
      expect(manager.activate, String(dimensions)).toHaveBeenCalledTimes(1);
      expect(receivedSource(pan.onTouchesDown)).toMatch(
        /^[^{]*\{\s*"worklet";/,
      );
    }
  });

  it("leaves a pan in both dimensions to activate on its own", () => {
    panTransformGesture(vi.fn(), {}, { withPinch: true });
    expect(pan.onTouchesDown).not.toHaveBeenCalled();
  });

  it("keeps two fingers on a one-axis pan without a pinch for the press", () => {
    // Without a pinch, two fingers held together are a multi-press, which
    // an active pan would cancel in the Race.
    panTransformGesture(vi.fn(), { dimensions: "x" });
    expect(pan.onTouchesDown).not.toHaveBeenCalled();
  });

  it("tells the pan whether a pinch runs alongside", () => {
    pinch = createBuilder(CALLBACKS);
    composeTransformGestures(vi.fn(), { pan: { dimensions: "x" } });
    expect(pan.onTouchesDown).toHaveBeenCalledTimes(1);

    pan = createBuilder([...CALLBACKS, ...OFFSETS, "onTouchesDown"]);
    composeTransformGestures(vi.fn(), {
      pan: { dimensions: "x" },
      pinch: { enabled: false },
    });
    expect(pan.onTouchesDown).not.toHaveBeenCalled();
  });

  it("marks every pan callback as a worklet", () => {
    // The chain does not start at Gesture.Pan(), so the Reanimated Babel
    // plugin cannot workletize the callbacks on its own; without the
    // directive they run on the JS thread.
    panTransformGesture(vi.fn());
    for (const method of CALLBACKS) {
      expect(receivedSource(pan[method]), method).toMatch(
        /^[^{]*\{\s*"worklet";/,
      );
    }
  });

  it("stops a settle when a finger lands", () => {
    const dispatch = vi.fn();
    panTransformGesture(dispatch);
    callback(pan, "onBegin")();
    expect(dispatch).toHaveBeenCalledWith({ type: "INTERRUPT" });
  });
});

describe("pinchTransformGesture", () => {
  beforeEach(() => {
    pinch = createBuilder(CALLBACKS);
  });

  it("stops a settle when a finger lands", () => {
    const dispatch = vi.fn();
    expect(pinchTransformGesture(dispatch)).toBe(pinch);
    callback(pinch, "onBegin")();
    expect(dispatch).toHaveBeenCalledWith({ type: "INTERRUPT" });
  });
});
