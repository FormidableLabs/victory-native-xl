import type { YAxisDomain } from "../../../types";

// A value that is not finite is a gap; only finite values set the extent.
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const getYScaleInputBounds = ({
  data,
  yKeys,
  domain,
  tickDomain,
}: {
  data: readonly Record<string, unknown>[];
  yKeys: readonly string[];
  domain?: YAxisDomain;
  // Either end may be missing; the data decides it.
  tickDomain?: readonly [number | undefined, number | undefined] | YAxisDomain;
}) => {
  const yMin =
    domain?.[0] ??
    tickDomain?.[0] ??
    Math.min(
      ...yKeys.map((key) => {
        return data.reduce((min, curr) => {
          const value = curr[key];
          return isFiniteNumber(value) ? Math.min(min, value) : min;
        }, Infinity);
      }),
    );
  const yMax =
    domain?.[1] ??
    tickDomain?.[1] ??
    Math.max(
      ...yKeys.map((key) => {
        return data.reduce((max, curr) => {
          const value = curr[key];
          return isFiniteNumber(value) ? Math.max(max, value) : max;
        }, -Infinity);
      }),
    );

  return { yMin, yMax };
};
