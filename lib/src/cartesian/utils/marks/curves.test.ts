import { area, curveMonotoneX, line } from "d3-shape";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CURVE_TYPES, REFERENCE_CURVES } from "../../../../test/utils/d3Curves";
import {
  AREA_BOTTOM,
  AREA_TOP,
  LINE,
  drawCurve,
  type CurveType,
  type PathSink,
} from "./curves";

type Command = [string, ...number[]];
type Point = [number, number];

/**
 * Records the commands a port issues.
 */
const makeSink = (commands: Command[]): PathSink => ({
  moveTo: (...args) => commands.push(["M", ...args]),
  lineTo: (...args) => commands.push(["L", ...args]),
  cubicTo: (...args) => commands.push(["C", ...args]),
  close: () => commands.push(["Z"]),
});

/**
 * Records the commands d3-shape issues when it draws into a canvas context.
 */
const makeContext = (commands: Command[]) => {
  const context: Pick<
    CanvasRenderingContext2D,
    "moveTo" | "lineTo" | "bezierCurveTo" | "closePath"
  > = {
    moveTo: (...args: number[]) => {
      commands.push(["M", ...args]);
    },
    lineTo: (...args: number[]) => {
      commands.push(["L", ...args]);
    },
    bezierCurveTo: (...args: number[]) => {
      commands.push(["C", ...args]);
    },
    closePath: () => {
      commands.push(["Z"]);
    },
  };
  // d3-shape types a line's context as a whole canvas context, but its
  // curves call only these four path methods.
  return context as CanvasRenderingContext2D;
};

/** A command's numbers. */
const valuesOf = ([, ...values]: Command) => values;

/** The point a command ends at: its last two numbers. */
const endOf = (command: Command): [number, number] => {
  const [x = NaN, y = NaN] = valuesOf(command).slice(-2);
  return [x, y];
};

const portedLine = (curveType: CurveType, points: Point[]) => {
  const commands: Command[] = [];
  drawCurve(
    makeSink(commands),
    curveType,
    points.map(([x]) => x),
    points.map(([, y]) => y),
    LINE,
  );
  return commands;
};

const d3Line = (curveType: CurveType, points: Point[]) => {
  const commands: Command[] = [];
  line().curve(REFERENCE_CURVES[curveType]).context(makeContext(commands))(
    points,
  );
  return commands;
};

const portedArea = (
  curveType: CurveType,
  points: Point[],
  baseline: (index: number) => number,
) => {
  const commands: Command[] = [];
  const sink = makeSink(commands);
  const reversed = points.map((point, i) => [point[0], baseline(i)]).reverse();
  drawCurve(
    sink,
    curveType,
    points.map(([x]) => x),
    points.map(([, y]) => y),
    AREA_TOP,
  );
  drawCurve(
    sink,
    curveType,
    reversed.map(([x]) => x!),
    reversed.map(([, y]) => y!),
    AREA_BOTTOM,
  );
  return commands;
};

const d3Area = (
  curveType: CurveType,
  points: Point[],
  baseline: (index: number) => number,
) => {
  const commands: Command[] = [];
  area()
    .y0((_, i) => baseline(i))
    .curve(REFERENCE_CURVES[curveType])
    .context(makeContext(commands))(points);
  return commands;
};

