import * as React from "react";
import { Skia, type PathProps, type SkiaDefaultProps } from "react-native-skia";
import type { PointsArray } from "../../types";
import type { PathAnimationConfig } from "../../shared/animation/useAnimatedPath";
import { recordFixedShapes } from "../utils/marks/fixedGeometry";
import { addScatterShape } from "../utils/marks/scatterShapes";
import { getScatterHitShapes } from "../utils/press/getMarkHitShapes";
import { useOptionalCartesianChartContext } from "../contexts/CartesianChartContext";
import {
  useCartesianHitShapeRegistryContext,
  useCartesianHitShapes,
} from "../contexts/CartesianHitShapeContext";
import { MarkPath } from "./MarkPath";

export type ScatterShape = "circle" | "square" | "star";
type ScatterProps = {
  points: PointsArray;
  animate?: PathAnimationConfig;
  radius?: number | ((pt: PointsArray[number]) => number);
  shape?: ScatterShape;
} & SkiaDefaultProps<
  Pick<
    PathProps,
    | "style"
    | "color"
    | "blendMode"
    | "opacity"
    | "antiAlias"
    | "start"
    | "end"
    | "strokeWidth"
    | "stroke"
    | "strokeJoin"
    | "strokeCap"
  >,
  "start" | "end"
>;

export function Scatter({
  points,
  animate,
  radius = 10,
  shape = "circle",
  ...rest
}: React.PropsWithChildren<ScatterProps>) {
  const path = React.useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    // The shapes again as numbers, for geometry "fixed".
    const data: number[] = [];

    points.forEach((pt) => {
      const { x, y } = pt;
      if (typeof y !== "number") return;

      const r = typeof radius === "function" ? radius(pt) : radius;

      addScatterShape(builder, shape, x, y, r);
      data.push(x, y, r);
    });

    return recordFixedShapes(builder.build(), { kind: "point", shape, data });
  }, [points, radius, shape]);

  const orientation = useOptionalCartesianChartContext()?.orientation;
  const hitShapeRegistry = useCartesianHitShapeRegistryContext();
  const hitShapes = React.useMemo(
    () =>
      hitShapeRegistry && orientation
        ? getScatterHitShapes({ points, radius, orientation })
        : null,
    [hitShapeRegistry, orientation, points, radius],
  );
  useCartesianHitShapes(hitShapeRegistry, hitShapes);

  return <MarkPath path={path} {...rest} animate={animate} />;
}
