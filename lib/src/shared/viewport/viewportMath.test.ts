import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { ZoomTransform, zoom } from "d3-zoom";
import type { Matrix4 } from "react-native-skia";
import { identity4 } from "../../utils/transform";
import {
  clampSpan,
  constrain,
  IDENTITY_WINDOW,
  matrixFromWindow,
  matrixOnPlot,
  panStep,
  sameViewportMatrix,
  UNCONSTRAINED,
  type ViewportAxisConstraint,
  type ViewportLayout,
  type ViewportSpan,
  type ViewportWindow,
  windowFromMatrix,
  windowFromTransform,
  zoomStep,
} from "./viewportMath";

const SEED = 20261023;
const PLOT: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
const BOTH = { x: true, y: true };

const layoutArb = fc.record({
  left: fc.double({ min: 0, max: 200, noNaN: true }),
  top: fc.double({ min: 0, max: 200, noNaN: true }),
  width: fc.double({ min: 10, max: 2000, noNaN: true }),
  height: fc.double({ min: 10, max: 2000, noNaN: true }),
});

const spanArb = fc
  .tuple(
    fc.double({ min: -5, max: 5, noNaN: true }),
    fc.double({ min: 1e-3, max: 10, noNaN: true }),
  )
  .map(([start, length]): ViewportSpan => [start, start + length]);

const windowArb = fc.record({ x: spanArb, y: spanArb });

/** Where the base-plot fraction `f` lands on the canvas under `window`. */
const screenX = (window: ViewportWindow, layout: ViewportLayout, f: number) => {
  const m = matrixFromWindow(window, layout);
  return m[0] * (layout.left + f * layout.width) + m[3];
};
const screenY = (window: ViewportWindow, layout: ViewportLayout, f: number) => {
  const m = matrixFromWindow(window, layout);
  return m[5] * (layout.top + f * layout.height) + m[7];
};

/** The base-plot fraction under the canvas point `x`. */
const contentX = (window: ViewportWindow, layout: ViewportLayout, x: number) =>
  window.x[0] +
  ((x - layout.left) / layout.width) * (window.x[1] - window.x[0]);

const expectWindowClose = (
  actual: ViewportWindow,
  expected: ViewportWindow,
  digits = 9,
) => {
  expect(actual.x[0]).toBeCloseTo(expected.x[0], digits);
  expect(actual.x[1]).toBeCloseTo(expected.x[1], digits);
  expect(actual.y[0]).toBeCloseTo(expected.y[0], digits);
  expect(actual.y[1]).toBeCloseTo(expected.y[1], digits);
};

const axis = (
  bounds: ViewportSpan | null,
  minSpan = 0,
  maxSpan = Infinity,
): ViewportAxisConstraint => ({ bounds, minSpan, maxSpan });

describe("matrixFromWindow", () => {
  it("maps the identity window to the identity matrix", () => {
    expect(matrixFromWindow(IDENTITY_WINDOW, PLOT)).toEqual(identity4);
  });

  it("shows the window's start at the plot's left and top edges", () => {
    const window: ViewportWindow = { x: [0.25, 0.75], y: [-0.5, 1.5] };
    expect(screenX(window, PLOT, 0.25)).toBeCloseTo(PLOT.left, 9);
    expect(screenX(window, PLOT, 0.75)).toBeCloseTo(PLOT.left + PLOT.width, 9);
    expect(screenY(window, PLOT, -0.5)).toBeCloseTo(PLOT.top, 9);
    expect(screenY(window, PLOT, 1.5)).toBeCloseTo(PLOT.top + PLOT.height, 9);
  });

  it("sets only the scale and translation slots", () => {
    const m = matrixFromWindow({ x: [0.1, 0.3], y: [0.2, 0.9] }, PLOT);
    [1, 2, 4, 6, 8, 9, 11, 12, 13, 14].forEach((i) => expect(m[i]).toBe(0));
    expect(m[10]).toBe(1);
    expect(m[15]).toBe(1);
  });
});

