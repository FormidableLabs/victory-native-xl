import {
  DEFAULT_VIEWPORT_SETTINGS,
  type ViewportSettings,
} from "./reduceChartViewport";
import { isList } from "../../utils/tuples";

type Dimension = "x" | "y";

/** The transformConfig options that become the viewport's settings. */
export type ViewportSettingsInput = {
  pan?: { enabled?: boolean; dimensions?: Dimension | readonly Dimension[] };
  momentum?: boolean | { deceleration?: number };
  overscroll?: "clamp" | "rubberBand";
  /** The snap lattices, from getSnapLattice. */
  snap?: { x?: number[] | null; y?: number[] | null };
};

/** One axis of `transformConfig.snap`. */
export type ViewportSnapInput = "category" | number;

/** More lattice entries than this turn snapping off on that axis. */
export const SNAP_LATTICE_CAP = 10_000;

/**
 * Convert one axis of `transformConfig.snap` into its lattice (amendment
 * C): the sorted base-plot fractions the view's left / top edge snaps to.
 * `"category"` gives each category's band start (band layout) or position
 * (point layout); a number gives `domainStart + j * step` in data units for
 * every `j` inside the pan bounds, or inside the data extent and the plot
 * when the axis is unbounded. Snapping needs the pan on that axis, and
 * `"category"` a categorical axis; otherwise, over SNAP_LATTICE_CAP
 * entries, or with a step index of 2 ** 53 or more, the lattice is null
 * with a warning. Runs on the JS thread.
 */
export const getSnapLattice = ({
  axis,
  snap,
  panned,
  categorical,
  categoryPositions,
  bandStep,
  scale,
  positions,
  bounds,
  start,
  size,
}: {
  axis: Dimension;
  snap: ViewportSnapInput | undefined;
  /** Whether the pan moves this axis. */
  panned: boolean;
  /** Whether this axis is the chart's category axis and places categories by index. */
  categorical: boolean;
  /** Canvas positions of the categories (band centres in band layout). */
  categoryPositions: () => Iterable<number | null | undefined>;
  /** The band width in px in band layout, else undefined. */
  bandStep: number | undefined;
  /** The axis's base scale, data units to canvas. */
  scale: {
    (value: number): number;
    domain(): number[];
    invert(value: number): number;
  };
  /** Canvas positions of the plotted data on this axis. */
  positions: () => Iterable<number | null | undefined>;
  /** The axis's pan bounds as base-plot fractions, or null. */
  bounds: [number, number] | null;
  start: number;
  size: number;
}): { lattice: number[] | null; warning?: string } => {
  if (snap === undefined) return { lattice: null };
  if (!panned) {
    return {
      lattice: null,
      warning: `snap.${axis} needs the pan on ${axis}; it is ignored.`,
    };
  }
  if (!(size > 0) || !Number.isFinite(start)) return { lattice: null };
  const toFraction = (position: number) => (position - start) / size;
  const fractions: number[] = [];

  if (snap === "category") {
    if (!categorical) {
      return {
        lattice: null,
        warning: `snap.${axis} "category" needs categorical data on the category axis; it is ignored.`,
      };
    }
    const half = bandStep === undefined ? 0 : bandStep / 2;
    for (const position of categoryPositions()) {
      if (typeof position === "number" && Number.isFinite(position)) {
        fractions.push(toFraction(position - half));
      }
    }
  } else {
    if (!(snap > 0) || !Number.isFinite(snap)) {
      return {
        lattice: null,
        warning: `snap.${axis} is a step in data units greater than 0 (got ${String(snap)}); it is ignored.`,
      };
    }
    // The fractions to cover: the bounds, else the data and the plot.
    let low = 0;
    let high = 1;
    if (bounds) {
      [low, high] = bounds;
    } else {
      for (const position of positions()) {
        if (typeof position !== "number" || !Number.isFinite(position)) {
          continue;
        }
        low = Math.min(low, toFraction(position));
        high = Math.max(high, toFraction(position));
      }
    }
    const v0 = scale.invert(start + low * size);
    const v1 = scale.invert(start + high * size);
    const domainStart = Math.min(...scale.domain());
    if (![v0, v1, domainStart].every(Number.isFinite)) return { lattice: null };
    // A scale's invert at the plot's edge can land a hair inside it.
    const first = Math.ceil((Math.min(v0, v1) - domainStart) / snap - 1e-9);
    const last = Math.floor((Math.max(v0, v1) - domainStart) / snap + 1e-9);
    // Past 2 ** 53 a step's index no longer counts up by one.
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) {
      return {
        lattice: null,
        warning: `snap.${axis} is too small a step (${snap}) this far from the domain start; snapping is off on ${axis}. Use a larger step.`,
      };
    }
    const count = last - first + 1;
    if (count > SNAP_LATTICE_CAP) {
      return {
        lattice: null,
        warning: `snap.${axis} gives more than ${SNAP_LATTICE_CAP} snap points (step ${snap}); snapping is off on ${axis}.`,
      };
    }
    for (let k = 0; k < count; k++) {
      const fraction = toFraction(scale(domainStart + (first + k) * snap));
      if (Number.isFinite(fraction)) fractions.push(fraction);
    }
  }

  if (fractions.length > SNAP_LATTICE_CAP) {
    return {
      lattice: null,
      warning: `snap.${axis} gives more than ${SNAP_LATTICE_CAP} snap points; snapping is off on ${axis}.`,
    };
  }
  fractions.sort((a, b) => a - b);
  const lattice = fractions.filter(
    (value, i) => i === 0 || value !== fractions[i - 1],
  );
  return { lattice: lattice.length > 0 ? lattice : null };
};

