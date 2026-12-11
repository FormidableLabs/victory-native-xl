/**
 * The hit-mode runner (hit-mode-sequences.json).
 *
 * Unlike the selection runner, the reducer gets the library's own contexts
 * (`getChartPressSelectionContext`, the press context with its hit mode),
 * so the rows test the real hit code. The oracles below are written from
 * the hit-mode rules: nearest mode by brute force, lane and mark from the
 * shape distances, and `maxDistance` from its default rule.
 */
import { expect } from "vitest";
import { getChartTouchCoordinates } from "../../src/shared/press/getChartTouchCoordinates";
import { getClosestDatumIndex } from "../../src/cartesian/utils/press/getClosestDatumIndex";
import {
  getChartPressSelectionContext,
  getChartTapOptions,
} from "../../src/cartesian/utils/press/chartPressSelection";
import type { PressContext } from "../../src/cartesian/utils/press/cartesianPressOutputs";
import type {
  PressPoint,
  PressSelection,
} from "../../src/shared/press/reduceChartPress";
import { getTransformComponents } from "../../src/utils/transform";
import {
  buildPressContext,
  getMaxDistanceOracle,
  getSelectionYIndexOracle,
  getStackedYHitOracle,
  getStackedYIndexOracle,
  getTapHitOracle,
  type HitShape,
  type PressCheckArgs,
  type PressOptions,
  type PressRunHooks,
  type PressWorld,
  type TestPressState,
} from "./pressHarness";

// ---------------------------------------------------------------------------
// Oracles
// ---------------------------------------------------------------------------

const isInsidePlot = (world: PressWorld, pointer: PressPoint) => {
  const bounds = world.fixture.plotBounds;
  return (
    pointer.x >= bounds.left &&
    pointer.x <= bounds.right &&
    pointer.y >= bounds.top &&
    pointer.y <= bounds.bottom
  );
};

const nearestCategoryOracle = (world: PressWorld, c: PressPoint) => {
  const index = getClosestDatumIndex({
    orientation: world.fixture.orientation,
    categoryPositions: world.fixture.ox,
    touchX: c.x,
    touchY: c.y,
  });
  return typeof index === "number" ? index : -1;
};

/**
 * Nearest mode by brute force: every finite (datum, key) point, ranked by
 * screen distance, then datum index, then key order. Null without a
 * candidate.
 */
export const getPointHitOracle = (world: PressWorld, c: PressPoint) => {
  const { fixture } = world;
  const { scaleX: kx, scaleY: ky } = getTransformComponents(world.transform);
  const keys = Object.keys(fixture.y);
  let best: { index: number; key: number; distance: number } | null = null;
  for (let d = 0; d < fixture.ox.length; d++) {
    for (let k = 0; k < keys.length; k++) {
      const category = fixture.ox[d];
      const value = fixture.y[keys[k]!]!.o[d];
      if (!Number.isFinite(category) || !Number.isFinite(value)) continue;
      const q =
        fixture.orientation === "horizontal"
          ? { x: value!, y: category! }
          : { x: category!, y: value! };
      const distance = Math.hypot(kx * (c.x - q.x), ky * (c.y - q.y));
      if (
        best === null ||
        distance < best.distance ||
        (distance === best.distance &&
          (d < best.index || (d === best.index && k < best.key)))
      ) {
        best = { index: d, key: k, distance };
      }
    }
  }
  return best;
};

/** The press hit at a canvas point in a mode: never a miss. */
export const getPressHitOracle = (
  world: PressWorld,
  options: PressOptions,
  c: PressPoint,
) => {
  if (options.hitMode === "nearest") {
    const hit = getPointHitOracle(world, c);
    if (hit) return hit.index;
  }
  return nearestCategoryOracle(world, c);
};

/** The state's tracked keys: its y keys that the chart plots, its order. */
const trackedKeys = (world: PressWorld, state: TestPressState) =>
  Object.keys(state.y).filter((key) => key in world.fixture.y);

/**
 * In nearest mode, the key at datum `index` whose value position is
 * nearest `p` on the value axis (ties: first in yKeys), as its position in
 * the state's tracked keys; -1 without a point or a tracked key.
 */
export const getPointYIndexOracle = (
  world: PressWorld,
  state: TestPressState,
  index: number,
  p: PressPoint | null,
) => {
  if (!p) return -1;
  const bestKey = getPointKeyOracle(world, index, p);
  return bestKey === null ? -1 : trackedKeys(world, state).indexOf(bestKey);
};

