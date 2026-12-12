import { scaleLinear, scaleLog, scaleRadial } from "d3-scale";
import { describe, expect, it } from "vitest";
import { createSafeZoomTransform } from "./createSafeZoomTransform";

describe("createSafeZoomTransform", () => {
  it("keeps zero scales from producing invalid rescaled domains", () => {
    const scale = scaleLinear([0, 10], [0, 100]);
    const transform = createSafeZoomTransform(0, 0, 0);
    const domain = transform.rescaleX(scale).domain();

    expect(domain).toEqual([0, 10]);
    expect(domain.every(Number.isFinite)).toBe(true);
  });

  it("preserves non-zero scales for zoom rescaling", () => {
    const scale = scaleLinear([0, 10], [0, 100]);
    const transform = createSafeZoomTransform(2, 0, 0);

    expect(transform.rescaleX(scale).domain()).toEqual([0, 5]);
  });

  it("exposes the scale and the translation", () => {
    const transform = createSafeZoomTransform(2.5, -40, 12);

    expect(transform.k).toBe(2.5);
    expect(transform.x).toBe(-40);
    expect(transform.y).toBe(12);
    expect(createSafeZoomTransform(Infinity, 0, 0).k).toBe(1);
    expect(createSafeZoomTransform(NaN, 0, 0).k).toBe(1);
  });

  // The expected domains are those `ZoomTransform` from d3-zoom, which this
  // replaces, returns for the same scales and the same transform.
  it("rescales a linear scale like d3-zoom", () => {
    const scale = scaleLinear().domain([0, 100]).range([20, 380]);
    const transform = createSafeZoomTransform(2.5, -40, 12);

    expect(transform.rescaleX(scale).domain()).toEqual([
      1.1111111111111112, 41.11111111111111,
    ]);
    expect(transform.rescaleY(scale).domain()).toEqual([
      -4.666666666666667, 35.33333333333333,
    ]);
  });

  it("rescales a logarithmic scale like d3-zoom", () => {
    const scale = scaleLog().domain([1, 1000]).range([300, 0]);
    const transform = createSafeZoomTransform(2.5, -40, 12);

    expect(transform.rescaleX(scale).domain()).toEqual([
      43.651583224016576, 691.8309709189361,
    ]);
    expect(transform.rescaleY(scale).domain()).toEqual([
      70.46930689671466, 1116.8632477805606,
    ]);
  });

  it("returns a copy and leaves the scale untouched", () => {
    const scale = scaleLinear().domain([0, 100]).range([20, 380]);
    const identity = createSafeZoomTransform(1, 0, 0);
    const rescaled = identity.rescaleX(scale);

    expect(rescaled).not.toBe(scale);
    expect(rescaled.domain()).toEqual([0, 100]);
    expect(rescaled.range()).toEqual([20, 380]);

    createSafeZoomTransform(4, 30, 0).rescaleX(scale);
    expect(scale.domain()).toEqual([0, 100]);
  });

  // The marks draw through the scale and then move by the chart's matrix;
  // the axis draws its ticks through the rescaled scale. A radial scale maps
  // linearly onto the square of its range, so once the view is translated a
  // scale rebuilt from the two inverted ends draws its middle elsewhere. Both
  // ends agree, so only a value between them shows it.
  it.fails("puts a tick of a radial scale where its mark is drawn", () => {
    const k = 1.5;
    const translate = -50;
    const scale = scaleRadial().domain([1, 100]).range([0, 300]);
    const tick = createSafeZoomTransform(k, translate, 0).rescaleX(scale)(50);
    expect(tick).toBeCloseTo(k * scale(50) + translate, 6);
  });
});
