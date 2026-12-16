import type { Matrix4 } from "react-native-skia";
import type {
  CartesianChartOrientation,
  InputFieldType,
  MaybeNumber,
} from "../../../types";
import type {
  ChartPressState,
  ChartPressStateInit,
} from "../../hooks/useChartPressState";
import type { PositionOrder } from "../data/getPositionOrder";
import {
  type DataOrder,
  toDataIndex,
  toSortedPosition,
} from "../data/dataOrder";
import { asNumber } from "../../../utils/asNumber";
import type { ChartHitMode } from "./chartPressSelection";
import { getChartPressStateInit } from "./chartPressStateInit";
import { getClosestDatumIndex } from "./getClosestDatumIndex";
import { getNearestChartPoint } from "./getNearestChartPoint";
import { getStackedBarTouchSegmentIndex } from "./getStackedBarTouchSegmentIndex";
import {
  getValueAxisValue,
  type TouchDomainEndpoints,
} from "./getTouchDomainValue";
import { getTransformComponents } from "../../../utils/transform";
import type { ChartPressYHit } from "../../../shared/press/reduceChartPress";

/**
 * Everything the press hit test reads, as plain numbers and arrays so it can
 * be built on the UI thread from shared values.
 */
export type ChartPressTouchContext = {
  orientation: CartesianChartOrientation;
  /** `chartPressConfig.hitMode`; unset is "category". */
  hitMode?: ChartHitMode;
  yKeys: readonly string[];
  /**
   * The keys the stacked rule stacks, in `yKeys` order: those of the y axis
   * `valueAxis` inverts. All `yKeys` when unset.
   */
  stackKeys?: readonly string[];
  /** Canvas positions of the category axis (`tData.ox`). */
  categoryPositions: readonly number[];
  /** Whether those positions are sorted (`tData.categoryOrder`). */
  categoryOrder?: PositionOrder;
  /** Input values of the category axis (`tData.ix`). */
  xValues: readonly InputFieldType[];
  /**
   * Set when the x sort moved a datum (`tData.dataOrder`). The arrays here
   * are in sorted positions; `matchedIndex` is an index into `data`.
   */
  dataOrder?: DataOrder;
  /** Per y key: canvas positions (`tData.y[k].o`) and values (`.i`). */
  series: Record<
    string,
    { positions: readonly MaybeNumber[]; values: readonly MaybeNumber[] }
  >;
  /**
   * The value axis's inverse (on a vertical chart, the y axis that places
   * the first y key; x on a horizontal one): scale endpoints or a factory's
   * table, for `getValueAxisValue`.
   */
  valueAxis: TouchDomainEndpoints;
  /** The pan/zoom matrix; nearest mode measures in screen px through it. */
  transform?: Matrix4;
};

/**
 * The datum a press at a canvas point finds: the nearest category, or in
 * nearest mode the nearest drawn point, falling back to the category when no
 * point is finite. Null without data.
 */
export const getChartPressIndexAt = (
  ctx: ChartPressTouchContext,
  x: number,
  y: number,
) => {
  "worklet";
  if (ctx.hitMode === "nearest") {
    const { scaleX, scaleY } = getTransformComponents(ctx.transform);
    const hit = getNearestChartPoint(ctx, { x, y }, { x: scaleX, y: scaleY });
    if (hit) return hit.index;
  }
  return getClosestDatumIndex({
    orientation: ctx.orientation,
    categoryPositions: ctx.categoryPositions,
    categoryOrder: ctx.categoryOrder,
    touchX: x,
    touchY: y,
  });
};

/**
 * In nearest mode, the key hit at datum `idx`: the key whose value
 * position is nearest `point` on the value axis, ties to the first in
 * `yKeys`; null when no key has a finite position.
 */
