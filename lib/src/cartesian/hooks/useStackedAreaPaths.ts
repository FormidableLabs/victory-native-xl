import * as React from "react";
import { Skia, type Color, type SkPath } from "react-native-skia";
import type { CustomizablePathProps, PointsArray } from "../../types";
import { type CurveType } from "../utils/marks/curves";
import { addAreaToPathBuilder } from "../utils/marks/chartPaths";
import { useStableValue } from "../../hooks/useStableValue";
import {
  useOptionalCartesianChartContext,
  useOptionalCartesianYScales,
} from "../contexts/CartesianChartContext";
import { getYScaleOfLayers } from "../utils/data/pointYAxis";
import {
  getStackedAreaRuns,
  type StackedAreaPoint,
} from "../utils/marks/getStackedAreaRuns";

export type UseStackedAreaPathsArgs = {
  pointsArray: PointsArray[];
  colors: Color[];
  y0: number;
  curveType?: CurveType;
  /**
   * Bridge a missing value between two present values of its layer, on the
   * straight line between them. The layers above sit on the bridged height.
   * Leading and trailing gaps stay open. Defaults to `false`.
   */
  connectMissingData?: boolean;
  areaOptions?: ({
    rowIndex,
    lowestY,
    highestY,
  }: {
    rowIndex: number;
    lowestY: number;
    highestY: number;
  }) => CustomizablePathProps & {
    children?: React.ReactNode;
  };
};

export type StackedAreaPath = {
  path: SkPath;
  key: string;
  color?: Color;
} & CustomizablePathProps & {
    children?: React.ReactNode;
  };

// A stable default, so that omitting `areaOptions` does not rebuild the paths
// on every render.
const defaultAreaOptions: NonNullable<
  UseStackedAreaPathsArgs["areaOptions"]
> = () => ({});

/**
 * `Math.max` over every point of a layer, NaN included, without spreading the
 * points as arguments: a long layer exceeds the engine's argument limit.
 */
const maxOf = (
  runs: StackedAreaPoint[][],
  value: (point: StackedAreaPoint) => number,
) => {
  let max = -Infinity;
  for (const run of runs) {
    for (const point of run) {
      max = Math.max(max, value(point));
      if (Number.isNaN(max)) return max;
    }
  }
  return max;
};

// Main hook to generate the stacked area paths for an inverted coordinate system
export const useStackedAreaPaths = ({
  pointsArray,
  colors: colorsProp,
  y0,
  curveType = "linear",
  connectMissingData = false,
  areaOptions = defaultAreaOptions,
}: UseStackedAreaPathsArgs): StackedAreaPath[] => {
  // `pointsArray` is used as given: a caller that slices its layers while
  // rendering passes new ones on every render, React's retry included, so
  // no state can hold them. `StackedArea` keeps its layers' identity. The
  // colors, usually an inline literal, are compared by value.
  const colors = useStableValue(colorsProp);
  // Chart points stack by value on the scale of the axis that placed them.
  const orientation = useOptionalCartesianChartContext()?.orientation;
  const yScales = useOptionalCartesianYScales();
  const yScale =
    orientation === "vertical" && yScales
      ? getYScaleOfLayers(pointsArray, yScales)
      : undefined;
  const layers = React.useMemo(
    () =>
      getStackedAreaRuns(pointsArray, y0, connectMissingData, yScale).map(
        (runs) => {
          const hasPoints = runs.some((run) => run.length > 0);
          const builder = Skia.PathBuilder.Make();
          for (const run of runs) {
            // The bottom of each run is the top of the layers below it.
            addAreaToPathBuilder(
              builder,
              run,
              run.map((point) => point.y0),
              curveType,
            );
          }
          return {
            path: builder.detach(),
            lowestY: hasPoints ? maxOf(runs, (point) => point.y0) : y0,
            highestY: hasPoints ? maxOf(runs, (point) => point.y) : 0,
          };
        },
      ),
    [pointsArray, y0, curveType, connectMissingData, yScale],
  );

  // An inline `areaOptions` is a new function on every render. Calling it
  // is cheap, so only this step runs again and the paths keep their
  // identity (a new path would restart the area's animation).
  const paths = React.useMemo(
    () =>
      layers.map(({ path, lowestY, highestY }, layerIndex) => ({
        path,
        key: `area-${layerIndex}`,
        color: colors[layerIndex],
        ...areaOptions({ rowIndex: layerIndex, lowestY, highestY }),
      })),
    [layers, colors, areaOptions],
  );

  return paths;
};
