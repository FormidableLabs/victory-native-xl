/**
 * The index in `data` of each point the chart builds for its render arg, so
 * a mark reports the caller's index and a registered shape maps to the datum
 * it was drawn from even where category positions repeat. Keyed by the point
 * object: a sliced array keeps it; a point the user rebuilds has none.
 */
const datumByPoint = new WeakMap<object, number>();

export const tagPointDatum = <P extends object>(point: P, datum: number) => {
  datumByPoint.set(point, datum);
  return point;
};

export const getPointDatum = (point: object | undefined) =>
  point === undefined ? undefined : datumByPoint.get(point);

/**
 * The index a mark reports for the point at `position` in its `points`: its
 * index in `data`, or `position` for a point the chart did not build.
 */
export const getPointDataIndex = (
  point: object | undefined,
  position: number,
) => getPointDatum(point) ?? position;

/** Whether the chart built every point of every layer. */
export const isEveryPointFromChart = (layers: readonly (readonly object[])[]) =>
  layers.every((layer) =>
    layer.every((point) => datumByPoint.get(point) !== undefined),
  );
