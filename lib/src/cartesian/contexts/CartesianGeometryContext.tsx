import { createContext } from "react";
import type { SharedValue } from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";

/**
 * Set under `transformConfig.geometry: "fixed"` for the marks drawn under the
 * chart's matrix: the matrix, and its inverse to draw under. `null`
 * otherwise, so marks draw as given. Internal.
 */
export type CartesianGeometry = {
  matrix: SharedValue<Matrix4>;
  inverse: SharedValue<Matrix4>;
};

export const CartesianGeometryContext = createContext<CartesianGeometry | null>(
  null,
);
