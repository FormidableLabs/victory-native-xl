import { curveMonotoneX, line } from "d3-shape";
import { Skia } from "react-native-skia";
import { describe, expect, it } from "vitest";
import {
  buildAreaPath,
  buildLinePath,
} from "../../src/cartesian/utils/marks/chartPaths";
import { interpolatePath } from "../../src/shared/animation/interpolatePath";

const makeLinePath = (start: number) =>
  Skia.PathBuilder.Make()
    .moveTo(start, start)
    .lineTo(start + 10, start + 10)
    .build();

describe("interpolatePath", () => {
  it("interpolates from the current path to the target path", () => {
    const from = makeLinePath(0);
    const to = makeLinePath(100);

    expect(interpolatePath(from, to, 0)?.toSVGString()).toBe("M0 0L10 10");
    expect(interpolatePath(from, to, 0.25)?.toSVGString()).toBe("M25 25L35 35");
    expect(interpolatePath(from, to, 0.75)?.toSVGString()).toBe("M75 75L85 85");
    expect(interpolatePath(from, to, 1)?.toSVGString()).toBe(
      "M100 100L110 110",
    );
  });
});

describe("monotoneX line paths", () => {
  // Data from #511: the second set repeats its first point.
  const before: [number, number][] = [
    [0, 659],
    [0, 647],
    [2, 733],
    [7, 802],
    [8, 863],
  ];
  const after: [number, number][] = [
    [0, 647],
    [0, 647],
    [4, 733],
    [7, 82],
    [10, 863],
  ];
  const makePath = (points: [number, number][]) =>
    buildLinePath(
      points.map(([x, y]) => ({ x, y })),
      { curveType: "monotoneX" },
    );
  const makeD3Path = (points: [number, number][]) =>
    Skia.Path.MakeFromSVGString(line().curve(curveMonotoneX)(points) ?? "")!;

  it("stays interpolatable when a data change repeats a point (#511)", () => {
    expect(makePath(before).isInterpolatable(makePath(after))).toBe(true);
  });

  it.each<[string, [number, number][], [number, number][]]>([
    [
      "two points become equal",
      [
        [10, 30],
        [10, 30],
      ],
      [
        [10, 30],
        [60, 80],
      ],
    ],
    [
      "the first of three points repeats",
      [
        [10, 30],
        [10, 30],
        [60, 80],
      ],
      [
        [10, 30],
        [40, 90],
        [60, 80],
      ],
    ],
  ])("stays interpolatable when %s", (_, from, to) => {
    const toPoints = (points: [number, number][]) =>
      points.map(([x, y]) => ({ x, y }));
    const options = { curveType: "monotoneX" } as const;
    expect(
      buildLinePath(toPoints(from), options).isInterpolatable(
        buildLinePath(toPoints(to), options),
      ),
    ).toBe(true);
    expect(
      buildAreaPath(toPoints(from), 200, options).isInterpolatable(
        buildAreaPath(toPoints(to), 200, options),
      ),
    ).toBe(true);
  });

  it("documents why d3's monotoneX alone snaps", () => {
    expect(makeD3Path(before).isInterpolatable(makeD3Path(after))).toBe(false);
  });
});
