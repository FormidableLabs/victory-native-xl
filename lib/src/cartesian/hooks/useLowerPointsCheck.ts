import * as React from "react";
import type { PointsArray } from "../../types";

/** Warns in development when `lowerPoints` cannot pair with `points`. */
export const useLowerPointsCheck = (
  points: PointsArray,
  lowerPoints: PointsArray | undefined,
) => {
  const pointCount = points.length;
  const lowerCount = lowerPoints?.length;
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (lowerCount === undefined || lowerCount === pointCount) return;
    console.warn(
      `lowerPoints has ${lowerCount} points and points has ${pointCount}: they pair by index, and a datum without a lower point draws no bar.`,
    );
  }, [lowerCount, pointCount]);
};
