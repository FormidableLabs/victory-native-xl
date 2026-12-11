import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scaleLinear, scaleSqrt } from "d3-scale";
import type {
  ChartScale,
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
} from "../../../types";
import {
  createTransformScale,
  scaleFamily,
  tanhScale,
  type ScaleFamily,
} from "../../../../test/scales/scaleFamilies";
import { getCartesianChartBounds } from "../scales/getCartesianChartBounds";
import { getStackedBarTouchSegmentIndex } from "./getStackedBarTouchSegmentIndex";
import {
  buildTouchDomainTable,
  getTableDomainValue,
  getValueAxisInverse,
  type TouchDomainTable,
} from "./getTouchDomainValue";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

// The press value-axis inverse for factory axes: the touch table and the
// factory scale threaded through to the press.
const SEED = 20261023;

const xAxis = {
  lineColor: "#000000",
  lineWidth: 1,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "bottom",
  yAxisSide: "left",
  labelPosition: "outset",
  formatXLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
} satisfies XAxisPropsWithDefaults<never, never>;

const yAxis = {
  lineColor: "#000000",
  lineWidth: 1,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "left",
  labelPosition: "outset",
  formatYLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
  domain: null,
} as const;

type Orientation = "vertical" | "horizontal";

// Its inverse wiggles, so samples of it are not monotone.
const zigzagScale = () =>
  createTransformScale({
    t: (x) => x,
    tInv: (u) => u + 0.5 * Math.sin(6 * Math.PI * (u - 1)),
  });

type Chart = {
  scale: ChartScale;
  extent: [number, number];
  inverse: ReturnType<typeof getValueAxisInverse>;
  tData: object;
};

/**
 * A chart whose value axis is the family's factory over its domain, as the
 * chart builds it: the transform, the chart bounds and the press inverse.
 */
const chart = (
  family: ScaleFamily,
  orientation: Orientation,
  plot: number,
  domainPadding: number,
): Chart => {
  const [d0, d1] = family.domain;
  const outputWindow =
    orientation === "vertical"
      ? { xMin: 0, xMax: 300, yMin: 10, yMax: 10 + plot }
      : { xMin: 10, xMax: 10 + plot, yMin: 0, yMax: 300 };
  const transformed =
    orientation === "vertical"
      ? transformInputData<{ x: number; v: number }, "x", "v">({
          data: [
            { x: 1, v: d0 },
            { x: 2, v: d1 },
          ],
          xKey: "x",
          yKeys: ["v"],
          outputWindow,
          domain: { y: family.domain },
          domainPadding,
          xAxis,
          yAxes: [{ ...yAxis, yKeys: ["v"], scale: family.factory }],
        })
      : transformHorizontalInputData<{ c: string; v: number }, "c", "v">({
          data: [
            { c: "a", v: d0 },
            { c: "b", v: d1 },
          ],
          xKey: "c",
          yKeys: ["v"],
          outputWindow,
          domain: { x: family.domain },
          domainPadding,
          xAxis: { ...xAxis, scale: family.factory },
          yAxes: [{ ...yAxis, yKeys: ["v"] }],
        });
  // As the chart publishes it: everything but these is tData.
  const {
    xScale,
    xRange,
    yRange,
    yAxes,
    isNumericalData: _isNumericalData,
    isDateColumn: _isDateColumn,
    xScaleType,
    nonTemporalIndex: _nonTemporalIndex,
    xTicksNormalized: _xTicksNormalized,
    xTickCount: _xTickCount,
    xLabelFit: _xLabelFit,
    scaleWarnings: _scaleWarnings,
    bandStep: _bandStep,
    ...tData
  } = transformed;
  const chartBounds = getCartesianChartBounds({ xRange, yRange });
  const inverse = getValueAxisInverse({
    orientation,
    chartBounds,
    xScale,
    xScaleType,
    yScale: yAxes[0]!.yScale,
    yScaleType: yAxes[0]!.scaleType,
  });

  return {
    scale: orientation === "vertical" ? yAxes[0]!.yScale : xScale,
    extent:
      orientation === "vertical"
        ? [chartBounds.top, chartBounds.bottom]
        : [chartBounds.left, chartBounds.right],
    inverse,
    tData,
  };
};

