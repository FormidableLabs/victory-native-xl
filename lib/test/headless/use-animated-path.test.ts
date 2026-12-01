import { createElement } from "react";
import * as Reanimated from "react-native-reanimated";
import { Skia, type SkPath } from "react-native-skia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnimatedPathProbe } from "./fixtures/animatedPathProbe";
import { SkiaSGRoot } from "./utils/skiaRoot";

vi.mock("react-native-reanimated", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("react-native-reanimated")>();
  return {
    ...original,
    useDerivedValue: vi.fn(original.useDerivedValue),
    withTiming: vi.fn(original.withTiming),
  };
});

const useDerivedValue = vi.mocked(Reanimated.useDerivedValue);
const withTiming = vi.mocked(Reanimated.withTiming);

const makeLine = (y: number) =>
  Skia.PathBuilder.Make().moveTo(0, y).lineTo(10, y).detach();

// Effects run in a task that follows the commit.
const flushEffects = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  useDerivedValue.mockClear();
  withTiming.mockClear();
});

describe("useAnimatedPath", () => {
  it("only starts an animation when the path changes", async () => {
    const first = makeLine(0);
    const second = makeLine(50);
    const onPath = vi.fn();
    // Rendered the way the content of a chart is: by Skia's own renderer.
    const root = new SkiaSGRoot(Skia);
    const render = async (path: SkPath, tick: number) => {
      await root.render(
        createElement(AnimatedPathProbe, { path, onPath, tick }),
      );
      await flushEffects();
    };

    // Mounting shows the path: there is nothing to animate from.
    await render(first, 0);
    expect(withTiming).not.toHaveBeenCalled();
    expect(onPath).toHaveBeenLastCalledWith(first);

    // Rendering again with the same path leaves a running animation alone,
    // even though the animation config is a new object.
    await render(first, 1);
    expect(withTiming).not.toHaveBeenCalled();

    await render(second, 2);
    expect(withTiming).toHaveBeenCalledTimes(1);

    await render(second, 3);
    expect(withTiming).toHaveBeenCalledTimes(1);

    await root.unmount();
  });

  it("does not pass a dependency array to useDerivedValue", async () => {
    const path = makeLine(0);
    const root = new SkiaSGRoot(Skia);

    await root.render(
      createElement(AnimatedPathProbe, { path, onPath: vi.fn(), tick: 0 }),
    );
    await flushEffects();

    expect(useDerivedValue).toHaveBeenCalled();
    for (const call of useDerivedValue.mock.calls) {
      expect(call).toHaveLength(1);
    }

    await root.unmount();
  });
});