/**
 * Convert transformConfig's momentum and overscroll options into the
 * viewport's settings (amendment A). Runs on the JS thread; the result holds
 * only numbers, booleans and arrays, so it can cross into a worklet.
 * `warnings` lists options that were ignored, for a development warning.
 */
export const getViewportSettings = (
  config: ViewportSettingsInput | undefined,
): { settings: ViewportSettings; warnings: string[] } => {
  const warnings: string[] = [];
  const panEnabled = config?.pan?.enabled !== false;
  const dimensions = config?.pan?.dimensions ?? ["x", "y"];
  const list = isList(dimensions) ? dimensions : [dimensions];
  const pan = { x: list.includes("x"), y: list.includes("y") };

  const momentum = config?.momentum;
  const snap = config?.snap;
  let enabled = momentum !== undefined && momentum !== false;
  let deceleration = DEFAULT_VIEWPORT_SETTINGS.momentum.deceleration;
  if (enabled && !panEnabled) {
    warnings.push("momentum needs the pan, which is disabled; it is ignored.");
    enabled = false;
  }
  if (typeof momentum === "object" && momentum.deceleration !== undefined) {
    const value = momentum.deceleration;
    if (value > 0 && value < 1) {
      deceleration = value;
    } else {
      warnings.push(
        `momentum.deceleration is the velocity kept per ms, between 0 and 1 (got ${String(value)}); the default ${deceleration} is used.`,
      );
    }
  }

  return {
    settings: {
      momentum: { enabled, deceleration },
      snap:
        snap && (snap.x || snap.y)
          ? { x: snap.x ?? null, y: snap.y ?? null }
          : DEFAULT_VIEWPORT_SETTINGS.snap,
      overscroll: config?.overscroll ?? "clamp",
      pan,
    },
    warnings,
  };
};

const sameLattice = (a: number[] | null, b: number[] | null) => {
  "worklet";
  if (a === b) return true;
  if (a === null || b === null || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/**
 * Whether two settings are the same. Lattices compare by value, so a chart
 * with inline data (a new lattice each render) publishes only a change;
 * the same lattice returns at the first check.
 */
export const sameViewportSettings = (
  a: ViewportSettings,
  b: ViewportSettings,
) => {
  "worklet";
  const panA = a.pan;
  const panB = b.pan;
  return (
    a.momentum.enabled === b.momentum.enabled &&
    a.momentum.deceleration === b.momentum.deceleration &&
    a.overscroll === b.overscroll &&
    sameLattice(a.snap.x, b.snap.x) &&
    sameLattice(a.snap.y, b.snap.y) &&
    (panA === panB ||
      (panA !== undefined &&
        panB !== undefined &&
        panA.x === panB.x &&
        panA.y === panB.y))
  );
};