// Deterministic pseudo random numbers, so failures are reproducible.
const makeRandom = (seed: number) => () =>
  (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

const randomPoints = (count: number, seed: number): Point[] => {
  const random = makeRandom(seed);
  return Array.from({ length: count }, (_, i) => [
    16 + (i * 360) / Math.max(1, count - 1) + random(),
    20 + random() * 180,
  ]);
};

const DATASETS: Record<string, Point[]> = {
  "1 point": randomPoints(1, 1),
  "2 points": randomPoints(2, 2),
  "3 points": randomPoints(3, 3),
  "4 points": randomPoints(4, 4),
  "5 points": randomPoints(5, 5),
  "12 points": randomPoints(12, 12),
  "250 points": randomPoints(250, 250),
  "a flat line": randomPoints(6, 6).map(([x]) => [x, 80]),
  "integer coordinates": [
    [0, 10],
    [10, 40],
    [20, 5],
    [30, 30],
    [40, 30],
  ],
  "every point repeated": randomPoints(5, 7).flatMap((point) => [point, point]),
  "the same point three times": [
    [50, 50],
    [50, 50],
    [50, 50],
  ],
  "a repeated first point": [
    [10, 30],
    [10, 30],
    [40, 90],
    [90, 10],
  ],
  "a repeated last point": [
    [10, 30],
    [40, 90],
    [90, 10],
    [90, 10],
  ],
  "vertical segments": [
    [10, 30],
    [50, 60],
    [50, 120],
    [50, 20],
    [90, 10],
  ],
  "x going backwards": randomPoints(8, 8).reverse(),
  "x going back and forth": [
    [10, 10],
    [60, 80],
    [30, 40],
    [90, 20],
    [20, 70],
  ],
  "negative and large coordinates": [
    [-1e6, 3.5],
    [-12.25, -8e5],
    [0, 0],
    [1e-9, 1e9],
    [7e5, -0.125],
  ],
};

const flatBaseline = () => 220;
// Stands in for the per point baseline of a stacked area.
const slantedBaseline = (index: number) => 220 - index * 1.5;

describe("the curves ported from d3-shape", () => {
  describe.each(CURVE_TYPES)("%s", (curveType) => {
    it("draws nothing without points", () => {
      expect(portedLine(curveType, [])).toEqual([]);
      expect(portedArea(curveType, [], flatBaseline)).toEqual([]);
    });

    // `toEqual` compares numbers with `Object.is`: the coordinates have to
    // be exactly those d3-shape computes, down to the sign of zero.
    it.each(Object.keys(DATASETS))("draws the same line for %s", (name) => {
      const points = DATASETS[name]!;
      const commands = portedLine(curveType, points);

      expect(commands.length).toBeGreaterThan(0);
      expect(commands).toEqual(d3Line(curveType, points));
    });

    it.each(Object.keys(DATASETS))(
      "draws the same area over a flat baseline for %s",
      (name) => {
        const points = DATASETS[name]!;

        expect(portedArea(curveType, points, flatBaseline)).toEqual(
          d3Area(curveType, points, flatBaseline),
        );
      },
    );

    it.each(Object.keys(DATASETS))(
      "draws the same area over a per point baseline for %s",
      (name) => {
        const points = DATASETS[name]!;

        expect(portedArea(curveType, points, slantedBaseline)).toEqual(
          d3Area(curveType, points, slantedBaseline),
        );
      },
    );
  });

  it("draws an unknown curve type as a linear one", () => {
    const points = DATASETS["5 points"]!;
    // @ts-expect-error an unknown curve type, as untyped JavaScript can pass
    const commands = portedLine("unknown", points);

    expect(commands).toEqual(d3Line("linear", points));
  });
});

const isZeroLength = (command: Command, previous: Command | undefined) => {
  if (command[0] !== "C" || !previous) return false;
  const [x, y] = previous.slice(-2);
  return command
    .slice(1)
    .every((value, index) => value === (index % 2 ? y : x));
};

const coordinate = fc.integer({ min: 0, max: 400 });
const point = fc.tuple(coordinate, coordinate);
const withoutRepeats = (points: Point[]) =>
  points.every(
    ([x, y], index) =>
      index === 0 || x !== points[index - 1]![0] || y !== points[index - 1]![1],
  );

const d3MonotoneX = (points: Point[]) => {
  const commands: Command[] = [];
  line().curve(curveMonotoneX).context(makeContext(commands))(points);
  return commands;
};

/** How many times the first point repeats right after itself. */
const leadingRepeats = (points: Point[]) => {
  let count = 0;
  while (
    count + 1 < points.length &&
    points[count + 1]![0] === points[0]![0] &&
    points[count + 1]![1] === points[0]![1]
  ) {
    count++;
  }
  return count;
};

/** The point at `t` on the cubic with these 8 coordinates (Bernstein form). */
const cubicAt = (cubic: number[], t: number) => {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [0, 1].map((axis) =>
    w.reduce((sum, weight, i) => sum + weight * cubic[2 * i + axis]!, 0),
  );
};

describe("monotoneX with repeated points (#511)", () => {
  it("keeps one segment per point when a point repeats", () => {
    const before: Point[] = [
      [0, 659],
      [0, 647],
      [2, 733],
      [7, 802],
      [8, 863],
    ];
    const after: Point[] = [
      [0, 647],
      [0, 647],
      [4, 733],
      [7, 82],
      [10, 863],
    ];
    const commands = (points: Point[]) =>
      portedLine("monotoneX", points).map(([command]) => command);

    expect(commands(before)).toEqual(["M", "C", "C", "C", "C"]);
    expect(commands(after)).toEqual(commands(before));
  });

  it("matches d3's monotoneX exactly when no point repeats", () => {
    fc.assert(
      fc.property(
        fc.array(point, { minLength: 1, maxLength: 20 }).filter(withoutRepeats),
        (points) => {
          expect(portedLine("monotoneX", points)).toEqual(d3MonotoneX(points));
        },
      ),
    );
  });

  it.each<[string, Point[], string[]]>([
    [
      "two equal points",
      [
        [3, 5],
        [3, 5],
      ],
      ["M", "L"],
    ],
    [
      "a repeat of the second of two points",
      [
        [0, 0],
        [9, 6],
        [9, 6],
      ],
      ["M", "C", "C"],
    ],
    [
      "a repeat of the first of two points",
      [
        [0, 0],
        [0, 0],
        [9, 6],
      ],
      ["M", "C", "C"],
    ],
    [
      "three equal points",
      [
        [3, 5],
        [3, 5],
        [3, 5],
      ],
      ["M", "C", "C"],
    ],
    [
      "a repeat of the first of three points",
      [
        [0, 0],
        [0, 0],
        [9, 6],
        [12, 2],
      ],
      ["M", "C", "C", "C"],
    ],
  ])(
    "draws %s with the commands of as many distinct points",
    (_, points, expected) => {
      const distinct = points.map((_point, index): Point => [index, index]);
      const commands = (curve: Command[]) => curve.map(([command]) => command);

      expect(commands(d3MonotoneX(distinct))).toEqual(expected);
      expect(commands(portedLine("monotoneX", points))).toEqual(expected);
    },
  );

  it.each<[string, Point[]]>([
    [
      "a line",
      [
        [0, 0],
        [0, 0],
        [9, 6],
      ],
    ],
    [
      "a curve",
      [
        [0, 0],
        [0, 0],
        [0, 0],
        [9, 6],
        [12, 2],
      ],
    ],
  ])(
    "starts %s whose first point repeats with a segment of some length",
    (_, points) => {
      // Skia strokes a zero-length first segment with its cap and join
      // pointing the wrong way.
      const commands = portedLine("monotoneX", points);
      expect(isZeroLength(commands[1]!, commands[0])).toBe(false);
    },
  );

  it("draws one segment per point, in order, with the commands of as many distinct points", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(point, fc.integer({ min: 0, max: 2 })), {
          minLength: 1,
          maxLength: 15,
        }),
        (runs) => {
          // Each run is a point followed by up to two exact repeats.
          const points = runs.flatMap(([value, repeats]) =>
            Array.from({ length: repeats + 1 }, () => value),
          );
          const distinct = points.map((_point, index): Point => [index, index]);
          const commands = portedLine("monotoneX", points);
          const verbs = (curve: Command[]) => curve.map(([command]) => command);

          // The same commands as d3 draws for as many distinct points, so
          // two data sets of one length can be interpolated.
          expect(verbs(commands)).toEqual(verbs(d3MonotoneX(distinct)));
          // Command i ends at point i: each repeat sits right after the
          // segment that ends at its point. Repeats of the first point split
          // the first segment instead (the next test).
          const split = points.some(
            ([x, y]) => x !== points[0]![0] || y !== points[0]![1],
          )
            ? leadingRepeats(points)
            : 0;
          commands.forEach((command, index) => {
            if (command[0] === "Z" || (index >= 1 && index <= split)) return;
            expect(command.slice(-2)).toEqual(points[index]);
          });

          const areaVerbs = verbs(portedArea("monotoneX", points, () => 0));
          expect(areaVerbs).toEqual(
            verbs(d3Area("monotoneX", distinct, () => 0)),
          );
        },
      ),
    );
  });

  it("draws d3's segments between distinct points, with a straight cubic where d3 draws a line", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(point, fc.integer({ min: 0, max: 2 })), {
          minLength: 1,
          maxLength: 15,
        }),
        (runs) => {
          const points = runs.flatMap(([value, repeats]) =>
            Array.from({ length: repeats + 1 }, () => value),
          );
          const commands = portedLine("monotoneX", points);
          const reference = d3MonotoneX(points);
          const unrepeated = points.filter(
            ([x, y], index) =>
              index === 0 ||
              x !== points[index - 1]![0] ||
              y !== points[index - 1]![1],
          );
          if (unrepeated.length === 1) {
            // d3 draws one point as M Z; the repeats draw no length.
            const [x, y] = points[0]!;
            expect(commands[0]).toEqual(reference[0]);
            commands.slice(1).forEach((command) => {
              expect(
                command.slice(1).every((v, i) => v === (i % 2 ? y : x)),
              ).toBe(true);
            });
            return;
          }
          // Repeats of the first point split d3's first segment into equal
          // pieces of its parameter. Check each piece at three points, then
          // put the whole segment back in their place.
          const lead = leadingRepeats(points);
          const first = reference[1]!;
          const [ax, ay] = points[0]!;
          const [bx, by] = endOf(first);
          const segment =
            first[0] === "C"
              ? [ax, ay, ...valuesOf(first)]
              : [
                  ax,
                  ay,
                  ax + (bx - ax) / 3,
                  ay + (by - ay) / 3,
                  bx - (bx - ax) / 3,
                  by - (by - ay) / 3,
                  bx,
                  by,
                ];
          const pieces = lead ? commands.slice(1, lead + 2) : [];
          pieces.forEach((piece, j) => {
            expect(piece[0]).toBe("C");
            const start = endOf(j ? pieces[j - 1]! : commands[0]!);
            const cubic = [...start, ...valuesOf(piece)];
            for (const s of [1 / 3, 2 / 3, 1]) {
              const [px, py] = cubicAt(cubic, s);
              const [ex, ey] = cubicAt(segment, (j + s) / (lead + 1));
              expect(px).toBeCloseTo(ex!, 6);
              expect(py).toBeCloseTo(ey!, 6);
            }
          });
          const whole: Command[] = lead
            ? [
                commands[0]!,
                ["C", ...segment.slice(2)],
                ...commands.slice(lead + 2),
              ]
            : commands;
          const kept = whole.filter(
            (command, index) => !isZeroLength(command, whole[index - 1]),
          );
          expect(kept).toHaveLength(reference.length);
          kept.forEach((command, index) => {
            const expected = reference[index]!;
            if (expected[0] === "L" && command[0] === "C") {
              const [x0, y0] = endOf(kept[index - 1]!);
              const [, x1, y1] = expected;
              expect(command[1]).toBeCloseTo(x0 + (x1! - x0) / 3, 9);
              expect(command[2]).toBeCloseTo(y0 + (y1! - y0) / 3, 9);
              expect(command[3]).toBeCloseTo(x1! - (x1! - x0) / 3, 9);
              expect(command[4]).toBeCloseTo(y1! - (y1! - y0) / 3, 9);
              expect(command.slice(5)).toEqual([x1, y1]);
            } else {
              expect(command).toEqual(expected);
            }
          });
        },
      ),
    );
  });
});
