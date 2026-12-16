import React from "react";
import { describe, expect, it, vi } from "vitest";
import { Gesture } from "react-native-gesture-handler";
import {
  __deferUI,
  __enableReactions,
  __flushReactions,
  __markSharedValues,
  makeMutable,
  runOnUI,
  useAnimatedReaction,
} from "./stubs/react-native-reanimated";
import {
  __lastPanGesture,
  __recordPanGestures,
} from "./stubs/react-native-gesture-handler";
import { mountHeadless } from "./utils/mountHeadless";

// A test that turns a stub switch on and does not turn it off must not
// change the next test.
describe("stub switches", () => {
  it("can be left on by a test", () => {
    __markSharedValues(true);
    __enableReactions(true);
    __deferUI(true);
    __recordPanGestures(true);
  });

  it("are off when the next test starts", async () => {
    expect("_isReanimatedSharedValue" in makeMutable(0)).toBe(false);

    const onUI = vi.fn();
    runOnUI(onUI)();
    expect(onUI).toHaveBeenCalled();

    Gesture.Pan().onStart(() => {});
    expect(__lastPanGesture()).toBeUndefined();

    const react = vi.fn();
    const source = makeMutable(0);
    const Reacting = () => {
      useAnimatedReaction(() => source.value, react);
      return null;
    };
    const scene = await mountHeadless(React.createElement(Reacting));
    __flushReactions();
    expect(react).not.toHaveBeenCalled();
    await scene.unmount();
  });
});
