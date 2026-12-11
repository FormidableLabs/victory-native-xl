import { useMemo } from "react";
import { type SharedValue, useDerivedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import type { CartesianAxisTransform } from "../contexts/CartesianAxisTransformContext";
import {
  type AxisTransformSnapshot,
  axisMoveTransform,
  axisUnscaleTransform,
} from "../utils/axis/axisTransform";

const IDENTITY_MATRIX: Matrix4 = [
  1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
];

/**
 * The context value for a chart's axes: the live matrix (undefined without a
 * transformState), the transform the axes were rendered with, and the live
 * matrix along each axis as group transforms. Those are one set per chart,
 * whose mappers run from the chart's mount, so a tick that mounts while the
 * matrix moves is drawn where the matrix puts it from its first frame:
 * Reanimated starts a new tick's own mappers only in a passive effect.
 */
export const useCartesianAxisTransformValue = (
  matrix: SharedValue<Matrix4> | undefined,
  { kx, ky, tx, ty }: AxisTransformSnapshot,
): CartesianAxisTransform => {
  const xMove = useDerivedValue(() =>
    axisMoveTransform("x", matrix?.value ?? IDENTITY_MATRIX),
  );
  const xUnscale = useDerivedValue(() =>
    axisUnscaleTransform("x", matrix?.value ?? IDENTITY_MATRIX),
  );
  const yMove = useDerivedValue(() =>
    axisMoveTransform("y", matrix?.value ?? IDENTITY_MATRIX),
  );
  const yUnscale = useDerivedValue(() =>
    axisUnscaleTransform("y", matrix?.value ?? IDENTITY_MATRIX),
  );
  return useMemo(
    () => ({
      matrix,
      generated: { kx, ky, tx, ty },
      axes: {
        x: { move: xMove, unscale: xUnscale },
        y: { move: yMove, unscale: yUnscale },
      },
    }),
    [matrix, kx, ky, tx, ty, xMove, xUnscale, yMove, yUnscale],
  );
};
