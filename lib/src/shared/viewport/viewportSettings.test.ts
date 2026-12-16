import { describe, expect, it } from "vitest";
import { scaleLinear, scaleLog } from "d3-scale";
import { DEFAULT_VIEWPORT_SETTINGS } from "./reduceChartViewport";
import {
  getSnapLattice,
  getViewportSettings,
  sameViewportSettings,
  SNAP_LATTICE_CAP,
} from "./viewportSettings";

describe("getViewportSettings", () => {
  it("leaves momentum off and overscroll clamped by default", () => {
    const { settings, warnings } = getViewportSettings(undefined);
    expect(settings).toEqual({
      ...DEFAULT_VIEWPORT_SETTINGS,
      pan: { x: true, y: true },
    });
    expect(warnings).toEqual([]);
    expect(getViewportSettings({ momentum: false }).settings.momentum).toEqual(
      DEFAULT_VIEWPORT_SETTINGS.momentum,
    );
  });

  it("turns momentum on with the default or a given deceleration", () => {
    expect(getViewportSettings({ momentum: true }).settings.momentum).toEqual({
      enabled: true,
      deceleration: 0.998,
    });
    expect(
      getViewportSettings({ momentum: { deceleration: 0.99 } }).settings
        .momentum,
    ).toEqual({ enabled: true, deceleration: 0.99 });
  });

  it("uses the default for a deceleration outside (0, 1), with a warning", () => {
    for (const deceleration of [0, 1, 1.2, -0.5, Number.NaN]) {
      const { settings, warnings } = getViewportSettings({
        momentum: { deceleration },
      });
      expect(settings.momentum).toEqual({ enabled: true, deceleration: 0.998 });
      expect(warnings).toHaveLength(1);
    }
  });

  it("ignores momentum with a warning when the pan is disabled", () => {
    const { settings, warnings } = getViewportSettings({
      momentum: true,
      pan: { enabled: false },
    });
    expect(settings.momentum.enabled).toBe(false);
    expect(warnings).toHaveLength(1);
  });

  it("keeps the pan's dimensions, so the glide stays on them", () => {
    expect(
      getViewportSettings({ momentum: true, pan: { dimensions: "x" } }).settings
        .pan,
    ).toEqual({ x: true, y: false });
    expect(
      getViewportSettings({ pan: { dimensions: ["y"] } }).settings.pan,
    ).toEqual({ x: false, y: true });
  });
});

describe("getSnapLattice", () => {
  // A 400 px plot from x = 50: data 0..10 across it.
  const scale = scaleLinear().domain([0, 10]).range([50, 450]);
  const base = {
    axis: "x" as const,
    panned: true,
    categorical: false,
    categoryPositions: () => [],
    bandStep: undefined,
    scale,
    positions: () => [50, 450],
    bounds: null,
    start: 50,
    size: 400,
  };
  const close = (lattice: number[] | null, expected: number[]) => {
    expect(lattice).toHaveLength(expected.length);
    expected.forEach((value, i) => expect(lattice![i]).toBeCloseTo(value, 12));
  };

  it("is off without a snap", () => {
    expect(getSnapLattice({ ...base, snap: undefined })).toEqual({
      lattice: null,
    });
  });

  it("puts a step's multiples from the domain start across the plot", () => {
    close(
      getSnapLattice({ ...base, snap: 2.5 }).lattice,
      [0, 0.25, 0.5, 0.75, 1],
    );
  });

  it("covers the pan bounds, or the data past the plot", () => {
    close(
      getSnapLattice({ ...base, snap: 5, bounds: [-1, 2] }).lattice,
      [-1, -0.5, 0, 0.5, 1, 1.5, 2],
    );
    close(
      getSnapLattice({ ...base, snap: 5, positions: () => [50, 650, null] })
        .lattice,
      [0, 0.5, 1, 1.5],
    );
  });

  it("sorts a y lattice, whose scale runs from the bottom up", () => {
    const y = scaleLinear().domain([0, 100]).range([320, 20]);
    close(
      getSnapLattice({
        ...base,
        axis: "y",
        snap: 50,
        scale: y,
        positions: () => [],
        start: 20,
        size: 300,
      }).lattice,
      [0, 0.5, 1],
    );
  });

  it("places steps through a log scale", () => {
    const log = scaleLog().domain([1, 1001]).range([50, 450]);
    const { lattice } = getSnapLattice({ ...base, snap: 500, scale: log });
    expect(lattice).toHaveLength(3);
    expect(lattice![0]).toBeCloseTo(0, 12);
    expect(lattice![2]).toBeCloseTo(1, 12);
  });

  it("snaps to category positions, or band starts in band layout", () => {
    const categoryPositions = () => [50, 250, 450];
    close(
      getSnapLattice({
        ...base,
        snap: "category",
        categorical: true,
        categoryPositions,
      }).lattice,
      [0, 0.5, 1],
    );
    close(
      getSnapLattice({
        ...base,
        snap: "category",
        categorical: true,
        categoryPositions: () => [100, 200, 300, 400],
        bandStep: 100,
      }).lattice,
      [0, 0.25, 0.5, 0.75],
    );
  });

  it("is off, with a warning, without the pan or a usable option", () => {
    for (const input of [
      { snap: 1, panned: false },
      { snap: "category" as const, categorical: false },
      { snap: 0 },
      { snap: -1 },
      { snap: Number.NaN },
      { snap: 10 / (SNAP_LATTICE_CAP + 1) },
    ]) {
      const { lattice, warning } = getSnapLattice({ ...base, ...input });
      expect(lattice, JSON.stringify(input)).toBeNull();
      expect(warning, JSON.stringify(input)).toEqual(expect.any(String));
    }
    expect(
      getSnapLattice({ ...base, snap: 10 / (SNAP_LATTICE_CAP - 1) }).lattice,
    ).toHaveLength(SNAP_LATTICE_CAP);
  });
});

