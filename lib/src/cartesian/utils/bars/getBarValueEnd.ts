type ValueScale = {
  (value: number): number;
  domain: () => unknown[];
};

/**
 * The data value a bar's base stands for: `baseline`, or, when the scale
 * cannot place it and the base falls back to the plot edge
 * (`getBarBaselinePx`), the value-axis domain minimum.
 */
export const getBarBaseValue = (scale: ValueScale, baseline: number) => {
  if (Number.isFinite(scale(baseline))) return baseline;
  const domain = scale.domain().map(Number).filter(Number.isFinite);
  return domain.length > 0 ? Math.min(...domain) : baseline;
};

/**
 * Which way a bar's value end lies from its base, as the sign argument of
 * `createRoundedRectPath`: positive when it is up (vertical) or right
 * (horizontal), from the pixels, so an inverted value axis rounds the
 * value end too. Equal pixels fall back to the data sign.
 */
export const getBarValueEndSign = ({
  value,
  valuePx,
  base,
  basePx,
  valueAxis,
}: {
  value: number;
  valuePx: number;
  base: number;
  basePx: number;
  valueAxis: "x" | "y";
}) => {
  if (
    valuePx === basePx ||
    !Number.isFinite(valuePx) ||
    !Number.isFinite(basePx)
  ) {
    return value - base;
  }
  return valueAxis === "y" ? basePx - valuePx : valuePx - basePx;
};