describe("windowFromMatrix", () => {
  it("round-trips any window through the matrix", () => {
    fc.assert(
      fc.property(windowArb, layoutArb, (window, layout) => {
        expectWindowClose(
          windowFromMatrix(matrixFromWindow(window, layout), layout),
          window,
        );
      }),
      { seed: SEED },
    );
  });

  it("reads today's scale about the canvas origin as a window", () => {
    expectWindowClose(windowFromTransform(2, 1, 0, 0, PLOT), {
      x: [-0.0625, 0.4375],
      y: [0, 1],
    });
  });

  it.each([0, -2, Number.NaN, Infinity, -Infinity])(
    "reads a scale of %s as 1, like createSafeZoomTransform",
    (k) => {
      const window = windowFromTransform(k, k, 0, 0, PLOT);
      expectWindowClose(window, IDENTITY_WINDOW);
    },
  );

  it("reads a translation that is not finite as 0", () => {
    expectWindowClose(
      windowFromTransform(1, 1, Number.NaN, Infinity, PLOT),
      IDENTITY_WINDOW,
    );
  });
});

describe("panStep", () => {
  it("moves every content point by exactly the delta", () => {
    fc.assert(
      fc.property(
        windowArb,
        layoutArb,
        fc.double({ min: -500, max: 500, noNaN: true }),
        fc.double({ min: -500, max: 500, noNaN: true }),
        fc.double({ min: -2, max: 3, noNaN: true }),
        (window, layout, dx, dy, f) => {
          const next = panStep(window, dx, dy, layout, BOTH);
          const tol = 1e-6 * (1 + Math.abs(screenX(window, layout, f)));
          expect(
            Math.abs(
              screenX(next, layout, f) - screenX(window, layout, f) - dx,
            ),
          ).toBeLessThan(tol);
          const tolY = 1e-6 * (1 + Math.abs(screenY(window, layout, f)));
          expect(
            Math.abs(
              screenY(next, layout, f) - screenY(window, layout, f) - dy,
            ),
          ).toBeLessThan(tolY);
        },
      ),
      { seed: SEED },
    );
  });

  it("leaves disabled dimensions alone", () => {
    const next = panStep(IDENTITY_WINDOW, 100, 60, PLOT, { x: true, y: false });
    expect(next.x).toEqual([-0.25, 0.75]);
    expect(next.y).toBe(IDENTITY_WINDOW.y);
  });

  it("returns the same spans for a zero or non-finite delta", () => {
    const next = panStep(IDENTITY_WINDOW, 0, Number.NaN, PLOT, BOTH);
    expect(next.x).toBe(IDENTITY_WINDOW.x);
    expect(next.y).toBe(IDENTITY_WINDOW.y);
  });
});

describe("zoomStep", () => {
  it("keeps the content under the focal point", () => {
    fc.assert(
      fc.property(
        windowArb,
        layoutArb,
        fc.double({ min: 0.05, max: 20, noNaN: true }),
        fc.double({ min: -100, max: 2500, noNaN: true }),
        (window, layout, factor, focalX) => {
          const next = zoomStep(
            window,
            factor,
            focalX,
            layout.top,
            layout,
            BOTH,
            UNCONSTRAINED,
          );
          const before = contentX(window, layout, focalX);
          const after = contentX(next, layout, focalX);
          expect(Math.abs(after - before)).toBeLessThan(
            1e-9 * (1 + Math.abs(before)),
          );
          expect(next.x[1] - next.x[0]).toBeCloseTo(
            (window.x[1] - window.x[0]) / factor,
            9,
          );
        },
      ),
      { seed: SEED },
    );
  });

  it("zooms 2x about the plot centre", () => {
    expect(
      zoomStep(IDENTITY_WINDOW, 2, 250, 170, PLOT, BOTH, UNCONSTRAINED),
    ).toEqual({ x: [0.25, 0.75], y: [0.25, 0.75] });
  });

  it("clamps the span before applying it, so the pivot holds", () => {
    const next = zoomStep(IDENTITY_WINDOW, 8, 250, 170, PLOT, BOTH, {
      x: axis(null, 0.25),
      y: axis(null),
    });
    expectWindowClose(next, { x: [0.375, 0.625], y: [0.4375, 0.5625] });
  });

  it("does nothing at a span limit", () => {
    const window: ViewportWindow = { x: [0.2, 0.45], y: [0, 1] };
    const next = zoomStep(
      window,
      2,
      100,
      170,
      PLOT,
      { x: true, y: false },
      {
        x: axis(null, 0.25),
        y: axis(null),
      },
    );
    expect(next.x).toBe(window.x);
  });

  it.each([1, 0, -1, Number.NaN, Infinity])(
    "ignores a factor of %s",
    (factor) => {
      expect(
        zoomStep(IDENTITY_WINDOW, factor, 250, 170, PLOT, BOTH, UNCONSTRAINED),
      ).toBe(IDENTITY_WINDOW);
    },
  );

  it("leaves disabled dimensions alone", () => {
    const next = zoomStep(
      IDENTITY_WINDOW,
      2,
      250,
      170,
      PLOT,
      { x: true, y: false },
      UNCONSTRAINED,
    );
    expect(next.x).toEqual([0.25, 0.75]);
    expect(next.y).toBe(IDENTITY_WINDOW.y);
  });
});