/** The key at datum `index` nearest `p` on the value axis, or null. */
const getPointKeyOracle = (world: PressWorld, index: number, p: PressPoint) => {
  const { fixture } = world;
  const along = fixture.orientation === "horizontal" ? p.x : p.y;
  let bestKey: string | null = null;
  let bestDistance = Infinity;
  for (const key of Object.keys(fixture.y)) {
    const value = fixture.y[key]!.o[index];
    if (!Number.isFinite(value)) continue;
    const distance = Math.abs(value! - along);
    if (bestKey === null || distance < bestDistance) {
      bestKey = key;
      bestDistance = distance;
    }
  }
  return bestKey;
};

/** `yIndex` for datum `index` at a stored point: nearest key or stacked. */
export const getYIndexOracle = (
  world: PressWorld,
  options: PressOptions,
  state: TestPressState,
  index: number,
  p: PressPoint | null,
) =>
  options.hitMode === "nearest"
    ? getPointYIndexOracle(world, state, index, p)
    : getStackedYIndexOracle(world, index, p);

/** A shape in screen space, under the chart transform. */
const toScreenShape = (shape: HitShape, world: PressWorld, fixed: boolean) => {
  const {
    scaleX: kx,
    scaleY: ky,
    translateX: tx,
    translateY: ty,
  } = getTransformComponents(world.transform);
  if (shape.kind === "rect") {
    const x0 = kx * shape.x + tx;
    const x1 = kx * (shape.x + shape.w) + tx;
    const y0 = ky * shape.y + ty;
    const y1 = ky * (shape.y + shape.h) + ty;
    return {
      kind: "rect" as const,
      left: Math.min(x0, x1),
      right: Math.max(x0, x1),
      top: Math.min(y0, y1),
      bottom: Math.max(y0, y1),
    };
  }
  return {
    kind: "circle" as const,
    cx: kx * shape.cx + tx,
    cy: ky * shape.cy + ty,
    rx: fixed ? shape.r : Math.abs(kx) * shape.r,
    ry: fixed ? shape.r : Math.abs(ky) * shape.r,
  };
};

type ScreenShape = ReturnType<typeof toScreenShape>;

const intervalDistance = (value: number, low: number, high: number) =>
  Math.max(0, low - value, value - high);

/** [distance, distance to the centre] for a mode. */
const shapeDistances = (
  shape: ScreenShape,
  pointer: PressPoint,
  mode: "lane" | "mark",
  horizontal: boolean,
): [number, number] => {
  if (mode === "lane") {
    const value = horizontal ? pointer.y : pointer.x;
    const [low, high] =
      shape.kind === "rect"
        ? horizontal
          ? [shape.top, shape.bottom]
          : [shape.left, shape.right]
        : horizontal
          ? [shape.cy - shape.ry, shape.cy + shape.ry]
          : [shape.cx - shape.rx, shape.cx + shape.rx];
    return [
      intervalDistance(value, low, high),
      Math.abs(value - (low + high) / 2),
    ];
  }
  if (shape.kind === "rect") {
    const dx = intervalDistance(pointer.x, shape.left, shape.right);
    const dy = intervalDistance(pointer.y, shape.top, shape.bottom);
    return [
      Math.hypot(dx, dy),
      Math.hypot(
        pointer.x - (shape.left + shape.right) / 2,
        pointer.y - (shape.top + shape.bottom) / 2,
      ),
    ];
  }
  const vx = pointer.x - shape.cx;
  const vy = pointer.y - shape.cy;
  const length = Math.hypot(vx, vy);
  if (length === 0) return [0, 0];
  // ρ(θ): the ellipse radius in the direction of v.
  const { rx: a, ry: b } = shape;
  const rho =
    a === 0 || b === 0 ? 0 : (a * b * length) / Math.hypot(b * vx, a * vy);
  return [Math.max(0, length - rho), length];
};

/** The lane or mark tap at a container-space pointer, or -1. */
export const getShapeTapHitOracle = (
  world: PressWorld,
  options: PressOptions,
  pointer: PressPoint,
) => {
  const mode = options.tapTarget!;
  const { fixture } = world;
  const horizontal = fixture.orientation === "horizontal";
  const maxDistance = getMaxDistanceOracle(options);
  let best: [number, number, number] | null = null;
  for (const shape of fixture.shapes ?? []) {
    const screen = toScreenShape(shape, world, options.geometry === "fixed");
    const [distance, centre] = shapeDistances(
      screen,
      pointer,
      mode,
      horizontal,
    );
    if (!(distance <= maxDistance)) continue;
    const datum = nearestAnchorOracle(fixture.ox, shape.anchor);
    if (datum === -1) continue;
    const candidate: [number, number, number] = [distance, centre, datum];
    if (best === null || compareRank(candidate, best) < 0) best = candidate;
  }
  return best === null ? -1 : best[2];
};

