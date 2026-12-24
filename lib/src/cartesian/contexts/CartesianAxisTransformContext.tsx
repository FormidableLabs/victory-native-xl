import { createContext, useContext } from "react";
import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import type { SkiaTransforms } from "../../utils/skiaTypes";
import type { AxisTransformSnapshot } from "../utils/axis/axisTransform";

/**
 * What the axes need to follow pan and zoom on the UI thread: the live
 * transform matrix and the transform they were rendered with. Internal; the
 * chart provides it around its axes.
 */
export type CartesianAxisTransform = {
  matrix: SharedValue<Matrix4> | undefined;
  generated: AxisTransformSnapshot;
  /** The live matrix along each axis as group transforms (see axisMoveTransform). */
  axes?: Record<"x" | "y", LiveAxisTransforms>;
};

export type LiveAxisTransforms = {
  move: SharedValue<SkiaTransforms>;
  unscale: SharedValue<SkiaTransforms>;
};

const NO_TRANSFORM: CartesianAxisTransform = {
  matrix: undefined,
  generated: { kx: 1, ky: 1, tx: 0, ty: 0 },
};

export const CartesianAxisTransformContext =
  createContext<CartesianAxisTransform>(NO_TRANSFORM);

export const useCartesianAxisTransform = () =>
  useContext(CartesianAxisTransformContext);