const getPointHitKey = (
  idx: number,
  point: { x: number; y: number },
  ctx: ChartPressTouchContext,
) => {
  "worklet";
  const touch = ctx.orientation === "horizontal" ? point.x : point.y;
  let hitKey: string | null = null;
  let best = Infinity;
  for (const key of ctx.yKeys) {
    const position = ctx.series[key]?.positions[idx];
    if (typeof position !== "number" || !Number.isFinite(position)) continue;
    const distance = Math.abs(touch - position);
    if (distance < best) {
      best = distance;
      hitKey = key;
    }
  }
  return hitKey;
};

/**
 * The segment or series a canvas point names at datum `idx`, in data terms,
 * so a selection shows the same `yIndex` after a layout change: in nearest
 * mode the key hit, else the value-axis value under the point, for the
 * stacked rule.
 */
export const getChartPressYHit = (
  ctx: ChartPressTouchContext,
  idx: number,
  point: { x: number; y: number },
): ChartPressYHit => {
  "worklet";
  if (ctx.hitMode === "nearest")
    return { key: getPointHitKey(idx, point, ctx) };
  return {
    value: getValueAxisValue(
      ctx.orientation === "horizontal" ? point.x : point.y,
      ctx.valueAxis,
    ),
  };
};

/**
 * The series a hit names at sorted position `idx`: its key in nearest mode,
 * or the stacked segment under it. Null when it names none (a selection made
 * by index, or a point outside the stack).
 */
const getYHitSeries = (
  ctx: ChartPressTouchContext,
  idx: number,
  hit: ChartPressYHit | null,
) => {
  "worklet";
  if (!hit) return null;
  if ("key" in hit) return hit.key;
  const keys = ctx.stackKeys ?? ctx.yKeys;
  const values: number[] = [];
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    values.push(
      key === undefined ? NaN : asNumber(ctx.series[key]?.values[idx]),
    );
  }
  const segment = getStackedBarTouchSegmentIndex({
    values,
    touchValue: hit.value,
  });
  return keys[segment] ?? null;
};

/**
 * Whether two hits at sorted position `idx` name the same series. A hit
 * that names none matches any.
 */
export const isSameYHitSeries = (
  ctx: ChartPressTouchContext,
  idx: number,
  a: ChartPressYHit | null,
  b: ChartPressYHit | null,
) => {
  "worklet";
  const seriesA = getYHitSeries(ctx, idx, a);
  const seriesB = getYHitSeries(ctx, idx, b);
  return seriesA === null || seriesB === null || seriesA === seriesB;
};

/**
 * Write the datum at sorted position `idx` into a press state; its
 * `matchedIndex` is the datum's index in `data`. `yIndex` is the index in
 * `yKeys` of the series `hit` names (`getYHitSeries`, the same rule a tap
 * uses to tell segments apart), whichever keys the state tracks; -1 when it
 * names none.
 * Defined before its callers: worklets capture the values their closures
 * name when they are created.
 */
const writeChartPressIndex = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
  idx: number,
  hit: ChartPressYHit | null,
  ctx: ChartPressTouchContext,
) => {
  "worklet";
  const isInYs = (yk: string) => ctx.yKeys.includes(yk);
  const series = getYHitSeries(ctx, idx, hit);
  state.yIndex.value = series === null ? -1 : ctx.yKeys.indexOf(series);

  try {
    state.matchedIndex.value = toDataIndex(ctx.dataOrder, idx);
    // The x column's value: the `chartPressState` prop ties `Init["x"]` to
    // that column, which this worklet cannot see.
    const xValue = ctx.xValues[idx];
    if (xValue !== undefined) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the prop ties the column to Init["x"], as above.
      state.x.value.value = xValue as Init["x"];
    }
    state.x.position.value = asNumber(ctx.categoryPositions[idx]);
    for (const yk in state.y) {
      if (isInYs(yk)) {
        state.y[yk].value.value = asNumber(ctx.series[yk]?.values[idx]);
        state.y[yk].position.value = asNumber(ctx.series[yk]?.positions[idx]);
      }
    }
  } catch (err) {
    // no-op
  }
};

