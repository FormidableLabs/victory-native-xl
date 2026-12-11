import * as React from "react";
import { Group, Path, type SkPath } from "react-native-skia";
import {
  isSharedValue,
  type SharedValue,
  useDerivedValue,
} from "react-native-reanimated";
import { useAnimatedPath } from "../../shared/animation/useAnimatedPath";
import { useAnimatedNumbers } from "../../shared/animation/useAnimatedNumbers";
import {
  type CartesianGeometry,
  CartesianGeometryContext,
} from "../contexts/CartesianGeometryContext";
import {
  buildFixedShapes,
  type FixedShapes,
  getFixedShapes,
  mapPathThroughMatrix,
} from "../utils/marks/fixedGeometry";
import {
  AnimatedPath,
  type AnimatedPathProps,
} from "../../shared/animation/AnimatedPath";

type MarkPathProps = AnimatedPathProps;

/**
 * A mark's path. Under `transformConfig.geometry: "fixed"` the path is mapped
 * through the chart's matrix on the UI thread and drawn under the inverse, so
 * its paint (stroke width, dashes, shaders) stays in screen pixels while the
 * shape follows pan and zoom. A path with recorded shapes (bars, points) is
 * rebuilt from its mapped anchors instead, so corner and point radii stay in
 * pixels too. Otherwise the path is drawn as given, under the matrix.
 */
export function MarkPath({ path, animate, ...props }: MarkPathProps) {
  const geometry = React.useContext(CartesianGeometryContext);
  const shapes = geometry ? getFixedShapes(path) : undefined;
  if (geometry && shapes) {
    return animate ? (
      <FixedAnimatedShapes
        geometry={geometry}
        shapes={shapes}
        animate={animate}
        {...props}
      />
    ) : (
      <FixedShapesPath
        geometry={geometry}
        shapes={shapes}
        data={shapes.data}
        {...props}
      />
    );
  }
  if (geometry) {
    return animate ? (
      <FixedAnimatedPath
        geometry={geometry}
        path={path}
        animate={animate}
        {...props}
      />
    ) : (
      <FixedPath geometry={geometry} source={path} {...props} />
    );
  }
  return React.createElement(animate ? AnimatedPath : Path, {
    path,
    ...props,
    ...(Boolean(animate) && { animate }),
  });
}

type FixedPathProps = Omit<MarkPathProps, "animate" | "path"> & {
  geometry: CartesianGeometry;
  source: SkPath | SharedValue<SkPath>;
};

// The mapped path is derived from the matrix: it updates on the UI thread
// with the matrix, with no React render, and does nothing at rest.
function FixedPath({ geometry, source, ...props }: FixedPathProps) {
  const { matrix, inverse } = geometry;
  const animated = isSharedValue<SkPath>(source);
  const path = useDerivedValue(() =>
    mapPathThroughMatrix(animated ? source.value : source, matrix.value),
  );
  return (
    <Group matrix={inverse}>
      <Path {...props} path={path} />
    </Group>
  );
}

function FixedAnimatedPath({
  path,
  animate,
  ...props
}: Omit<MarkPathProps, "animate"> & {
  animate: NonNullable<MarkPathProps["animate"]>;
  geometry: CartesianGeometry;
}) {
  const source = useAnimatedPath(path, animate);
  return <FixedPath source={source} {...props} />;
}

type FixedShapesPathProps = Omit<MarkPathProps, "animate" | "path"> & {
  geometry: CartesianGeometry;
  shapes: FixedShapes;
  data: number[] | SharedValue<number[]>;
};

function FixedShapesPath({
  geometry,
  shapes,
  data,
  ...props
}: FixedShapesPathProps) {
  const { matrix, inverse } = geometry;
  const animated = isSharedValue<number[]>(data);
  const path = useDerivedValue(() =>
    buildFixedShapes(shapes, animated ? data.value : data, matrix.value),
  );
  return (
    <Group matrix={inverse}>
      <Path {...props} path={path} />
    </Group>
  );
}

// Animates the shapes' numbers, not the path, so radii stay in pixels while
// the bars or points move.
function FixedAnimatedShapes({
  shapes,
  animate,
  ...props
}: Omit<FixedShapesPathProps, "data"> & {
  animate: NonNullable<MarkPathProps["animate"]>;
}) {
  const data = useAnimatedNumbers(shapes.data, animate);
  return <FixedShapesPath shapes={shapes} data={data} {...props} />;
}