const compareRank = (
  a: [number, number, number],
  b: [number, number, number],
) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The category nearest an anchor, ties to the later one. */
const nearestAnchorOracle = (ox: number[], anchor: number) => {
  let best = -1;
  for (let i = 0; i < ox.length; i++) {
    if (
      best === -1 ||
      Math.abs(ox[i]! - anchor) <= Math.abs(ox[best]! - anchor)
    ) {
      best = i;
    }
  }
  return best;
};

/** The tap hit (state 0) in every mode, -1 for a miss. */
export const getHitModeTapOracle = (
  world: PressWorld,
  options: PressOptions,
  pointer: PressPoint,
) => {
  if (!isInsidePlot(world, pointer)) return -1;
  if (options.tapTarget) {
    return getShapeTapHitOracle(world, options, pointer);
  }
  if (options.hitMode === "nearest") {
    const c = getChartTouchCoordinates({
      touch: pointer,
      transform: world.transform,
    });
    const hit = getPointHitOracle(world, c);
    if (hit)
      return hit.distance <= getMaxDistanceOracle(options) ? hit.index : -1;
  }
  return getTapHitOracle(world, options, pointer);
};

// ---------------------------------------------------------------------------
// The library's contexts, as the chart builds them
// ---------------------------------------------------------------------------

/** `chartPressConfig.tap` as a sequence's options give it. */
const tapConfig = (options: PressOptions) =>
  options.tap
    ? options.maxDistance === undefined && options.tapTarget === undefined
      ? true
      : { maxDistance: options.maxDistance, target: options.tapTarget }
    : undefined;

export const buildChartPressContext = (
  world: PressWorld,
  options: PressOptions,
): PressContext => ({ ...buildPressContext(world), hitMode: options.hitMode });

export const buildChartSelectionContext = (
  world: PressWorld,
  options: PressOptions,
) =>
  getChartPressSelectionContext(
    buildChartPressContext(world, options),
    {
      tap: getChartTapOptions(tapConfig(options)),
      selectOnRelease: options.selectOnRelease,
      hover: options.hover,
      pinchEnabled: options.pinch,
      plotBounds: world.fixture.plotBounds,
      fixedGeometry: options.geometry === "fixed",
    },
    world.fixture.shapes,
  );

// ---------------------------------------------------------------------------
// Checks after every event
// ---------------------------------------------------------------------------

/**
 * Live slots and hover match the press hit oracle and its `yIndex`, never
 * miss with data, and a tap outside the plot clears.
 */
const checkHitModes = ({
  model,
  tap,
  world,
  states,
  options,
  where,
}: PressCheckArgs) => {
  const len = world.fixture.ox.length;
  states.forEach((state, i) => {
    const pointer =
      model.slots[i] !== null
        ? model.lastPointer[i]
        : i === 0
          ? model.hover ?? null
          : null;
    if (!pointer) return;
    // The press and hover never miss with data.
    if (len > 0) {
      expect(
        state.matchedIndex.value,
        `${where}: no miss, state ${i}`,
      ).not.toBe(-1);
    }
    const c = getChartTouchCoordinates({
      touch: pointer,
      transform: world.transform,
    });
    const index = getPressHitOracle(world, options, c);
    expect(state.matchedIndex.value, `${where}: press hit, state ${i}`).toBe(
      index,
    );
    if (index !== -1) {
      expect(state.yIndex.value, `${where}: press yIndex, state ${i}`).toBe(
        getYIndexOracle(world, options, state, index, c),
      );
    }
  });

  if (tap) {
    const after = model.selected[0];
    if (!isInsidePlot(world, tap)) {
      expect(after ?? null, `${where}: tap outside the plot`).toBe(null);
    }
  }
};

export const HIT_MODE_HOOKS: PressRunHooks = {
  pressContext: buildChartPressContext,
  selectionContext: buildChartSelectionContext,
  tapHit: getHitModeTapOracle,
  selectionYIndex: (
    selection: PressSelection,
    world: PressWorld,
    _options: PressOptions,
    state: TestPressState,
  ) =>
    getSelectionYIndexOracle(
      world,
      trackedKeys(world, state),
      selection.index,
      selection.hit,
    ),
  selectionYHit: (
    world: PressWorld,
    options: PressOptions,
    index: number,
    p: PressPoint,
  ) =>
    options.hitMode === "nearest"
      ? { key: getPointKeyOracle(world, index, p) }
      : getStackedYHitOracle(world, p),
  check: checkHitModes,
};
