import type { TransformProps } from "react-native-skia";

/**
 * The steps of a group's `transform`. Skia 2 exports this type as
 * `Transforms3d` and Skia 3 as `Transforms3D`, so it is read from a prop type
 * that both have.
 */
export type SkiaTransforms = NonNullable<TransformProps["transform"]>;
