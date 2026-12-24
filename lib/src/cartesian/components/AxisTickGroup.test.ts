import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import { describe, expect, it, vi } from "vitest";
import type { SkiaTransforms } from "../../utils/skiaTypes";
import { fakeSharedValue } from "../../../test/utils/fakeSharedValue";
import {
  CartesianAxisTransformContext,
  type LiveAxisTransforms,
} from "../contexts/CartesianAxisTransformContext";
import { AxisTickGroup } from "./AxisTickGroup";

const derived = vi.fn((compute: () => unknown) => ({ value: compute() }));

vi.mock("react-native-reanimated", () => ({
  useDerivedValue: (compute: () => unknown) => derived(compute),
}));
vi.mock("react-native-skia", () => ({
  Group: ({ children }: { children?: unknown }) => children,
}));

const live: LiveAxisTransforms = {
  move: fakeSharedValue<SkiaTransforms>([]),
  unscale: fakeSharedValue<SkiaTransforms>([]),
};

const render = (matrix?: SharedValue<Matrix4>) => {
  derived.mockClear();
  const tick = createElement(
    AxisTickGroup,
    { axis: "x", position: 10, visible: { min: 0, max: 100, inclusive: true } },
    "label",
  );
  renderToStaticMarkup(
    matrix
      ? createElement(
          CartesianAxisTransformContext.Provider,
          {
            value: {
              matrix,
              generated: { kx: 1, ky: 1, tx: 0, ty: 0 },
              axes: { x: live, y: live },
            },
          },
          tick,
        )
      : tick,
  );
  return derived.mock.calls.length;
};

describe("AxisTickGroup", () => {
  it("creates no mappers on a chart without a transform", () => {
    expect(render()).toBe(0);
  });

  it("creates only its opacity mapper on a chart with a transform", () => {
    // The position follows the chart's live axis transforms.
    expect(
      render(
        fakeSharedValue<Matrix4>([
          1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
        ]),
      ),
    ).toBe(1);
  });
});
