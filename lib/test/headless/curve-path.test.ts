import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SkPath } from "react-native-skia";
import type { PointsArray } from "victory-native";
import { Area, Line, StackedArea } from "victory-native";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// Lines and areas draw each run of points between gaps as its own piece. A
// run with a non-finite coordinate is left out, and the other runs still draw.

const drawn = vi.hoisted((): { paths: SkPath[] } => ({ paths: [] }));

vi.mock("../../src/cartesian/components/MarkPath", () => ({
  MarkPath: (props: { path: SkPath }) => {
    drawn.paths.push(props.path);
    return null;
  },
}));

const DATA = [
  { x: 0, y: 10 },
  { x: 1, y: 30 },
];
const Y_KEYS: "y"[] = ["y"];

const point = (x: number, y: number | null) => ({
  x,
  xValue: x,
  y,
  yValue: y,
});
// A run with a NaN, a gap, then a finite run.
const WITH_NAN: PointsArray = [
  point(0, 50),
  point(20, Number.NaN),
  point(40, 60),
  point(60, null),
  point(80, 70),
  point(100, 90),
];
const FINITE_RUN: PointsArray = [
  point(60, null),
  point(80, 70),
  point(100, 90),
];

type Mark = "Line" | "Area" | "StackedArea";

const mark = (
  name: Mark,
  points: PointsArray,
  connectMissingData?: boolean,
) => {
  if (name === "Line") return createElement(Line, { points });
  if (name === "Area") return createElement(Area, { points, y0: 200 });
  return createElement(StackedArea, {
    points: [points],
    y0: 200,
    connectMissingData,
  });
};

const drawPath = async (
  name: Mark,
  points: PointsArray,
  connectMissingData?: boolean,
) => {
  drawn.paths = [];
  const mounted = await mountHeadless(
    verticalChart({
      data: DATA,
      xKey: "x",
      yKeys: Y_KEYS,
      explicitSize: { width: 200, height: 200 },
      headless: true,
      children: () => mark(name, points, connectMissingData),
    }),
  );
  const path = drawn.paths[drawn.paths.length - 1]!;
  await mounted.unmount();
  return path.toSVGString();
};

afterEach(() => {
  drawn.paths = [];
});

describe.each<Mark>(["Line", "Area", "StackedArea"])("%s", (name) => {
  it("leaves out a run with a NaN and draws the other runs", async () => {
    const withNaN = await drawPath(name, WITH_NAN);
    const finiteOnly = await drawPath(name, FINITE_RUN);

    expect(withNaN).not.toMatch(/nan/i);
    expect(finiteOnly).not.toBe("");
    expect(withNaN).toBe(finiteOnly);
  });
});

describe("StackedArea", () => {
  it("draws a layer longer than the engine's argument limit", async () => {
    const long: PointsArray = Array.from({ length: 200_000 }, (_, i) =>
      point(i / 1000, 100 + (i % 7)),
    );

    expect(await drawPath("StackedArea", long)).toMatch(/^M0 /);
  });

  it("connectMissingData draws one area across an inner gap", async () => {
    const gap: PointsArray = [point(0, 150), point(50, null), point(100, 130)];

    expect(await drawPath("StackedArea", gap, true)).toBe(
      "M0 150L50 140L100 130L100 200L50 200L0 200L0 150Z",
    );
  });
});
