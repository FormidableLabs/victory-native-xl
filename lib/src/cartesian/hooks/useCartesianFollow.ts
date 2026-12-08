import * as React from "react";
import type {
  AxisScaleType,
  ChartScaleFactory,
  ViewportInput,
  XAxisScaleType,
} from "../../types";
import { useWarnOnce } from "../../shared/press/usePressMachine";
import {
  type ChartFollow,
  isChartFollowInternal,
} from "../../shared/viewport/useChartFollowState";
import { isTemporalValue } from "../utils/scales/timeScale";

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

/**
 * Whether the x axis places every x by its number: numbers on a linear
 * axis, or dates and numbers on a time or utc axis. `xAxis.scale` wins over
 * the deprecated `axisScales.xAxisScale`, as it does for the chart's scale.
 */
const placesXByNumber = <RawData extends Record<string, unknown>>(
  data: readonly RawData[],
  xKey: keyof RawData,
  scale: XAxisScaleType | ChartScaleFactory | undefined,
  legacyScale: AxisScaleType | undefined,
) => {
  if (typeof scale === "function") return false;
  const kind = scale ?? legacyScale ?? "linear";
  if (kind === "linear") {
    return data.every((row) => typeof row[xKey] === "number");
  }
  if (kind === "time" || kind === "utc") {
    return data.every((row) => isTemporalValue(row[xKey]));
  }
  return false;
};

const IGNORED_FOLLOW_WARNING =
  'CartesianChart: follow mode needs a vertical chart whose x axis places values by number: numbers on a linear x scale, or dates and numbers on a "time" or "utc" x scale. This chart ignores follow mode, so its view does not move with the data. For dates, set `xAxis.scale` to "time" or "utc".';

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
 * moves. Only on a vertical chart whose x axis places values by number
 * (placesXByNumber); any other chart ignores follow mode with a development
 * warning and never claims the anchor. On a `follow` built by hand, follow
 * mode does nothing.
 */
export const useCartesianFollow = <RawData extends Record<string, unknown>>({
  follow,
  data,
  xKey,
  viewport,
  orientation,
  xScale,
  legacyXScale,
}: {
  follow: ChartFollow | undefined;
  data: readonly RawData[];
  xKey: keyof RawData;
  viewport: ViewportInput | undefined;
  orientation: "vertical" | "horizontal";
  /** The `xAxis.scale` prop. */
  xScale: XAxisScaleType | ChartScaleFactory | undefined;
  /** The deprecated `axisOptions.axisScales.xAxisScale`. */
  legacyXScale: AxisScaleType | undefined;
}): {
  viewport: ViewportInput | undefined;
  follow: CartesianFollow | null;
  /** Whether the chart can follow (whether or not it has data yet). */
  canFollow: boolean;
} => {
  const internal =
    follow !== undefined && isChartFollowInternal(follow) ? follow : null;
  const span = internal?.span;
  const hasFollow = internal !== null;
  const eligible = React.useMemo(
    () =>
      hasFollow &&
      orientation === "vertical" &&
      placesXByNumber(data, xKey, xScale, legacyXScale),
    [hasFollow, orientation, data, xKey, xScale, legacyXScale],
  );
  const warn = useWarnOnce();
  React.useEffect(() => {
    if (hasFollow && !eligible) warn(IGNORED_FOLLOW_WARNING);
  }, [hasFollow, eligible, warn]);
  const valid =
    eligible && span !== undefined && span > 0 && Number.isFinite(span);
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
