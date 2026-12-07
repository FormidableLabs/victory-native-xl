import type { ChartScale, ZoomTransform } from "../../../types";

type RescalableScale = ChartScale;

/**
 * The domain values that end up at both ends of the range of `scale` once
 * the chart is scaled by `k` and translated by `translate` along its axis.
 */
const rescale = <Scale extends RescalableScale>(
  scale: Scale,
  k: number,
  translate: number,
): Scale =>
  scale
    .copy()
    .domain(
      scale.range().map((position) => scale.invert((position - translate) / k)),
    );

const getSafeZoomScale = (scale: number) =>
  scale === 0 || !Number.isFinite(scale) ? 1 : scale;

export const createSafeZoomTransform = (
  scale: number,
  translateX: number,
  translateY: number,
): ZoomTransform => {
  const k = getSafeZoomScale(scale);

  return {
    k,
    x: translateX,
    y: translateY,
    rescaleX: (xScale) => rescale(xScale, k, translateX),
    rescaleY: (yScale) => rescale(yScale, k, translateY),
  };
};
