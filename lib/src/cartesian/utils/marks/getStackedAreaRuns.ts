import type { PointsArray } from "../../../types";
import { isPlaceablePoint } from "../../../utils/cleanPointsArray";
import { getPointDatum } from "../data/pointDatum";

export type StackedAreaPoint = {
  x: number;
  /** Canvas y of the layer's top edge. */
  y: number;
  /** Canvas y of the layer's bottom edge. */
  y0: number;
};

/**
 * `values`, with each missing value between two present ones set to the
 * value on the straight line between them in x when `connectMissingData`
 * is set. A point without a finite x stays missing.
 */
const bridgeGaps = (
  points: PointsArray,
  values: (number | undefined)[],
  connectMissingData: boolean,
): (number | undefined)[] => {
  if (!connectMissingData) return values;

  let previous = -1;
  points.forEach((point, index) => {
    const value = values[index];
    if (value === undefined) return;
    const from = points[previous];
    const fromValue = values[previous];
    if (
      previous >= 0 &&
      index - previous > 1 &&
      from !== undefined &&
      fromValue !== undefined
    ) {
      const span = point.x - from.x;
      for (let gap = previous + 1; gap < index; gap++) {
        const gapPoint = points[gap];
        if (gapPoint === undefined || !Number.isFinite(gapPoint.x)) continue;
        const t =
          span === 0
            ? 0
            : Math.min(Math.max((gapPoint.x - from.x) / span, 0), 1);
        values[gap] = fromValue + (value - fromValue) * t;
      }
    }
    previous = index;
  });
  return values;
};

/**
 * Each layer's own value at each index, or undefined where it is missing:
 * its data value when `inDataUnits`, its canvas y otherwise.
 */
const getLayerValues = (
  points: PointsArray,
  inDataUnits: boolean,
  connectMissingData: boolean,
) =>
  bridgeGaps(
    points,
    points.map((point) => {
      if (!isPlaceablePoint(point)) return undefined;
      if (!inDataUnits) return point.y;
      return typeof point.yValue === "number" ? point.yValue : undefined;
    }),
    connectMissingData,
  );

/**
 * Stacked area geometry in canvas space. Returns, for each layer, its runs of
 * consecutive points with both edges resolved: each layer sits on the layers
 * below it at the same data index, and a missing value adds nothing there. A
 * missing value only breaks its own layer's run.
 *
 * With `yScale`, and every layer made of points the chart builds, the stack
 * adds data values: a layer's top is `yScale` at the sum of the values up to
 * it, so the stack is right on any y scale. Otherwise it adds canvas heights
 * measured from `y0`, which is right on a linear scale.
 *
 * With `connectMissingData`, a missing value between two present values of
 * its layer is bridged on the straight line between them in x and adds to
 * the stack, so the layers above do not dip there. Leading and trailing gaps
 * stay open.
 */
export const getStackedAreaRuns = (
  pointsArray: PointsArray[],
  y0: number,
  connectMissingData = false,
  yScale?: (value: number) => number,
): StackedAreaPoint[][][] => {
  const inDataUnits =
    yScale !== undefined &&
    pointsArray.every(
      (points) => points.length === 0 || getPointDatum(points[0]) !== undefined,
    );
  // What the layers below add up to at each index: data values or canvas
  // heights. Undefined where nothing is stacked yet.
  const stacked: (number | undefined)[] = [];

  return pointsArray.map((points) => {
    const runs: StackedAreaPoint[][] = [];
    let run: StackedAreaPoint[] = [];
    const endRun = () => {
      if (run.length) runs.push(run);
      run = [];
    };

    getLayerValues(points, inDataUnits, connectMissingData).forEach(
      (value, index) => {
        const point = points[index];
        if (value === undefined || point === undefined) {
          endRun();
          return;
        }
        const below = stacked[index];
        if (inDataUnits && yScale) {
          const total = (below ?? 0) + value;
          const top = yScale(total);
          const bottom = below === undefined ? y0 : yScale(below);
          if (!Number.isFinite(top) || !Number.isFinite(bottom)) {
            endRun();
            return;
          }
          run.push({ x: point.x, y: top, y0: bottom });
          stacked[index] = total;
        } else {
          const base = below ?? 0;
          run.push({ x: point.x, y: value - base, y0: y0 - base });
          stacked[index] = base + (y0 - value);
        }
      },
    );
    endRun();

    return runs;
  });
};
