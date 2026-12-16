import { describe, expect, it } from "vitest";
import type { Matrix4 } from "react-native-skia";
import { setScale, setTranslate, identity4 } from "../../utils/transform";
import {
  nextTransformGeneration,
  SPAN_TOLERANCE,
  TICK_COVERAGE,
} from "./transformGeneration";
import {
  matrixFromWindow,
  windowFromMatrix,
  type ViewportLayout,
  type ViewportWindow,
} from "./viewportMath";

const window = (x0: number, x1: number, y0 = 0, y1 = 1): ViewportWindow => ({
  x: [x0, x1],
  y: [y0, y1],
});

/** A recorded generation's transform, where the gate does not read it. */
const NO_TRANSFORM = { kx: 1, ky: 1, tx: 0, ty: 0 };

const matrix = (kx: number, ky: number, tx: number, ty: number): Matrix4 =>
  setTranslate(setScale(identity4, kx, ky), tx, ty);

describe("nextTransformGeneration", () => {
  const plot: ViewportLayout = { left: 40, top: 10, width: 300, height: 200 };
  /** The provider's input for `w` shown in `layout`. */
  const showing = (
    w: ViewportWindow,
    layout: ViewportLayout | null,
    phase?: "idle" | "gesturing",
  ) => ({
    matrix: matrixFromWindow(w, layout ?? plot),
    plot: layout,
    layout,
    phase,
  });
  /** A generation as the gate records it: read back from the matrix. */
  const generatedAt = (w: ViewportWindow, layout = plot) => {
    const m = matrixFromWindow(w, layout);
    return {
      window: windowFromMatrix(m, layout),
      layout,
      transform: { kx: m[0], ky: m[5], tx: m[3], ty: m[7] },
    };
  };
  const generated = generatedAt(window(0.2, 0.7, 0, 1));

  it("waits until the chart has applied a layout", () => {
    expect(nextTransformGeneration(null, showing(window(0, 1), null))).toBe(
      null,
    );
  });

  it("regenerates the first time a layout is known", () => {
    expect(nextTransformGeneration(null, showing(window(0, 1), plot))).toEqual(
      generatedAt(window(0, 1)),
    );
  });

  it("regenerates on a layout change with the same window", () => {
    // Rotation, a parent resize, or a y gutter that changes with new labels:
    // the window is the same, the matrix is not.
    for (const layout of [
      { ...plot, width: 520 },
      { ...plot, left: 64, width: 276 },
      { ...plot, top: 0, height: 210 },
    ]) {
      expect(
        nextTransformGeneration(
          generated,
          showing(window(0.2, 0.7, 0, 1), layout),
        )?.layout,
      ).toBe(layout);
    }
  });

  it("keeps the transform for a small pan in the same layout", () => {
    expect(
      nextTransformGeneration(
        generated,
        showing(window(0.22, 0.72, 0, 1), { ...plot }),
      ),
    ).toBe(null);
  });

  it("regenerates when the axes need new ticks", () => {
    expect(
      nextTransformGeneration(generated, showing(window(0.2, 0.6, 0, 1), plot)),
    ).not.toBe(null);
  });

  it("sends the window the state's matrix shows on the plot it is made for, as this chart's own transform", () => {
    // Two charts on one state. The matrix shows x [0.4, 0.5] and
    // y [0.25, 0.75] on A: kx = 10, tx = 50 · −9 − 10 · 0.4 · 400; ky = 2,
    // ty = 20 · −1 − 2 · 0.25 · 300.
    const A: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
    const B: ViewportLayout = { left: 90, top: 30, width: 500, height: 260 };
    const m = matrix(10, 2, -2050, -170);
    const own = nextTransformGeneration(null, {
      matrix: m,
      plot: A,
      layout: A,
      phase: "idle",
    });
    expect(own?.transform).toEqual({ kx: 10, ky: 2, tx: -2050, ty: -170 });
    const other = nextTransformGeneration(null, {
      matrix: m,
      plot: A,
      layout: B,
      phase: "idle",
    });
    expect(other?.layout).toBe(B);
    expect(other?.window.x[0]).toBeCloseTo(0.4, 12);
    expect(other?.window.x[1]).toBeCloseTo(0.5, 12);
    expect(other?.window.y[0]).toBeCloseTo(0.25, 12);
    expect(other?.window.y[1]).toBeCloseTo(0.75, 12);
    // On B: tx = 90 · −9 − 10 · 0.4 · 500, ty = 30 · −1 − 2 · 0.25 · 260.
    expect(other?.transform.kx).toBeCloseTo(10, 9);
    expect(other?.transform.tx).toBeCloseTo(-2810, 9);
    expect(other?.transform.ky).toBeCloseTo(2, 9);
    expect(other?.transform.ty).toBeCloseTo(-160, 9);
  });

  it("reads the matrix as it is while the state has no plot", () => {
    const m = matrix(2, 1, -150, 0);
    const sent = nextTransformGeneration(null, {
      matrix: m,
      plot: null,
      layout: plot,
    });
    expect(sent?.window).toEqual(windowFromMatrix(m, plot));
    expect(sent?.transform).toEqual({ kx: 2, ky: 1, tx: -150, ty: 0 });
  });

  it("reads a scale that is zero or not finite as 1, as the window does", () => {
    for (const k of [0, Number.NaN, -2]) {
      const m = matrix(k, 1, 0, 0);
      expect(
        nextTransformGeneration(null, { matrix: m, plot, layout: plot }),
      ).toEqual({
        window: windowFromMatrix(m, plot),
        layout: plot,
        transform: { kx: m[0], ky: m[5], tx: m[3], ty: m[7] },
      });
    }
  });
});

