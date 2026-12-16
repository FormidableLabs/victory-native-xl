import { describe, expect, it } from "vitest";
import { Skia } from "react-native-skia";
import {
  buildSlicePath,
  getSliceGeometry,
} from "../../src/pie/utils/buildSlicePath";
import {
  type PieGridCapture,
  type PieGridOptions,
  pieRows,
  renderPieGridChart,
} from "./fixtures/pieGrid";
import { recordPiePaths } from "./utils/pieScene";

// A padded slice draws [start + pa/2, end − pa/2] of its slot with radial
// edges; Pie.Label sits at the slot middle (which is the drawn middle) and
// Pie.SliceAngularInset at the slot edges (the gap middles).

const RADIAN = Math.PI / 180;

const render = async (values: number[], options: PieGridOptions) => {
  const capture: PieGridCapture = { slices: [], labels: [] };
  const paths = await recordPiePaths(
    renderPieGridChart(pieRows(values), options, capture),
  );
  return {
    slices: capture.slices.slice(-values.length),
    labels: capture.labels.slice(-values.length),
    fills: paths.filter((drawn) => drawn.style === "fill"),
    insets: paths.filter((drawn) => drawn.style === "stroke"),
  };
};

const pointAt = (
  center: { x: number; y: number },
  radius: number,
  degrees: number,
) => ({
  x: center.x + radius * Math.cos(degrees * RADIAN),
  y: center.y + radius * Math.sin(degrees * RADIAN),
});

const CASES: { id: string; values: number[]; options: PieGridOptions }[] = [
  { id: "pie", values: [1, 2, 3, 4], options: { chartProps: { padAngle: 8 } } },
  {
    id: "donut",
    values: [10, 0, 20, 30],
    options: { innerRadius: "55%", chartProps: { padAngle: 6 } },
  },
  {
    id: "counterclockwise gauge",
    values: [25, 50, 25],
    options: {
      innerRadius: 50,
      circleSweepDegrees: -270,
      startAngle: 0,
      chartProps: { padAngle: 12 },
    },
  },
];

describe("Pie.Chart padAngle", () => {
  for (const { id, values, options } of CASES) {
    it(`${id}: each fill draws its slot less half the pad at each end`, async () => {
      const { slices, fills } = await render(values, options);
      const pad = options.chartProps!.padAngle;

      expect(slices.map((slice) => slice.padAngle)).toEqual(
        values.map((value) => (value > 0 ? pad : 0)),
      );
      slices.forEach((slice, i) => {
        const dir = slice.endAngle < slice.startAngle ? -1 : 1;
        const half = Math.min(slice.padAngle!, Math.abs(slice.sweepAngle)) / 2;
        const unpadded = buildSlicePath({
          ...getSliceGeometry(slice),
          startAngle: slice.startAngle + dir * half,
          endAngle: slice.endAngle - dir * half,
          padAngle: 0,
        });
        expect(fills[i]!.svg).toBe(unpadded.toSVGString());
      });
    });

    it(`${id}: the gap middles are empty and the slot middles are filled`, async () => {
      const { slices, fills } = await render(values, options);
      const paths = fills.map(
        (drawn) => Skia.Path.MakeFromSVGString(drawn.svg)!,
      );
      const ringMiddle = (slices[0]!.innerRadius + slices[0]!.radius) / 2;

      slices.forEach((slice, i) => {
        const filledBy = (degrees: number) => {
          const point = pointAt(slice.center, ringMiddle, degrees);
          return paths.filter((path) => path.contains(point.x, point.y)).length;
        };
        if (!(slice.value > 0)) return;
        expect(
          paths[i]!.contains(
            pointAt(
              slice.center,
              ringMiddle,
              (slice.startAngle + slice.endAngle) / 2,
            ).x,
            pointAt(
              slice.center,
              ringMiddle,
              (slice.startAngle + slice.endAngle) / 2,
            ).y,
          ),
        ).toBe(true);
        // The slot edge is the middle of the gap: no slice draws there.
        expect(filledBy(slice.startAngle)).toBe(0);
        expect(filledBy(slice.endAngle)).toBe(0);
      });
    });

    it(`${id}: labels sit at the slot middle, insets at the slot edges`, async () => {
      const { slices, labels, insets } = await render(values, options);

      slices.forEach((slice, i) => {
        expect(labels[i]!.midAngle).toBe(
          (slice.startAngle + slice.endAngle) / 2,
        );
        const numbers = insets[i]!.svg.match(/-?\d+(\.\d+)?(e-?\d+)?/g)!.map(
          Number,
        );
        const from = slice.innerRadius;
        const expected = [
          ...(from > 0
            ? [pointAt(slice.center, from, slice.startAngle)]
            : [slice.center]),
          pointAt(slice.center, slice.radius, slice.startAngle),
          ...(from > 0
            ? [pointAt(slice.center, from, slice.endAngle)]
            : [slice.center]),
          pointAt(slice.center, slice.radius, slice.endAngle),
        ].flatMap(({ x, y }) => [x, y]);
        expect(numbers).toHaveLength(expected.length);
        numbers.forEach((n, j) => expect(n).toBeCloseTo(expected[j]!, 3));
      });
    });
  }
});
