import type { PointsArray } from "../../../types";
import { getPointDatum, tagPointDatum } from "../data/pointDatum";

/**
 * A group child's points with the category coordinate moved to the centre
 * of its own bar, so `BarGraphLabels` places each label as on a single
 * bar. `offset` is the bar's centre relative to the group centre; the
 * category coordinate is `x` on vertical charts and `y` on horizontal
 * ones. A moved point keeps its index in `data`.
 */
export const getBarGroupLabelPoints = (
  points: PointsArray,
  categoryAxis: "x" | "y",
  offset: number,
): PointsArray =>
  points.map((point) => {
    const moved =
      categoryAxis === "x"
        ? { ...point, x: point.x + offset }
        : { ...point, y: Number(point.y) + offset };
    const datum = getPointDatum(point);
    return datum === undefined ? moved : tagPointDatum(moved, datum);
  });
