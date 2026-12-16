import type { ChartHitMode, ChartTapTarget } from "../../../types";
import {
  getChartPressIndexAt,
  getChartPressYHit,
  isSameYHitSeries,
} from "./applyChartPressTouch";
import { getChartTouchCoordinates } from "../../../shared/press/getChartTouchCoordinates";
import { getClosestDatumIndex } from "./getClosestDatumIndex";
import { getNearestChartPoint } from "./getNearestChartPoint";
import {
  type ChartHitShape,
  type ChartShapeTapOptions,
  getChartShapeTapHit,
} from "./getChartShapeTapHit";
import type { PressContext } from "./cartesianPressOutputs";
import type {
  PressPoint,
  PressSelectionContext,
} from "../../../shared/press/reduceChartPress";
import { getTransformComponents } from "../../../utils/transform";
import { toDataIndex, toSortedPosition } from "../data/dataOrder";

/** The plot rectangle in container space; it does not move with the transform. */
export type PressPlotBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/**
 * The `chartPressConfig` options the reducer reads, resolved to plain values,
 * with the plot rectangle the tap hit needs.
 */
export type ChartPressOptions = {
  /** `target` unset: a tap finds its datum by the hit mode. */
  tap: { enabled: boolean; maxDistance: number; target?: ChartTapTarget };
  selectOnRelease: boolean;
  hover: boolean;
  pinchEnabled: boolean;
  plotBounds: PressPlotBounds;
  /** `transformConfig.geometry === "fixed"`: scatter radii stay in px. */
  fixedGeometry?: boolean;
};

export const DEFAULT_CHART_PRESS_OPTIONS: ChartPressOptions = {
  tap: { enabled: false, maxDistance: Infinity },
  selectOnRelease: false,
  hover: false,
  pinchEnabled: false,
  plotBounds: { left: 0, right: 0, top: 0, bottom: 0 },
};

export type { ChartHitMode };

const HIT_MODES = [
  "category",
  "nearest",
] as const satisfies readonly ChartHitMode[];
const TAP_TARGETS: readonly unknown[] = ["lane", "mark"];

const isChartHitMode = (value: unknown): value is ChartHitMode =>
  HIT_MODES.some((mode) => mode === value);

/** `chartPressConfig.hitMode`; unset or unknown is "category". */
export const getChartHitMode = (hitMode: unknown): ChartHitMode =>
  isChartHitMode(hitMode) ? hitMode : "category";

type ChartTapConfig =
  | boolean
  | { maxDistance?: number; target?: ChartTapTarget }
  | undefined;

const getTapObject = (tap: ChartTapConfig) =>
  typeof tap === "object" && tap !== null ? tap : undefined;

const getMaxDistance = (tap: ChartTapConfig) => getTapObject(tap)?.maxDistance;

/** `chartPressConfig.tap.target`; unset or unknown is none. */
export const getChartTapTarget = (
  tap: ChartTapConfig,
): ChartTapTarget | undefined => {
  const target = getTapObject(tap)?.target;
  return TAP_TARGETS.includes(target) ? target : undefined;
};

const isValidMaxDistance = (value: number | undefined): value is number =>
  value !== undefined && !Number.isNaN(value) && value >= 0;

/**
 * `chartPressConfig.tap` as the reducer reads it: `true` or an object turns
 * taps on. `maxDistance` defaults to no limit, or to 0 with a `target`; a
 * negative or `NaN` one takes the default.
 */
export const getChartTapOptions = (
  tap: ChartTapConfig,
): ChartPressOptions["tap"] => {
  const maxDistance = getMaxDistance(tap);
  const target = getChartTapTarget(tap);
  return {
    enabled: tap === true || getTapObject(tap) !== undefined,
    maxDistance: isValidMaxDistance(maxDistance)
      ? maxDistance
      : target
        ? 0
        : Infinity,
    target,
  };
};

/** The development warnings for a chart's press config. */
export const getChartPressConfigWarnings = (config: {
  tap?: ChartTapConfig;
  hitMode?: unknown;
}) => {
  const warnings: string[] = [];
  const { hitMode, tap } = config;
  if (hitMode !== undefined && !isChartHitMode(hitMode)) {
    warnings.push(
      `CartesianChart: chartPressConfig.hitMode "${String(hitMode)}" is not "category" or "nearest"; it uses "category".`,
    );
  }
  const target = getTapObject(tap)?.target;
  if (target !== undefined && !TAP_TARGETS.includes(target)) {
    warnings.push(
      `CartesianChart: chartPressConfig.tap.target "${String(target)}" is not "lane" or "mark"; taps use the hit mode.`,
    );
  }
  const maxDistance = getMaxDistance(tap);
  if (maxDistance !== undefined && !isValidMaxDistance(maxDistance)) {
    warnings.push(
      "CartesianChart: chartPressConfig.tap.maxDistance must be a number of px, 0 or more; it uses the default.",
    );
  }
  return warnings;
};

