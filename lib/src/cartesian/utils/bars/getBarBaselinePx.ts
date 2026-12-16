type ValueScale = {
  (value: number): number;
  domain: () => unknown[];
};

/**
 * Where a bar's baseline sits along the value axis, in pixels: at
 * `scale(baseline)` (data units, default 0). When the scale cannot place
 * it (0 on a log axis, or a factory that returns a non-finite pixel), at
 * the plot edge on the side of the value-axis domain minimum, so the bar
 * draws from that edge instead of not at all. `plot` is the value axis's
 * plot extent (top and bottom, or left and right); `edge` is the end used
 * when the scale cannot tell the side either.
 */
export const getBarBaselinePx = (
  scale: ValueScale,
  plot: readonly [number, number],
  edge: "start" | "end",
  baseline = 0,
): number => {
  const px = scale(baseline);
  if (Number.isFinite(px)) return px;

  const domain = scale.domain().map(Number).filter(Number.isFinite);
  const start = Math.min(plot[0], plot[1]);
  const end = Math.max(plot[0], plot[1]);
  if (domain.length > 0) {
    const minPx = scale(Math.min(...domain));
    const maxPx = scale(Math.max(...domain));
    if (Number.isFinite(minPx) && Number.isFinite(maxPx) && minPx !== maxPx) {
      return minPx < maxPx ? start : end;
    }
  }
  return edge === "start" ? start : end;
};
