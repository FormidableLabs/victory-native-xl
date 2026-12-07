import type { YAxisDomain } from "../../../types";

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
          return typeof value === "number" ? Math.min(min, value) : min;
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
          return typeof value === "number" ? Math.max(max, value) : max;
        }, -Infinity);
      }),
    );

  return { yMin, yMax };
};