describe("clampSpan", () => {
  it("limits a span to [minSpan, maxSpan]", () => {
    expect(clampSpan(0.1, axis(null, 0.25, 2))).toBe(0.25);
    expect(clampSpan(3, axis(null, 0.25, 2))).toBe(2);
    expect(clampSpan(1, axis(null, 0.25, 2))).toBe(1);
    expect(clampSpan(1e9, axis(null))).toBe(1e9);
  });
});

describe("constrain", () => {
  const constraintArb = fc
    .record({
      bounded: fc.boolean(),
      b0: fc.double({ min: -2, max: 2, noNaN: true }),
      bLength: fc.double({ min: 0.01, max: 4, noNaN: true }),
      minSpan: fc.oneof(
        fc.constant(0),
        fc.double({ min: 0.01, max: 1, noNaN: true }),
      ),
      maxExtra: fc.oneof(
        fc.constant(Infinity),
        fc.double({ min: 0, max: 5, noNaN: true }),
      ),
    })
    .map(({ bounded, b0, bLength, minSpan, maxExtra }) =>
      axis(bounded ? [b0, b0 + bLength] : null, minSpan, minSpan + maxExtra),
    );
  const constraintsArb = fc.record({ x: constraintArb, y: constraintArb });

  it("is idempotent", () => {
    fc.assert(
      fc.property(windowArb, constraintsArb, (window, constraints) => {
        const once = constrain(window, constraints);
        expectWindowClose(constrain(once, constraints), once);
      }),
      { seed: SEED },
    );
  });

  it("returns a window that satisfies the constraints", () => {
    fc.assert(
      fc.property(windowArb, constraintsArb, (window, constraints) => {
        const result = constrain(window, constraints);
        for (const key of ["x", "y"] as const) {
          const c = constraints[key];
          const [x0, x1] = result[key];
          const length = x1 - x0;
          expect(length).toBeGreaterThanOrEqual(c.minSpan - 1e-9);
          expect(length).toBeLessThanOrEqual(c.maxSpan + 1e-9);
          if (c.bounds) {
            const [b0, b1] = c.bounds;
            if (length >= b1 - b0) {
              expect((x0 + x1) / 2).toBeCloseTo((b0 + b1) / 2, 9);
            } else {
              expect(x0).toBeGreaterThanOrEqual(b0 - 1e-9);
              expect(x1).toBeLessThanOrEqual(b1 + 1e-9);
            }
          }
        }
      }),
      { seed: SEED },
    );
  });

  it("matches d3-zoom's default constrain for pan bounds", () => {
    // d3 clamps a transform against a translate extent: it centres content
    // smaller than the viewport and otherwise clamps each edge. In fractions
    // the viewport is [0, 1] on screen and the content coordinates are base
    // fractions, so the transform is k = 1 / span, x = -k * x0.
    const d3Constrain = zoom().constrain();
    fc.assert(
      fc.property(
        spanArb,
        fc.double({ min: -2, max: 2, noNaN: true }),
        fc.double({ min: 0.01, max: 4, noNaN: true }),
        (span, b0, bLength) => {
          const bounds: ViewportSpan = [b0, b0 + bLength];
          const k = 1 / (span[1] - span[0]);
          const transform = d3Constrain(
            new ZoomTransform(k, -k * span[0], 0),
            [
              [0, 0],
              [1, 1],
            ],
            [
              [bounds[0], -Infinity],
              [bounds[1], Infinity],
            ],
          );
          const result = constrain(
            { x: span, y: [0, 1] },
            { x: axis(bounds), y: axis(null) },
          );
          expect(result.x[0]).toBeCloseTo(transform.invertX(0), 9);
          expect(result.x[1]).toBeCloseTo(transform.invertX(1), 9);
        },
      ),
      { seed: SEED },
    );
  });

  it("clamps the span about the window centre", () => {
    const result = constrain(
      { x: [0.4, 0.6], y: [0, 1] },
      { x: axis(null, 0.5), y: axis(null) },
    );
    expectWindowClose(result, { x: [0.25, 0.75], y: [0, 1] });
  });

  it("returns the same window when nothing needs constraining", () => {
    const window: ViewportWindow = { x: [0.2, 0.7], y: [0, 1] };
    expect(constrain(window, { x: axis([0, 1], 0.1, 2), y: axis(null) })).toBe(
      window,
    );
  });

  it("centres a window larger than its bounds on them", () => {
    expectWindowClose(
      constrain({ x: [-1, 1], y: [0, 1] }, { x: axis([0, 1]), y: axis(null) }),
      { x: [-0.5, 1.5], y: [0, 1] },
    );
  });
});