describe("getSnapLattice far from the domain start", () => {
  /**
   * A linear x scale over the domain 0..2 ** 54 that shows `units` data
   * units from `origin` across a 400 px plot from x = 50. It throws once it
   * has placed more points than any lattice can have.
   */
  const farScale = (origin: number, units: number) => {
    let calls = 0;
    const place = (value: number) => {
      calls++;
      if (calls > 2 * SNAP_LATTICE_CAP) throw new Error("the lattice runs on");
      return 50 + ((value - origin) / units) * 400;
    };
    return Object.assign(place, {
      domain: () => [0, 2 ** 54],
      invert: (position: number) => origin + ((position - 50) / 400) * units,
    });
  };
  const base = {
    axis: "x" as const,
    panned: true,
    categorical: false,
    categoryPositions: () => [],
    bandStep: undefined,
    positions: () => [50, 450],
    bounds: [0, 1] as [number, number],
    start: 50,
    size: 400,
  };

  it("snaps a narrow window far from the domain start", () => {
    const { lattice } = getSnapLattice({
      ...base,
      snap: 1,
      scale: farScale(1e6, 8),
    });
    expect(lattice).toHaveLength(9);
    lattice!.forEach((value, i) => expect(value).toBeCloseTo(i / 8, 12));
  });

  it("is off, with a warning, where the step's index is too large to count", () => {
    const { lattice, warning } = getSnapLattice({
      ...base,
      snap: 1,
      scale: farScale(2 ** 53, 8),
    });
    expect(lattice).toBeNull();
    expect(warning).toEqual(expect.any(String));
  });

  it("is off, with a warning, where the step's index overflows", () => {
    const { lattice, warning } = getSnapLattice({
      ...base,
      snap: 1e-300,
      scale: farScale(1e10, 8),
    });
    expect(lattice).toBeNull();
    expect(warning).toEqual(expect.any(String));
  });
});

describe("sameViewportSettings", () => {
  it("compares by value, lattices included", () => {
    const a = getViewportSettings({ momentum: true }).settings;
    expect(
      sameViewportSettings(a, getViewportSettings({ momentum: true }).settings),
    ).toBe(true);
    expect(
      sameViewportSettings(
        a,
        getViewportSettings({ momentum: false }).settings,
      ),
    ).toBe(false);
    expect(
      sameViewportSettings(a, {
        ...a,
        pan: { x: true, y: false },
      }),
    ).toBe(false);
    const snapped = { ...a, snap: { x: [0, 0.5], y: null } };
    expect(sameViewportSettings(a, snapped)).toBe(false);
    expect(
      sameViewportSettings(snapped, { ...a, snap: { x: [0, 0.5], y: null } }),
    ).toBe(true);
    expect(
      sameViewportSettings(snapped, { ...a, snap: { x: [0, 0.25], y: null } }),
    ).toBe(false);
  });
});
