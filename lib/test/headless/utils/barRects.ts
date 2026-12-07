/** One drawn bar: the bounds of one subpath of a bar path. */
export type BarRect = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Every point of the subpath, for corner checks. */
  points: [number, number][];
};

/**
 * Splits the SVG of a bar path (one `M … Z` subpath per bar, rects or
 * rounded rects) into one rect per bar, in draw order.
 */
export const getBarRects = (svg: string): BarRect[] =>
  svg
    .split("M")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const numbers = [...part.matchAll(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)].map(
        ([value]) => Number(value),
      );
      const points: [number, number][] = [];
      for (let i = 0; i + 1 < numbers.length; i += 2) {
        points.push([numbers[i]!, numbers[i + 1]!]);
      }
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      return {
        x0: Math.min(...xs),
        x1: Math.max(...xs),
        y0: Math.min(...ys),
        y1: Math.max(...ys),
        points,
      };
    });

/**
 * The corner radius at one end of a rounded bar along the value axis: how
 * far in from the side the subpath's straight edge at that end starts.
 * `end` is the value-axis coordinate of that end.
 */
export const getEndRadius = (
  rect: BarRect,
  axis: "x" | "y",
  end: number,
  tolerance = 1e-3,
) => {
  const along = axis === "y" ? 1 : 0;
  const across = axis === "y" ? 0 : 1;
  const sideStart = axis === "y" ? rect.x0 : rect.y0;
  const onEnd = rect.points.filter(
    (point) => Math.abs(point[along] - end) < tolerance,
  );
  if (onEnd.length === 0) return Number.NaN;
  return Math.min(...onEnd.map((point) => point[across])) - sideStart;
};