const chartArbitrary = fc.record({
  family: scaleFamily,
  orientation: fc.constantFrom<Orientation>("vertical", "horizontal"),
  plot: fc.oneof(fc.integer({ min: 1, max: 600 }), fc.constant(2600)),
  domainPadding: fc.constantFrom(0, 0, 20),
});

const asTable = ({ valueAxis }: Chart["inverse"]): TouchDomainTable => {
  expect(valueAxis.type).toBe("table");
  if (valueAxis.type !== "table") throw new Error("not a table");
  return valueAxis;
};

/** Pixels across the extent at a fraction of a cell apart, plus its ends. */
const pixelsIn = ([e0, e1]: [number, number], step: number) => {
  const pixels = [e0, e1];
  for (let p = e0; p <= e1; p += step / 3) pixels.push(p);
  return pixels;
};

describe("the factory table", () => {
  it("has min(4096, max(1, ceil(2·|E|))) cells over the extent E", () => {
    const scale = scaleLinear().domain([0, 1]).range([10, 3010]);
    const cells = (extent: [number, number]) =>
      buildTouchDomainTable(scale, extent).table.values.length - 1;

    expect(cells([10, 310])).toBe(600);
    expect(cells([10, 10.3])).toBe(1);
    expect(cells([10, 3010])).toBe(4096);
    expect(buildTouchDomainTable(scale, [10, 310]).table).toMatchObject({
      start: 10,
      step: 0.5,
    });
  });

  it("is valid for every family unless padding collapses the range", () => {
    fc.assert(
      fc.property(
        chartArbitrary,
        ({ family, orientation, plot, domainPadding }) => {
          const { scale, inverse } = chart(
            family,
            orientation,
            plot,
            domainPadding,
          );
          const table = asTable(inverse);
          const [r0, r1] = scale.range();

          expect(inverse.warning).toBeUndefined();
          if (table.values.length === 0) {
            // Padding that takes the whole plot collapses the range.
            expect(r0).toBe(r1);
          }
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("holds |base(T(p)) − p| ≤ step over the sampled extent", () => {
    fc.assert(
      fc.property(
        chartArbitrary,
        ({ family, orientation, plot, domainPadding }) => {
          const { scale, inverse } = chart(
            family,
            orientation,
            plot,
            domainPadding,
          );
          const table = asTable(inverse);
          fc.pre(table.values.length > 0);
          // The sampled extent, the extent E ∩ scale.range(); the bound does
          // not hold past it.
          const sampled: [number, number] = [
            table.start,
            table.start + table.step * (table.values.length - 1),
          ];

          for (const p of pixelsIn(sampled, table.step)) {
            const error = Math.abs(scale(getTableDomainValue(p, table)) - p);
            expect(error).toBeLessThanOrEqual(table.step + 1e-9);
          }
        },
      ),
      { seed: SEED, numRuns: 100 },
    );
  }, 60_000);

  it("looks up monotonically, inside and outside the extent", () => {
    fc.assert(
      fc.property(
        chartArbitrary,
        fc.double({ min: -0.5, max: 1.5, noNaN: true }),
        fc.double({ min: -0.5, max: 1.5, noNaN: true }),
        ({ family, orientation, plot, domainPadding }, a, b) => {
          const { extent, inverse } = chart(
            family,
            orientation,
            plot,
            domainPadding,
          );
          const table = asTable(inverse);
          fc.pre(table.values.length > 0);
          const at = (t: number) =>
            getTableDomainValue(extent[0] + t * (extent[1] - extent[0]), table);
          const direction = Math.sign(table.values.at(-1)! - table.values[0]!);

          expect(
            (at(Math.max(a, b)) - at(Math.min(a, b))) * direction,
          ).toBeGreaterThanOrEqual(0);
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("extrapolates from the end cells outside the extent", () => {
    const scale = scaleLinear().domain([0, 100]).range([300, 20]);
    const { table } = buildTouchDomainTable(scale, [20, 300]);

    expect(getTableDomainValue(-40, table)).toBeCloseTo(scale.invert(-40), 9);
    expect(getTableDomainValue(420, table)).toBeCloseTo(scale.invert(420), 9);
  });

  it.each<[string, ChartScale, [number, number], string]>([
    [
      "an empty extent",
      scaleLinear().domain([0, 1]).range([0, 100]),
      [50, 50],
      "empty extent",
    ],
    [
      "a collapsed range",
      scaleLinear().domain([0, 1]).range([40, 40]),
      [0, 100],
      "collapsed range",
    ],
    [
      "a non-finite sample",
      createTransformScale({
        t: (x) => x,
        tInv: (u) => (u > 0.5 ? NaN : u),
      })
        .domain([0, 1])
        .range([0, 100]),
      [0, 100],
      "non-finite sample",
    ],
    [
      "an extent outside the range",
      scaleLinear().domain([0, 1]).range([200, 300]),
      [0, 100],
      "collapsed range",
    ],
    [
      "non-monotone samples",
      zigzagScale().domain([1, 2]).range([0, 100]),
      [0, 100],
      "non-monotone",
    ],
  ])("is invalid, and looks up NaN, for %s", (_, scale, extent, issue) => {
    const result = buildTouchDomainTable(scale, extent);

    expect(result.issue).toBe(issue);
    expect(result.table.values).toEqual([]);
    expect(getTableDomainValue(50, result.table)).toBeNaN();
  });

  it("looks up NaN at a non-finite position", () => {
    const { table } = buildTouchDomainTable(scaleSqrt(), [0, 100]);

    expect(getTableDomainValue(NaN, table)).toBeNaN();
    expect(getTableDomainValue(Infinity, table)).toBeNaN();
  });

  it("warns only for a non-monotone factory, naming the value axis", () => {
    const bounds = { left: 0, right: 100, top: 0, bottom: 100 };
    const inverse = (
      orientation: Orientation,
      scale: ChartScale,
      yAxisIndex?: number,
    ) =>
      getValueAxisInverse({
        orientation,
        yAxisIndex,
        chartBounds: bounds,
        xScale: scale,
        xScaleType: {
          kind: "factory",
          create: () => scale,
          zeroPlaceable: true,
        },
        yScale: scale,
        yScaleType: {
          kind: "factory",
          create: () => scale,
          zeroPlaceable: true,
        },
      });
    const wiggly = zigzagScale().domain([1, 2]).range([0, 100]);
    const tanh = tanhScale().domain([-1, 1]).range([20, 80]);

    expect(inverse("vertical", wiggly).warning).toMatch(
      /`yAxis\[0\]\.scale` factory is not monotone/,
    );
    expect(inverse("vertical", wiggly, 1).warning).toMatch(
      /`yAxis\[1\]\.scale` factory is not monotone/,
    );
    expect(inverse("horizontal", wiggly).warning).toMatch(
      /`xAxis\.scale` factory is not monotone/,
    );
    expect(inverse("vertical", tanh).warning).toBeUndefined();
    expect(inverse("vertical", tanh).valueAxis).toMatchObject({
      start: 20,
      step: 0.5,
    });
  });

  // A bounded factory under the padding extension fallback keeps the
  // inner range, so the table samples the extent ∩ scale.range().
  it.each<Orientation>(["vertical", "horizontal"])(
    "samples the range inside the extent for a bounded scale under padding (%s)",
    (orientation) => {
      const family: ScaleFamily = {
        name: "tanh",
        factory: tanhScale,
        domain: [-2, 2],
        bounded: true,
        lipschitzInverse: true,
      };
      const { scale, extent, inverse } = chart(family, orientation, 300, 30);
      const table = asTable(inverse);
      const [r0 = NaN, r1 = NaN] = scale.range();
      const inner = [Math.min(r0, r1), Math.max(r0, r1)] as const;

      expect(inner[0]).toBeCloseTo(extent[0] + 30, 9);
      expect(inner[1]).toBeCloseTo(extent[1] - 30, 9);
      expect(table.values.length).toBeGreaterThan(1);
      expect(table.start).toBeCloseTo(inner[0], 9);
      expect(table.start + table.step * (table.values.length - 1)).toBeCloseTo(
        inner[1],
        9,
      );

      // Stacked segments 0..0.5, 0.5..1.5 and 0..-1: the table's segment
      // equals the exact one inside the inner range, except within a step
      // of a boundary.
      const segments = [0.5, 1, -1];
      const boundaryPixels = [0, 0.5, 1.5, -1].map((b) => scale(b));
      for (let p = inner[0]; p <= inner[1]; p += table.step / 3) {
        const segment = (touchValue: number) =>
          getStackedBarTouchSegmentIndex({ values: segments, touchValue });
        const exact = segment(+scale.invert(p));
        if (exact === segment(getTableDomainValue(p, table))) continue;
        const nearest = Math.min(...boundaryPixels.map((b) => Math.abs(b - p)));
        expect(nearest).toBeLessThanOrEqual(table.step + 1e-9);
      }
    },
  );
});

describe("the table's yIndex is the exact inverse's", () => {
  it("except within one step of a segment boundary, both orientations", () => {
    fc.assert(
      fc.property(
        chartArbitrary,
        fc.array(fc.double({ min: 0, max: 1, noNaN: true }), {
          minLength: 1,
          maxLength: 5,
        }),
        fc.array(fc.double({ min: 0, max: 1, noNaN: true }), {
          minLength: 1,
          maxLength: 20,
        }),
        (
          { family, orientation, plot, domainPadding },
          boundaryFractions,
          touchFractions,
        ) => {
          const { scale, extent, inverse } = chart(
            family,
            orientation,
            plot,
            domainPadding,
          );
          const table = asTable(inverse);
          fc.pre(table.values.length > 0);
          const [e0, e1] = extent;
          const at = (t: number) => e0 + t * (e1 - e0);

          // Stack segments whose ends are values at random plot pixels:
          // positive ones up from 0, negative ones down from 0.
          const ends = boundaryFractions.map((t) => +scale.invert(at(t)));
          const positive = ends.filter((v) => v > 0).sort((a, b) => a - b);
          const negative = ends.filter((v) => v < 0).sort((a, b) => b - a);
          const segments = [positive, negative].flatMap((side) =>
            side.map((end, i) => end - (side[i - 1] ?? 0)),
          );
          // The ends as the hit test sums them.
          const boundaries = [0];
          let up = 0;
          let down = 0;
          for (const s of segments) {
            if (s > 0) boundaries.push((up += s));
            if (s < 0) boundaries.push((down += s));
          }
          const boundaryPixels = boundaries
            .map((b) => scale(b))
            .filter(Number.isFinite);

          for (const t of touchFractions) {
            const p = at(t);
            const segment = (touchValue: number) =>
              getStackedBarTouchSegmentIndex({ values: segments, touchValue });
            const exact = segment(+scale.invert(p));
            const fromTable = segment(getTableDomainValue(p, table));
            if (exact === fromTable) continue;

            const nearest = Math.min(
              ...boundaryPixels.map((b) => Math.abs(b - p)),
            );
            expect(nearest).toBeLessThanOrEqual(table.step + 1e-9);
          }
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });
});

describe("what the chart publishes is plain data", () => {
  it("pressLayout and tData pass structuredClone for every family", () => {
    fc.assert(
      fc.property(
        chartArbitrary,
        ({ family, orientation, plot, domainPadding }) => {
          const { inverse, tData } = chart(
            family,
            orientation,
            plot,
            domainPadding,
          );
          const pressLayout = {
            orientation,
            yKeys: ["v"],
            valueAxis: inverse.valueAxis,
          };

          expect(structuredClone(pressLayout)).toEqual(pressLayout);
          expect(structuredClone(tData)).toEqual(tData);
          expect(Object.keys(tData).sort()).toEqual([
            "categoryOrder",
            "dataOrder",
            "ix",
            "ox",
            "y",
          ]);
        },
      ),
      { seed: SEED, numRuns: 200 },
    );
  });

  it("a hand-written factory's table holds numbers only", () => {
    const scale = createTransformScale(
      { t: Math.cbrt, tInv: (u) => u * u * u },
      [-8, 8],
      [300, 20],
    );
    const { table } = buildTouchDomainTable(scale, [20, 300]);

    expect(table.values.every((v) => typeof v === "number")).toBe(true);
    expect(structuredClone(table)).toEqual(table);
  });
});
