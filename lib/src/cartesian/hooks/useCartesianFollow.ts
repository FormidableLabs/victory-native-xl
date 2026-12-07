import * as React from "react";
import type { ViewportInput } from "../../types";
import {
  type ChartFollow,
  isChartFollowInternal,
} from "../../shared/viewport/useChartFollowState";

/** The newest x: the largest finite x in the data, or undefined for none. */
const newestX = <RawData extends Record<string, unknown>>(
  data: readonly RawData[],
  xKey: keyof RawData,
) => {
  let newest = -Infinity;
  for (const row of data) {
    const x = Number(row[xKey]);
    if (Number.isFinite(x) && x > newest) newest = x;
  }
  return newest === -Infinity ? undefined : newest;
};

/** What the chart's viewport needs to move a follow by. */
export type CartesianFollow = {
  newest: number;
  target: number;
  anchor: number;
  span: number;
};

/**
 * Follow mode on a Cartesian chart: while a transformState from
 * useChartFollowState is on it, the chart's x base is
 * `[anchor - span, anchor]` in place of `viewport.x`. The anchor is the
 * first newest x minus the delay, the same for every chart on the state, and
 * it never changes after that, so new data never rescales x: only the window
 * moves. Numeric and time x on a linear, time or utc x scale of a vertical
 * chart; elsewhere, and on a `follow` built by hand, follow mode does
 * nothing.
 */
export const useCartesianFollow = <RawData extends Record<string, unknown>>({
  follow,
  data,
  xKey,
  viewport,
  orientation,
  xScale,
}: {
  follow: ChartFollow | undefined;
  data: readonly RawData[];
  xKey: keyof RawData;
  viewport: ViewportInput | undefined;
  orientation: "vertical" | "horizontal";
  /** The `xAxis.scale` prop: the window maps x linearly. */
  xScale: unknown;
}): {
  viewport: ViewportInput | undefined;
  follow: CartesianFollow | null;
  /** Whether the chart can follow (whether or not it has data yet). */
  canFollow: boolean;
} => {
  const internal =
    follow !== undefined && isChartFollowInternal(follow) ? follow : null;
  const span = internal?.span;
  const valid =
    internal !== null &&
    orientation === "vertical" &&
    (xScale === undefined ||
      xScale === "linear" ||
      xScale === "time" ||
      xScale === "utc") &&
    span !== undefined &&
    span > 0 &&
    Number.isFinite(span);
  const newest = React.useMemo(
    () => (valid ? newestX(data, xKey) : undefined),
    [valid, data, xKey],
  );
  const claimed = internal?.anchor ?? null;
  const delay = internal?.delay ?? 0;
  const anchor = !valid
    ? null
    : claimed ?? (newest === undefined ? null : newest - delay);
  const claimAnchor = internal?.claimAnchor;
  React.useEffect(() => {
    if (claimed === null && anchor !== null) claimAnchor?.(anchor);
  }, [claimed, anchor, claimAnchor]);

  // Primitives in, so a render without new data sends nothing new.
  const target = newest === undefined ? undefined : newest - delay;
  const cartesianFollow = React.useMemo(
    () =>
      anchor === null ||
      span === undefined ||
      newest === undefined ||
      target === undefined
        ? null
        : { newest, target, anchor, span },
    [anchor, span, newest, target],
  );
  const viewportX0 =
    anchor === null || span === undefined ? null : anchor - span;
  if (viewportX0 === null || anchor === null) {
    return { viewport, follow: null, canFollow: valid };
  }
  return {
    canFollow: valid,
    viewport: { ...viewport, x: [viewportX0, anchor] },
    follow: cartesianFollow,
  };
};