/**
 * The Cartesian tap hit, as a sorted position: -1 outside the plot rectangle, or
 * when the nearest category's transformed position is farther than
 * `maxDistance` along the category axis; otherwise that category, found as
 * the press finds it. In nearest mode, the nearest drawn point within
 * `maxDistance` screen px; with a tap target, the registered shapes'
 * hit. Defined before the context below:
 * worklets capture the values their closures name when they are created.
 */
const getShapeTapOptions = (
  ctx: PressContext,
  options: Pick<ChartPressOptions, "tap" | "fixedGeometry">,
  mode: ChartTapTarget,
): ChartShapeTapOptions => {
  "worklet";
  return {
    mode,
    orientation: ctx.orientation,
    transform: ctx.transform,
    fixed: options.fixedGeometry === true,
    maxDistance: options.tap.maxDistance,
    categoryPositions: ctx.categoryPositions,
    categoryOrder: ctx.categoryOrder,
    dataOrder: ctx.dataOrder,
  };
};

export const getChartTapHit = (
  ctx: PressContext,
  options: Pick<ChartPressOptions, "tap" | "plotBounds" | "fixedGeometry">,
  pointer: PressPoint,
  shapes: readonly ChartHitShape[] = [],
) => {
  "worklet";
  const bounds = options.plotBounds;
  if (
    pointer.x < bounds.left ||
    pointer.x > bounds.right ||
    pointer.y < bounds.top ||
    pointer.y > bounds.bottom
  ) {
    return -1;
  }
  if (options.tap.target) {
    return getChartShapeTapHit(
      shapes,
      pointer,
      getShapeTapOptions(ctx, options, options.tap.target),
    );
  }
  const point = getChartTouchCoordinates({
    touch: pointer,
    transform: ctx.transform,
  });
  const { scaleX, scaleY, translateX, translateY } = getTransformComponents(
    ctx.transform,
  );
  if (ctx.hitMode === "nearest") {
    const hit = getNearestChartPoint(ctx, point, { x: scaleX, y: scaleY });
    if (hit) return hit.distance > options.tap.maxDistance ? -1 : hit.index;
  }
  const index = getClosestDatumIndex({
    orientation: ctx.orientation,
    categoryPositions: ctx.categoryPositions,
    categoryOrder: ctx.categoryOrder,
    touchX: point.x,
    touchY: point.y,
  });
  if (typeof index !== "number") return -1;
  const position = ctx.categoryPositions[index];
  if (position === undefined) return -1;
  const distance =
    ctx.orientation === "horizontal"
      ? Math.abs(scaleY * position + translateY - pointer.y)
      : Math.abs(scaleX * position + translateX - pointer.x);
  return distance > options.tap.maxDistance ? -1 : index;
};

/**
 * The reducer's selection context for a Cartesian chart: keys are the
 * category values, pointers invert through the transform, and the press
 * hit is the nearest category (or point). Every index here is an index into
 * `data`; the hit tests work in sorted positions. `shapes` are the marks a
 * tap with a target hits; `report.noShapes` is set when such a tap finds
 * none.
 */
export const getChartPressSelectionContext = (
  ctx: PressContext,
  options: ChartPressOptions = DEFAULT_CHART_PRESS_OPTIONS,
  shapes: readonly ChartHitShape[] = [],
  report?: { noShapes: boolean },
): PressSelectionContext => {
  "worklet";
  const nearest = (point: { x: number; y: number }) => {
    "worklet";
    const idx = getChartPressIndexAt(ctx, point.x, point.y);
    return typeof idx === "number" ? toDataIndex(ctx.dataOrder, idx) : -1;
  };
  return {
    keys: ctx.dataOrder ? ctx.dataOrder.keys : ctx.xValues,
    tap: options.tap,
    selectOnRelease: options.selectOnRelease,
    hover: options.hover,
    pinchEnabled: options.pinchEnabled,
    toCanvas: (pointer) => {
      "worklet";
      return getChartTouchCoordinates({
        touch: pointer,
        transform: ctx.transform,
      });
    },
    nearest,
    yHit: (point, index) => {
      "worklet";
      return getChartPressYHit(
        ctx,
        toSortedPosition(ctx.dataOrder, index),
        point,
      );
    },
    // A mark tap on a stacked bar hits one drawn segment, so another series
    // in the selected stack is another target. Any other mark is one
    // target, wherever the tap lands on it.
    isSameTarget:
      options.tap.target === "mark"
        ? (index, a, b, pointer) => {
            "worklet";
            const winner: { shape: ChartHitShape | null } = { shape: null };
            getChartShapeTapHit(
              shapes,
              pointer,
              getShapeTapOptions(ctx, options, "mark"),
              winner,
            );
            if (!winner.shape?.stacked) return true;
            return isSameYHitSeries(
              ctx,
              toSortedPosition(ctx.dataOrder, index),
              a,
              b,
            );
          }
        : undefined,
    tapHit: (pointer) => {
      "worklet";
      if (report && shapes.length === 0 && options.tap.target) {
        report.noShapes = true;
      }
      return toDataIndex(
        ctx.dataOrder,
        getChartTapHit(ctx, options, pointer, shapes),
      );
    },
  };
};