describe("matrixOnPlot", () => {
  const A: ViewportLayout = { left: 50, top: 20, width: 400, height: 300 };
  const B: ViewportLayout = { left: 90, top: 30, width: 500, height: 260 };
  const UNMEASURED: ViewportLayout = { left: 0, top: 0, width: 0, height: 0 };
  // Window x [0.4, 0.5], y [0.25, 0.75] on A, written out by hand:
  // kx = 10, tx = 50 · (1 − 10) − 10 · 0.4 · 400; ky = 2,
  // ty = 20 · (1 − 2) − 2 · 0.25 · 300.
  const onA: Matrix4 = [10, 0, 0, -2050, 0, 2, 0, -170, 0, 0, 1, 0, 0, 0, 0, 1];

  it("returns the same matrix object when a plot is missing, unmeasured or equal", () => {
    expect(matrixOnPlot(onA, null, B)).toBe(onA);
    expect(matrixOnPlot(onA, A, null)).toBe(onA);
    expect(matrixOnPlot(onA, UNMEASURED, B)).toBe(onA);
    expect(matrixOnPlot(onA, A, UNMEASURED)).toBe(onA);
    expect(matrixOnPlot(onA, A, { ...A })).toBe(onA);
  });

  it("shows on the other plot the window the matrix shows on its own", () => {
    const onB = matrixOnPlot(onA, A, B);
    // The same by hand on B: tx = 90 · (1 − 10) − 10 · 0.4 · 500,
    // ty = 30 · (1 − 2) − 2 · 0.25 · 260.
    expect(onB[0]).toBeCloseTo(10, 9);
    expect(onB[3]).toBeCloseTo(-2810, 9);
    expect(onB[5]).toBeCloseTo(2, 9);
    expect(onB[7]).toBeCloseTo(-160, 9);
    const shown = windowFromMatrix(onB, B);
    const source = windowFromMatrix(onA, A);
    for (const key of ["x", "y"] as const) {
      expect(Math.abs(shown[key][0] - source[key][0])).toBeLessThan(1e-9);
      expect(Math.abs(shown[key][1] - source[key][1])).toBeLessThan(1e-9);
    }
  });

  it("comes back to the first matrix through the other plot", () => {
    const back = matrixOnPlot(matrixOnPlot(onA, A, B), B, A);
    expect(sameViewportMatrix(back, onA, A)).toBe(true);
  });
});
