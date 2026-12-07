import { scaleLinear, scaleLog } from "d3-scale";
import { describe, expect, it } from "vitest";
import type { Matrix4 } from "react-native-skia";
import { setScale, setTranslate, identity4 } from "../../../utils/transform";
import { getCoveredTicks, projectAxisPosition } from "./axisTransform";
import { makeScale } from "../scales/makeScale";
import { getPlotWindow } from "./plotWindow";
import { scaleTicks } from "./tickGenerator";

const matrix = (kx: number, ky: number, tx: number, ty: number): Matrix4 =>
  setTranslate(setScale(identity4, kx, ky), tx, ty);

describe("projectAxisPosition", () => {
  it("moves a position rendered under one transform to another", () => {
    // Base position 100 rendered at 2x + 10 = 210; now 3x - 40 = 260.
    const generated = { kx: 2, ky: 1, tx: 10, ty: 0 };
    expect(projectAxisPosition(210, "x", generated, matrix(3, 1, -40, 0))).toBe(
      260,
    );
  });

  it("leaves a position alone under the same transform", () => {
    const generated = { kx: 1.5, ky: 2, tx: -20, ty: 30 };
    expect(
      projectAxisPosition(80, "y", generated, matrix(1.5, 2, -20, 30)),
    ).toBeCloseTo(80, 12);
  });

  it("reads a zero or non-finite scale as 1", () => {
    const generated = { kx: 0, ky: Number.NaN, tx: 0, ty: 0 };
    expect(projectAxisPosition(50, "x", generated, matrix(1, 1, 5, 0))).toBe(
      55,
    );
    expect(projectAxisPosition(50, "y", generated, matrix(1, 0, 0, -5))).toBe(
      45,
    );
  });
});

describe("getCoveredTicks", () => {
  it("adds ticks with the visible step on both sides", () => {
    const scale = scaleLinear([10, 20], [0, 100]);
    const visible = scale.ticks(5);
    const step = visible[1]! - visible[0]!;
    const covered = getCoveredTicks(scale, 5);
    for (const tick of visible) expect(covered).toContain(tick);
    covered.slice(1).forEach((tick, i) => {
      expect(tick - covered[i]!).toBeCloseTo(step, 12);
    });
    // Half a span (5) beyond each edge, to within a step.
    expect(covered[0]).toBeGreaterThanOrEqual(5);
    expect(covered[0]).toBeLessThanOrEqual(5 + step);
    expect(covered.at(-1)).toBeLessThanOrEqual(25);
    expect(covered.at(-1)).toBeGreaterThanOrEqual(25 - step);
  });

  it("covers half a span beyond each edge for a reversed range", () => {
    const scale = scaleLinear([0, 100], [300, 0]);
    const covered = getCoveredTicks(scale, 4);
    // Step 20 over [-50, 150].
    expect(covered[0]).toBe(-40);
    expect(covered.at(-1)).toBe(140);
  });

  // At identity on top of a static viewport, the in-plot ticks are the
  // ticks of the visible window, not of the full domain.
  it("covers from the plot extent under a static viewport", () => {
    const plot: [number, number] = [18, 300];
    const scale = makeScale({
      inputBounds: [0, 100],
      outputBounds: plot,
      viewport: [20, 30],
    });
    const covered = getCoveredTicks(scale, 5, scaleTicks, plot);
    const inPlot = covered.filter(
      (tick) => scale(tick) >= plot[0] - 1e-6 && scale(tick) <= plot[1] + 1e-6,
    );
    expect(inPlot).toEqual(scaleTicks(scale, getPlotWindow(scale, plot)!, 5));
    // Half a visible span (5) either side, at the visible step (2).
    expect(covered[0]).toBe(16);
    expect(covered.at(-1)).toBe(34);
  });

  it("shifts log scales in range space", () => {
    const scale = scaleLog([10, 1000], [0, 100]);
    const covered = getCoveredTicks(scale, 3);
    // Half a span either side in range space is [1, 10000] in data. Each
    // window is thinned by its own format: [1, 100] keeps 10, 100.
    expect(covered[0]).toBeGreaterThanOrEqual(1);
    expect(covered[0]).toBeLessThanOrEqual(10);
    expect(covered.at(-1)).toBeLessThanOrEqual(10000);
    expect(covered.at(-1)).toBeGreaterThan(1000);
    for (const tick of scaleTicks(scale, scale.domain(), 3)) {
      expect(covered).toContain(tick);
    }
  });
});
