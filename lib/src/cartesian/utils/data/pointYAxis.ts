import type { ChartScale } from "../../../types";

/**
 * The y axis that placed each point the chart builds, when it is not the
 * first: bars take their value scale from it. Keyed by the point object, as
 * `pointDatum`: a sliced array keeps it; a point the user rebuilds has none
 * and uses the first axis.
 */
const yAxisByPoint = new WeakMap<object, number>();

export const tagPointYAxis = <P extends object>(point: P, axis: number) => {
  if (axis > 0) yAxisByPoint.set(point, axis);
  return point;
};

/**
 * The y axis that places `key`: the last one whose data has it, as the
 * chart's transform writes each key's pixels axis by axis. 0 when none.
 */
export const getKeyYAxis = (
  yAxes: readonly ({ yData: Record<string, unknown> } | object)[],
  key: string,
) => {
  for (let axis = yAxes.length - 1; axis > 0; axis--) {
    const yAxis = yAxes[axis];
    if (
      yAxis !== undefined &&
      "yData" in yAxis &&
      Object.prototype.hasOwnProperty.call(yAxis.yData, key)
    ) {
      return axis;
    }
  }
  return 0;
};

/**
 * The y scale of the axis that placed `points` (read from the first point),
 * or `yScales[0]` for points the chart did not build.
 */
export const getYScaleOfPoints = (
  points: readonly object[] | undefined,
  yScales: readonly [ChartScale, ...ChartScale[]],
): ChartScale => {
  const first = points?.[0];
  const axis = first === undefined ? undefined : yAxisByPoint.get(first);
  return (axis !== undefined && yScales[axis]) || yScales[0];
};

/**
 * The y scale of the axis that placed the first layer that has points, as
 * `getYScaleOfPoints`: an empty layer has no axis.
 */
export const getYScaleOfLayers = (
  layers: readonly (readonly object[])[],
  yScales: readonly [ChartScale, ...ChartScale[]],
): ChartScale =>
  getYScaleOfPoints(
    layers.find((layer) => layer.length > 0),
    yScales,
  );
