import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scaleLinear, scaleLog, scaleSqrt } from "d3-scale";
import type {
  ChartScaleFactory,
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import {
  createTransformScale,
  recordAccess,
  scaleFamily,
  tanhScale,
} from "../../../../test/scales/scaleFamilies";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

// Custom scale factories through the whole transform: gaps, the calls made
// on a factory, and the hostile cases.
const SEED = 20261023;

type Datum = { x: number; y: number | null };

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
  yKeys: ["y"],
  domain: null,
} satisfies YAxisPropsWithDefaults<Datum, "y">;

const OUTPUT_WINDOW = { xMin: 0, xMax: 300, yMin: 0, yMax: 300 };

const points = (ys: (number | null)[]): Datum[] =>
  ys.map((y, x) => ({ x: x + 1, y }));

type VerticalOptions = Partial<
  Parameters<typeof transformInputData<Datum, "x", "y">>[0]
>;

const vertical = (
  factories: { x?: ChartScaleFactory; y?: ChartScaleFactory },
  options: VerticalOptions = {},
) =>
  transformInputData<Datum, "x", "y">({
    data: points([3, 97]),
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    ...options,
    xAxis: { ...xAxis, scale: factories.x },
    yAxes: [{ ...yAxis, scale: factories.y }],
  });

type HDatum = { cat: string; v: number | null };

const horizontal = (
  factory: ChartScaleFactory,
  values: (number | null)[],
  options: Partial<
    Parameters<typeof transformHorizontalInputData<HDatum, "cat", "v">>[0]
  > = {},
) =>
  transformHorizontalInputData<HDatum, "cat", "v">({
    data: values.map((v, i) => ({ cat: `c${i}`, v })),
    xKey: "cat",
    yKeys: ["v"],
    outputWindow: OUTPUT_WINDOW,
    yAxes: [{ ...yAxis, yKeys: ["v"] }],
    ...options,
    xAxis: { ...xAxis, scale: factory },
  });

const value = fc.oneof(
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.constantFrom(0, -0, null),
);