/**
 * Run the press hit test at a canvas point (pre-transform) and write the
 * result into a press state: `matchedIndex`, `yIndex`, and the x and y values
 * and positions. With no data, it writes no match (`-1`), positions 0, and
 * the hook's init values.
 */
export const applyChartPressTouch = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
  x: number,
  y: number,
  ctx: ChartPressTouchContext,
) => {
  "worklet";
  const idx = getChartPressIndexAt(ctx, x, y);

  if (typeof idx !== "number") {
    // No data: no match, and values from the hook's init where known.
    const init = getChartPressStateInit(state);
    state.matchedIndex.value = -1;
    state.yIndex.value = -1;
    state.x.position.value = 0;
    if (init) state.x.value.value = init.x;
    for (const yk in state.y) {
      state.y[yk].position.value = 0;
      const value = init?.y[yk];
      if (value !== undefined) state.y[yk].value.value = value;
    }
    return null;
  }

  writeChartPressIndex(state, idx, getChartPressYHit(ctx, idx, { x, y }), ctx);
  return toDataIndex(ctx.dataOrder, idx);
};

/**
 * Show datum `idx` (an index into `data`) in a press state, as a selection
 * does: the same writes as a press on it, with `yIndex` from the hit the
 * selection stored when it came from a point. An index outside the data
 * writes nothing.
 */
export const applyChartPressIndex = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
  idx: number,
  hit: ChartPressYHit | null,
  ctx: ChartPressTouchContext,
) => {
  "worklet";
  if (
    !Number.isInteger(idx) ||
    idx < 0 ||
    idx >= ctx.categoryPositions.length
  ) {
    return;
  }
  writeChartPressIndex(state, toSortedPosition(ctx.dataOrder, idx), hit, ctx);
};

/** What the chart publishes for the hit test besides `tData`. */
export type ChartPressLayout = {
  orientation: CartesianChartOrientation;
  hitMode?: ChartHitMode;
  yKeys: readonly string[];
  /** See `ChartPressTouchContext.stackKeys`. */
  stackKeys?: string[];
  valueAxis: TouchDomainEndpoints;
};

/** The parts of `tData` the hit test reads. */
export type ChartPressData = {
  ix: readonly InputFieldType[];
  ox: readonly number[];
  categoryOrder?: PositionOrder;
  dataOrder?: DataOrder;
  y: Record<string, { i: readonly MaybeNumber[]; o: readonly MaybeNumber[] }>;
};

export const getChartPressTouchContext = (
  data: ChartPressData,
  layout: ChartPressLayout,
): ChartPressTouchContext => {
  "worklet";
  const series: ChartPressTouchContext["series"] = {};
  for (const key of layout.yKeys) {
    const ySeries = data.y[key];
    if (ySeries) series[key] = { positions: ySeries.o, values: ySeries.i };
  }

  return {
    orientation: layout.orientation,
    hitMode: layout.hitMode,
    yKeys: layout.yKeys,
    stackKeys: layout.stackKeys,
    categoryPositions: data.ox,
    categoryOrder: data.categoryOrder,
    xValues: data.ix,
    dataOrder: data.dataOrder,
    series,
    valueAxis: layout.valueAxis,
  };
};

/**
 * The `selectAt` action exposed through the chart's `ref` and
 * `actionsRef`: hit test a canvas point into a press state. It reads the
 * published data and layout when called, never values captured at creation,
 * so a handle obtained once keeps driving the current chart. `transform` is
 * the matrix the chart draws: a value to read, or a worklet that reads it.
 */
export const createChartPressTouchHandler =
  <Init extends ChartPressStateInit>(
    data: { readonly value: ChartPressData },
    layout: { readonly value: ChartPressLayout },
    transform?: { readonly value: Matrix4 } | (() => Matrix4),
  ) =>
  (state: ChartPressState<Init>, x: number, y: number) => {
    "worklet";
    applyChartPressTouch(state, x, y, {
      ...getChartPressTouchContext(data.value, layout.value),
      transform:
        typeof transform === "function" ? transform() : transform?.value,
    });
  };
