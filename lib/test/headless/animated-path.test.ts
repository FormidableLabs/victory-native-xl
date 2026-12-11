import * as React from "react";
import { Skia, type SkPath } from "react-native-skia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAnimatedPath } from "../../src/shared/animation/useAnimatedPath";
import { __copyPathsToUI } from "./stubs/react-native-reanimated";
import { mountHeadless } from "./utils/mountHeadless";

// Each read of the derived value is one animation frame, and a timing
// animation stays half way, so a test can count the work done per frame.
const timing = vi.hoisted(() => ({ calls: 0 }));

vi.mock("react-native-reanimated", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const { useState } = await import("react");
  return {
    ...actual,
    useDerivedValue: <T>(fn: () => T) =>
      useState(() => ({
        get value() {
          return fn();
        },
      }))[0],
    withTiming: () => {
      timing.calls++;
      return 0.5;
    },
  };
});

const animated: { current: { value: SkPath } | undefined } = {
  current: undefined,
};

const Probe = ({ path, duration }: { path: SkPath; duration?: number }) => {
  animated.current = useAnimatedPath(
    path,
    duration === undefined ? undefined : { type: "timing", duration },
  );
  return null;
};

const probe = (path: SkPath, duration?: number) =>
  React.createElement(
    React.StrictMode,
    null,
    React.createElement(Probe, { path, duration }),
  );

const linePath = (points: number) => {
  const builder = Skia.PathBuilder.Make().moveTo(0, 0);
  for (let i = 1; i < points; i++) builder.lineTo(i * 10, i * 5);
  return builder.build();
};

const arcPath = (sweep: number, size = 100) =>
  Skia.PathBuilder.Make()
    .moveTo(size, size / 2)
    .arcToOval(Skia.XYWHRect(0, 0, size, size), 0, sweep, false)
    .build();

afterEach(() => {
  timing.calls = 0;
  vi.restoreAllMocks();
});

describe("useAnimatedPath", () => {
  it("does not animate on mount", async () => {
    const mounted = await mountHeadless(probe(linePath(3)));

    expect(timing.calls).toBe(0);
    expect(animated.current!.value.toSVGString()).toBe(
      linePath(3).toSVGString(),
    );
    await mounted.unmount();
  });

  it("animates when the path changes", async () => {
    const mounted = await mountHeadless(probe(linePath(3)));
    await mounted.rerender(probe(linePath(3).copy()));

    expect(timing.calls).toBe(1);
    await mounted.unmount();
  });

  it("starts no animation for a new config with the same path", async () => {
    const path = linePath(3);
    const mounted = await mountHeadless(probe(path, 300));
    await mounted.rerender(probe(path, 500));

    expect(timing.calls).toBe(0);
    await mounted.unmount();
  });

  it("animates back to a path it showed before", async () => {
    const a = linePath(3);
    const b = linePath(4);
    const mounted = await mountHeadless(probe(a));
    await mounted.rerender(probe(b));
    await mounted.rerender(probe(a));

    expect(timing.calls).toBe(2);
    await mounted.unmount();
  });

  it("decides how to animate once per target change, not per frame", async () => {
    const mounted = await mountHeadless(probe(linePath(3)));
    const parse = vi.spyOn(Skia.Path, "MakeFromSVGString");
    await mounted.rerender(probe(linePath(4)));
    const afterChange = parse.mock.calls.length;

    for (let frame = 0; frame < 10; frame++) {
      expect(animated.current!.value.toSVGString()).toBe(
        linePath(3).toSVGString(),
      );
    }
    expect(parse.mock.calls.length).toBe(afterChange);
    await mounted.unmount();
  });

  it("interpolates arcs whose verbs match only after normalisation", async () => {
    // As on a device: the UI thread gets its own copy of each path.
    __copyPathsToUI(true);
    const mounted = await mountHeadless(probe(arcPath(60)));
    await mounted.rerender(probe(arcPath(80)));
    const frame = animated.current!.value.toSVGString();

    expect(frame).not.toBe(arcPath(60).toSVGString());
    expect(frame).not.toBe(arcPath(80).toSVGString());
    await mounted.unmount();
  });

  // Each timing animation here stays half way, so every change interrupts.
  it.each([
    // A tween of quads on screen; the new target has conics.
    ["a quad tween", arcPath(60), arcPath(80), arcPath(80, 120)],
    // A tween of conics on screen; the new target has conics of other weights.
    ["a conic tween", arcPath(80), arcPath(80, 120), arcPath(60, 120)],
  ])(
    "morphs an arc interrupted in %s on to the new arc",
    async (_, first, second, third) => {
      __copyPathsToUI(true);
      const mounted = await mountHeadless(probe(first));
      await mounted.rerender(probe(second));
      const onScreen = animated.current!.value.toSVGString();
      expect(onScreen).not.toBe(first.toSVGString());

      await mounted.rerender(probe(third));
      const frame = animated.current!.value.toSVGString();
      expect(frame).not.toBe(onScreen);
      expect(frame).not.toBe(third.toSVGString());
      await mounted.unmount();
    },
  );
});