describe("a value the scale cannot place is a gap", () => {
  it("on a y axis, for every family", () => {
    fc.assert(
      fc.property(
        scaleFamily,
        fc.array(value, { minLength: 1, maxLength: 8 }),
        fc.boolean(),
        (family, ys, userDomain) => {
          const { yAxes } = vertical(
            { y: family.factory },
            {
              data: points(ys),
              domain: userDomain ? { y: family.domain } : undefined,
            },
          );
          for (const o of yAxes[0].yData.y!.o) {
            expect(o === null || Number.isFinite(o)).toBe(true);
          }
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("on a horizontal value axis, for every family", () => {
    fc.assert(
      fc.property(
        scaleFamily,
        fc.array(value, { minLength: 1, maxLength: 8 }),
        fc.boolean(),
        (family, values, userDomain) => {
          const { yAxes } = horizontal(family.factory, values, {
            domain: userDomain ? { x: family.domain } : undefined,
          });
          for (const o of yAxes[0].yData.v!.o) {
            expect(o === null || Number.isFinite(o)).toBe(true);
          }
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("a log factory gaps values at and below 0", () => {
    const { yAxes } = vertical(
      { y: () => scaleLog() },
      { data: points([5, 0, -3, 50, null]) },
    );
    const o = yAxes[0].yData.y!.o;

    expect(o[1]).toBeNull();
    expect(o[2]).toBeNull();
    expect(o[4]).toBeNull();
    expect(Number.isFinite(o[0])).toBe(true);
    expect(Number.isFinite(o[3])).toBe(true);
  });
});

describe("the factory is called once per axis per transform", () => {
  it("with factories on x and on two y axes", () => {
    const calls = { x: 0, y0: 0, y1: 0 };
    const counting =
      (key: keyof typeof calls, factory: ChartScaleFactory) => () => {
        calls[key] += 1;
        return factory();
      };
    const data = [
      { x: 1, y: 3, z: 10 },
      { x: 2, y: 97, z: 400 },
    ];
    transformInputData<(typeof data)[number], "x", "y" | "z">({
      data,
      xKey: "x",
      yKeys: ["y", "z"],
      outputWindow: OUTPUT_WINDOW,
      domainPadding: 20,
      xAxis: { ...xAxis, scale: counting("x", () => scaleSqrt()) },
      yAxes: [
        { ...yAxis, yKeys: ["y"], scale: counting("y0", () => scaleSqrt()) },
        {
          ...yAxis,
          yKeys: ["z"],
          scale: counting("y1", () => scaleLog()),
        },
      ],
    });

    expect(calls).toEqual({ x: 1, y0: 1, y1: 1 });
  });

  it("never mutates the factory's instance", () => {
    const shared = scaleLinear().domain([3, 7]).range([10, 20]).clamp(true);
    const { yScale } = vertical(
      { y: () => shared, x: () => shared },
      { domainPadding: 20, viewport: { y: [10, 50] } },
    ).yAxes[0];

    expect(yScale).not.toBe(shared);
    expect(shared.domain()).toEqual([3, 7]);
    expect(shared.range()).toEqual([10, 20]);
    expect(shared.clamp()).toBe(true);
  });

  it("uses only ChartScale members (and clamp, unknown, nice, tickFormat when present)", () => {
    const accessed = new Set<string>();
    const { yAxes, xScale } = vertical(
      {
        x: () => recordAccess(createTransformScale(sqrtTransform), accessed),
        y: () => recordAccess(createTransformScale(sqrtTransform), accessed),
      },
      { domainPadding: 20, viewport: { y: [10, 50] } },
    );
    yAxes[0].yScale.ticks(5);
    xScale.ticks(5);
    const allowed = [
      "(call)",
      "domain",
      "range",
      "invert",
      "ticks",
      "copy",
      "clamp",
      "unknown",
      "nice",
      // Tick thinning reads tickFormat when present.
      "tickFormat",
    ];

    expect([...accessed].filter((key) => !allowed.includes(key))).toEqual([]);
  });
});

// A hand-written sqrt with no sign handling: it cannot place negatives.
const sqrtTransform = { t: Math.sqrt, tInv: (u: number) => u * u };

describe("domains for a factory axis", () => {
  it("a log factory with a single value takes the log preset's single-value domain", () => {
    const { yScale } = vertical(
      { y: () => scaleLog() },
      { data: points([40, 40]) },
    ).yAxes[0];
    const preset = transformInputData<Datum, "x", "y">({
      data: points([40, 40]),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      xAxis,
      yAxes: [{ ...yAxis, scale: "log" }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual(preset.domain());
  });

  // A single value v > 0 on x or the horizontal value axis is tried as
  // [v / 10, v · 10] before the [1, 10] default.
  it.each([0.5, 5, 2000])(
    "a log factory on x with the single value %s draws it inside the plot",
    (v) => {
      const { ox, xScale } = transformInputData<Datum, "x", "y">({
        data: [{ x: v, y: 1 }],
        xKey: "x",
        yKeys: ["y"],
        outputWindow: OUTPUT_WINDOW,
        xAxis: { ...xAxis, scale: () => scaleLog() },
        yAxes: [yAxis],
      });

      expect(xScale.domain()).toEqual([v / 10, v * 10]);
      expect(ox[0]).toBeCloseTo(150, 9);
    },
  );

  it.each([0.5, 5, 2000])(
    "a log factory on the horizontal value axis with the single value %s draws it inside the plot",
    (v) => {
      const { xScale, y } = horizontal(() => scaleLog(), [v, v]);

      expect(xScale.domain()).toEqual([v / 10, v * 10]);
      expect(y.v!.o[0]).toBeCloseTo(150, 9);
    },
  );

  it("a log factory with all values missing takes the log default", () => {
    const { yScale } = vertical(
      { y: () => scaleLog() },
      { data: points([null, null]) },
    ).yAxes[0];

    expect(yScale.domain()).toEqual([10, 1]);
  });

  it.each<[[number, number]]>([[[2, 500]], [[500, 2]]])(
    "a log factory takes a user domain %j as the log preset does",
    (domain) => {
      const run = (scale: ChartScaleFactory | "log") =>
        transformInputData<Datum, "x", "y">({
          data: points([3, 97]),
          xKey: "x",
          yKeys: ["y"],
          outputWindow: OUTPUT_WINDOW,
          domain: { y: domain },
          xAxis,
          yAxes: [{ ...yAxis, scale }],
        }).yAxes[0];
      const factory = run(() => scaleLog());
      const preset = run("log");

      expect(factory.yScale.domain()).toEqual(preset.yScale.domain());
      expect(factory.yScale.range()).toEqual(preset.yScale.range());
      expect(factory.yData.y!.o).toEqual(preset.yData.y!.o);
    },
  );

  it("maps viewport.y ends to the plot edges through the factory", () => {
    const { yScale } = vertical(
      { y: () => scaleSqrt() },
      { viewport: { y: [10, 50] }, domainPadding: 20 },
    ).yAxes[0];

    expect(yScale(50)).toBeCloseTo(20, 9);
    expect(yScale(10)).toBeCloseTo(280, 9);
  });

  it("puts every value at one point when padding takes the whole range", () => {
    const { yAxes } = vertical(
      { y: () => scaleSqrt() },
      { domainPadding: { top: 200, bottom: 200 } },
    );

    expect(new Set(yAxes[0].yData.y!.o).size).toBe(1);
    expect(yAxes[0].yData.y!.o.every((o) => Number.isFinite(o))).toBe(true);
  });

  it("falls back to linear, with a warning, when no domain can be placed", () => {
    const { yAxes, scaleWarnings } = vertical(
      { y: () => createTransformScale(sqrtTransform) },
      { data: points([-5, -50]) },
    );

    expect(yAxes[0].scaleType).toMatchObject({
      kind: "linear",
      fallback: { check: "domain" },
    });
    expect(yAxes[0].yScale.domain()).toEqual(
      scaleLinear().domain([-5, -50]).nice().domain(),
    );
    expect(scaleWarnings).toEqual([
      expect.stringMatching(/`yAxis\[0\]\.scale` factory is not used/),
    ]);
  });

  it("falls back to linear, with the reason, when validation fails", () => {
    const { yAxes, scaleWarnings } = vertical({
      // @ts-expect-error a factory with no scale, as untyped JavaScript can pass
      y: () => undefined,
    });

    expect(yAxes[0].scaleType).toMatchObject({
      kind: "linear",
      fallback: { check: "shape" },
    });
    expect(scaleWarnings).toEqual([
      expect.stringMatching(
        /`yAxis\[0\]\.scale` factory is not used: .*undefined/,
      ),
    ]);
  });

  it("warns when a bounded scale cannot extend over the padding", () => {
    const { yAxes, scaleWarnings } = vertical(
      { y: tanhScale },
      { data: points([-2.5, 2.5]), domainPadding: 40 },
    );
    const { yScale } = yAxes[0];

    expect(yScale.range()).toEqual([40, 260]);
    expect(scaleWarnings).toEqual([expect.stringMatching(/yAxis\[0\]/)]);
  });

  it("warns nothing for a preset axis", () => {
    expect(vertical({}, { domainPadding: 20 }).scaleWarnings).toEqual([]);
  });
});

describe("where a factory is ignored", () => {
  const counted = () => {
    const factory = Object.assign(
      () => {
        factory.calls += 1;
        return scaleSqrt();
      },
      { calls: 0 },
    );
    return factory;
  };

  type XDatum = { x: number | string | Date; y: number };
  const verticalOver = (xs: XDatum["x"][], scale?: ChartScaleFactory) =>
    transformInputData<XDatum, "x", "y">({
      data: xs.map((x, i) => ({ x, y: i * 10 })),
      xKey: "x",
      yKeys: ["y"],
      outputWindow: OUTPUT_WINDOW,
      domainPadding: 20,
      xAxis: { ...xAxis, scale },
      yAxes: [yAxis],
    });

  it("on a categorical x column, with a warning", () => {
    const factory = counted();
    const ignored = verticalOver(["a", "b", "c"], factory);
    const unset = verticalOver(["a", "b", "c"]);

    expect(factory.calls).toBe(0);
    expect(ignored.xScaleType).toEqual({ kind: "linear" });
    expect(ignored.ox).toEqual(unset.ox);
    expect(ignored.xScale.domain()).toEqual(unset.xScale.domain());
    expect(ignored.scaleWarnings).toEqual([
      expect.stringMatching(
        /`xAxis\.scale` factory is ignored because the x column is not all numbers/,
      ),
    ]);
  });

  it("on a column mixing numbers and strings", () => {
    const { xScaleType, scaleWarnings } = verticalOver([1, "b", 3], () =>
      scaleSqrt(),
    );

    expect(xScaleType).toEqual({ kind: "linear" });
    expect(scaleWarnings).toHaveLength(1);
  });

  it('on a Date column, with a warning that suggests "utc"', () => {
    const dates = [0, 1, 2].map((d) => new Date(Date.UTC(2026, 0, d + 1)));
    const factory = counted();
    const ignored = verticalOver(dates, factory);
    const unset = verticalOver(dates);

    expect(factory.calls).toBe(0);
    expect(ignored.ox).toEqual(unset.ox);
    expect(ignored.scaleWarnings).toEqual([
      expect.stringMatching(/`xAxis\.scale` factory is ignored .*Date.*"utc"/),
    ]);
  });

  it("not on a numeric x column, epoch ms included", () => {
    const factory = counted();
    const { xScaleType, scaleWarnings } = verticalOver(
      [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)],
      factory,
    );

    expect(factory.calls).toBe(1);
    expect(xScaleType.kind).toBe("factory");
    expect(scaleWarnings).toEqual([]);
  });

  it("on a horizontal chart's y axes (the category axis), with a warning", () => {
    const factory = counted();
    const run = (scale?: ChartScaleFactory) =>
      transformHorizontalInputData<HDatum, "cat", "v">({
        data: [3, 97].map((v, i) => ({ cat: `c${i}`, v })),
        xKey: "cat",
        yKeys: ["v"],
        outputWindow: OUTPUT_WINDOW,
        domainPadding: 20,
        xAxis,
        yAxes: [{ ...yAxis, yKeys: ["v"], scale }],
      });
    const ignored = run(factory);
    const unset = run();

    expect(factory.calls).toBe(0);
    expect(ignored.yAxes[0].scaleType).toEqual({ kind: "linear" });
    expect(ignored.yAxes[0].yScale.domain()).toEqual(
      unset.yAxes[0].yScale.domain(),
    );
    expect(ignored.ox).toEqual(unset.ox);
    expect(ignored.scaleWarnings).toEqual([
      expect.stringMatching(
        /`yAxis\[0\]\.scale` factory is ignored on a horizontal chart.*`xAxis\.scale`/,
      ),
    ]);
  });

  it("not on a horizontal chart's x axis (the value axis)", () => {
    const factory = counted();
    const { xScaleType, scaleWarnings } = horizontal(factory, [3, 97]);

    expect(factory.calls).toBe(1);
    expect(xScaleType.kind).toBe("factory");
    expect(scaleWarnings).toEqual([]);
  });
});