describe("nextTransformGeneration at rest", () => {
  const plot: ViewportLayout = { left: 40, top: 10, width: 300, height: 200 };
  const showing = (w: ViewportWindow, phase: "idle" | "gesturing") => ({
    matrix: matrixFromWindow(w, plot),
    plot,
    layout: { ...plot },
    phase,
  });
  const generated = {
    window: windowFromMatrix(matrixFromWindow(window(0.2, 0.7), plot), plot),
    layout: plot,
    transform: NO_TRANSFORM,
  };
  const moved = window(0.22, 0.72, 0, 1);

  // After a gesture, after a settle, and for new bounds or zoom limits that
  // move the view at rest. An animation on the matrix at rest is a settle,
  // so this is no send per frame.
  it("regenerates when the phase is idle and the window moved", () => {
    expect(nextTransformGeneration(generated, showing(moved, "idle"))).not.toBe(
      null,
    );
  });

  it("does not regenerate at idle when the window has not moved", () => {
    expect(
      nextTransformGeneration(
        generated,
        showing(window(0.2, 0.7, 0, 1), "idle"),
      ),
    ).toBe(null);
  });

  it("does not regenerate while gesturing below the thresholds", () => {
    expect(
      nextTransformGeneration(generated, showing(moved, "gesturing")),
    ).toBe(null);
  });

  it("regenerates on a synced chart that did not send the gesture", () => {
    // The phase is the state's, so it ends the gesture for every chart.
    const otherLayout: ViewportLayout = {
      left: 20,
      top: 10,
      width: 320,
      height: 200,
    };
    const before = matrix(2, 1, -100, 0);
    const after = matrix(2, 1, -130, 0);
    const start = nextTransformGeneration(null, {
      matrix: before,
      plot: otherLayout,
      layout: otherLayout,
    });
    expect(
      nextTransformGeneration(start, {
        matrix: after,
        plot: otherLayout,
        layout: otherLayout,
        phase: "gesturing",
      }),
    ).toBe(null);
    expect(
      nextTransformGeneration(start, {
        matrix: after,
        plot: otherLayout,
        layout: otherLayout,
        phase: "idle",
      })?.window,
    ).toEqual(windowFromMatrix(after, otherLayout));
  });
});

describe("nextTransformGeneration tick sets", () => {
  // Mid-gesture in one layout, the gate sends only for a new tick set.
  const layout: ViewportLayout = { left: 0, top: 0, width: 100, height: 100 };
  const needsTickRegeneration = (
    generated: ViewportWindow | null,
    current: ViewportWindow,
  ) =>
    nextTransformGeneration(
      generated && { window: generated, layout, transform: NO_TRANSFORM },
      {
        matrix: matrixFromWindow(current, layout),
        plot: layout,
        layout,
        phase: "gesturing",
      },
    ) !== null;

  it("regenerates without a generated window", () => {
    expect(needsTickRegeneration(null, window(0, 1))).toBe(true);
  });

  it("keeps the tick set while a pan stays within a quarter span", () => {
    // Ticks cover half a span beyond each edge; a new set is made half way
    // there, so the edge never runs out of ticks while React renders it.
    const generated = window(0, 1);
    expect(TICK_COVERAGE).toBe(0.5);
    expect(needsTickRegeneration(generated, window(0, 1))).toBe(false);
    expect(needsTickRegeneration(generated, window(0.25, 1.25))).toBe(false);
    expect(needsTickRegeneration(generated, window(-0.25, 0.75))).toBe(false);
  });

  it("regenerates once the window passes a quarter span", () => {
    expect(needsTickRegeneration(window(0, 1), window(0.26, 1.26))).toBe(true);
    expect(needsTickRegeneration(window(0, 1), window(-0.26, 0.74))).toBe(true);
    expect(needsTickRegeneration(window(0, 1), window(0, 1, 0.3, 1.3))).toBe(
      true,
    );
  });

  it("regenerates when a span changes by more than the tolerance", () => {
    const generated = window(0, 1);
    expect(
      needsTickRegeneration(generated, window(0, 1 + SPAN_TOLERANCE * 0.9)),
    ).toBe(false);
    expect(needsTickRegeneration(generated, window(0, 1.11))).toBe(true);
    expect(needsTickRegeneration(generated, window(0, 0.89))).toBe(true);
    expect(needsTickRegeneration(generated, window(0, 1, 0, 0.5))).toBe(true);
  });

  it("measures coverage and tolerance against the generated span", () => {
    // Zoomed in 4x: the trigger is a quarter of a quarter on either side.
    const generated = window(0.25, 0.5);
    expect(needsTickRegeneration(generated, window(0.31, 0.56))).toBe(false);
    expect(needsTickRegeneration(generated, window(0.32, 0.57))).toBe(true);
    expect(needsTickRegeneration(generated, window(0.19, 0.44))).toBe(false);
    expect(needsTickRegeneration(generated, window(0.18, 0.43))).toBe(true);
  });
});
