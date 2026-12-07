import type { PointsArray } from "../../../types";

export type StackedAreaPoint = {
  x: number;
  /** Canvas y of the layer's top edge. */
  y: number;
  /** Canvas y of the layer's bottom edge. */
  y0: number;
};

/**
 * The layer's own canvas y at each index, or undefined where it is missing.
 * With `connectMissingData`, a missing value between two present ones takes
 * the y on the straight line between them in x.
 */
const getLayerY = (
  points: PointsArray,
  connectMissingData: boolean,
): (number | undefined)[] => {
  const layerY = points.map(({ y }) => (typeof y === "number" ? y : undefined));
  if (!connectMissingData) return layerY;

  let previous = -1;
  points.forEach((point, index) => {
    const y = layerY[index];
    if (y === undefined) return;
    const from = points[previous];
    const fromY = layerY[previous];
    if (
      previous >= 0 &&
      index - previous > 1 &&
      from !== undefined &&
      fromY !== undefined
    ) {
      const span = point.x - from.x;
      for (let gap = previous + 1; gap < index; gap++) {
        const gapPoint = points[gap];
        if (gapPoint === undefined) continue;
        const t =
          span === 0
            ? 0
            : Math.min(Math.max((gapPoint.x - from.x) / span, 0), 1);
        layerY[gap] = fromY + (y - fromY) * t;
      }
    }
    previous = index;
  });
  return layerY;
};

/**
 * Stacked area geometry in canvas space. Returns, for each layer, its runs of
 * consecutive points with both edges resolved: each layer sits on the summed
 * heights of the layers below it at the same data index, and a missing value
 * adds no height there. A missing value only breaks its own layer's run.
 *
 * With `connectMissingData`, a missing value between two present values of
 * its layer is bridged (see `getLayerY`) and adds its bridged height to the
 * stack, so the layers above do not dip there. Leading and trailing gaps stay
 * open.
 */
export const getStackedAreaRuns = (
  pointsArray: PointsArray[],
  y0: number,
  connectMissingData = false,
): StackedAreaPoint[][][] => {
  // Summed heights (in canvas px) of the layers below, per data index.
  const stackHeight: number[] = [];

  return pointsArray.map((points) => {
    const runs: StackedAreaPoint[][] = [];
    let run: StackedAreaPoint[] = [];

    getLayerY(points, connectMissingData).forEach((y, index) => {
      const base = stackHeight[index] ?? 0;
      const point = points[index];
      if (y === undefined || point === undefined) {
        if (run.length) runs.push(run);
        run = [];
        return;
      }
      run.push({ x: point.x, y: y - base, y0: y0 - base });
      stackHeight[index] = base + (y0 - y);
    });
    if (run.length) runs.push(run);

    return runs;
  });
};
