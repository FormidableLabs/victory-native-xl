import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type {
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { makeScale } from "./makeScale";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

// How domains are resolved, niced and padded.
// Every case states the pixel or domain value a chart gets for a given input,
// so a change to the pipeline shows up here as a changed number.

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

type Datum = { x: number; y: number };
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

// Data from 3 to 97 on a 300 x 300 plot with no axis labels (no font), so
// the plot is the whole window.
const DATA: Datum[] = [
  { x: 0, y: 3 },
  { x: 1, y: 97 },
];

const transform = (
  options: Partial<Parameters<typeof transformInputData<Datum, "x", "y">>[0]>,
) =>
  transformInputData<Datum, "x", "y">({
    data: DATA,
    xKey: "x",
    yKeys: ["y"],
    outputWindow: { xMin: 0, xMax: 300, yMin: 0, yMax: 300 },
    xAxis,
    yAxes: [yAxis],
    ...options,
  });

describe("domainPadding without a viewport", () => {
  it("25 px padding on a 300 px range", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 300],
      padStart: 25,
      padEnd: 25,
    });

    expect(scale(0)).toBeCloseTo(25, 9);
    expect(scale(10)).toBeCloseTo(275, 9);
    expect(scale.range()).toEqual([0, 300]);
  });

  it("25 px x padding in a chart", () => {
    const { xScale } = transform({ domainPadding: 25 });

    expect(xScale(0)).toBeCloseTo(25, 9);
    expect(xScale(1)).toBeCloseTo(275, 9);
  });

  it("25 px x padding over an explicit domain.x", () => {
    const { xScale } = transform({
      domain: { x: [-1, 2] },
      domainPadding: 25,
    });

    expect(xScale(-1)).toBeCloseTo(25, 9);
    expect(xScale(2)).toBeCloseTo(275, 9);
  });

  it("sided padding on a log scale", () => {
    const scale = makeScale({
      inputBounds: [100, 1],
      outputBounds: [0, 300],
      padStart: 20,
      padEnd: 20,
      axisScale: "log",
    });

    expect(scale(100)).toBeCloseTo(20, 9);
    expect(scale(1)).toBeCloseTo(280, 9);
  });

  it("padding with nice on a log scale", () => {
    const scale = makeScale({
      inputBounds: [97, 3],
      outputBounds: [0, 300],
      padStart: 20,
      padEnd: 20,
      axisScale: "log",
      isNice: true,
    });

    // Niced to [100, 1] first, then padded: the niced ends sit at 20 px.
    expect(scale(100)).toBeCloseTo(20, 9);
    expect(scale(1)).toBeCloseTo(280, 9);
    expect(scale(97)).toBeCloseTo(21.7197, 3);
    expect(scale(3)).toBeCloseTo(217.9742, 3);
  });

  it("10 px y padding on a domain that is already nice", () => {
    const scale = makeScale({
      inputBounds: [10, 0],
      outputBounds: [0, 300],
      padStart: 10,
      padEnd: 10,
      isNice: true,
    });

    expect(scale(10)).toBeCloseTo(10, 9);
    expect(scale(0)).toBeCloseTo(290, 9);
  });

  it("10 px y padding in a chart", () => {
    const yScale = transform({ domainPadding: 10 }).yAxes[0].yScale;

    // The data domain is niced to [0, 100] first; its ends sit at 10 px.
    expect(yScale(100)).toBeCloseTo(10, 9);
    expect(yScale(0)).toBeCloseTo(290, 9);
    expect(yScale(97)).toBeCloseTo(18.4, 9);
    expect(yScale(3)).toBeCloseTo(281.6, 9);
  });

  it("padding wider than the range", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 300],
      padStart: 200,
      padEnd: 200,
    });

    // Scaled down to 150 + 150: all data at the proportional point.
    expect(scale(0)).toBe(150);
    expect(scale(10)).toBe(150);
    expect(scale.range()).toEqual([150, 150]);
  });

  it("negative padding", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 300],
      padStart: -10,
      padEnd: -10,
    });

    // Treated as 0.
    expect(scale(0)).toBe(0);
    expect(scale(10)).toBe(300);
  });
});

describe("domainPadding with a viewport", () => {
  it("padding wider than the range", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 300],
      viewport: [2, 8],
      padStart: 200,
      padEnd: 200,
    });

    expect(scale(2)).toBe(150);
    expect(scale(8)).toBe(150);
  });

  it("negative padding", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 300],
      viewport: [2, 8],
      padStart: -10,
      padEnd: -10,
    });

    expect(scale(2)).toBeCloseTo(0, 9);
    expect(scale(8)).toBeCloseTo(300, 9);
  });
});

describe("y domain nice", () => {
  it("nices a data-derived domain", () => {
    const yScale = transform({}).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([100, 0]);
    expect(yScale(97)).toBeCloseTo(9, 3);
    expect(yScale(3)).toBeCloseTo(291, 3);
  });

  it("domain.y [3, 97]", () => {
    const yScale = transform({ domain: { y: [3, 97] } }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([97, 3]);
  });

  it("yAxis[i].domain [3, 97]", () => {
    const yScale = transform({ yAxes: [{ ...yAxis, domain: [3, 97] }] })
      .yAxes[0].yScale;

    expect(yScale.domain()).toEqual([97, 3]);
  });

  it("a tickValues extent of [3, 97]", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, tickValues: [3, 50, 97] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([97, 3]);
  });

  it("domain.y [0] sets only the lower bound", () => {
    const yScale = transform({ domain: { y: [0] } }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([100, 0]);
    expect(yScale(0)).toBe(300);
  });

  it("domain.y [5] sets only the lower bound", () => {
    const yScale = transform({ domain: { y: [5] } }).yAxes[0].yScale;

    // The data-derived upper bound is niced; the given lower bound is kept.
    expect(yScale.domain()).toEqual([100, 5]);
  });

  it("domain.y [3, 97] with a y viewport", () => {
    const yScale = transform({
      domain: { y: [3, 97] },
      viewport: { y: [20, 80] },
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([97, 3]);
    expect(yScale(80)).toBeCloseTo(0, 6);
    expect(yScale(20)).toBeCloseTo(300, 6);
  });

  it("domain.y [3, 97] with 10 px padding", () => {
    const yScale = transform({
      domain: { y: [3, 97] },
      domainPadding: 10,
    }).yAxes[0].yScale;

    expect(yScale(97)).toBeCloseTo(10, 9);
    expect(yScale(3)).toBeCloseTo(290, 9);
  });
});

describe("y domain precedence", () => {
  // Bounds that nice() keeps as they are, so each source is visible.
  it("domain.y wins over yAxis[i].domain and tickValues", () => {
    const yScale = transform({
      domain: { y: [10, 90] },
      yAxes: [{ ...yAxis, domain: [20, 80], tickValues: [30, 70] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([90, 10]);
  });

  it("yAxis[i].domain wins over tickValues", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, domain: [20, 80], tickValues: [30, 70] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([80, 20]);
  });

  it("tickValues win over the data", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, tickValues: [30, 50, 70] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([70, 30]);
  });

  it("each end resolves on its own", () => {
    const yScale = transform({
      domain: { y: [10] },
      yAxes: [{ ...yAxis, domain: [20, 80] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([80, 10]);
  });

  it("a one-ended yAxis[i].domain takes the other end from tickValues", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, domain: [20], tickValues: [30, 70] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([70, 20]);
  });

  it("an upper bound from tickValues beyond the data is kept", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, domain: [0], tickValues: [0, 40, 80, 120] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([120, 0]);
  });

  it("an upper bound from tickValues is not niced", () => {
    const yScale = transform({
      yAxes: [{ ...yAxis, domain: [0], tickValues: [0, 50, 115] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([115, 0]);
  });

  it("a one-ended domain.y takes the other end from tickValues", () => {
    const yScale = transform({
      domain: { y: [10] },
      yAxes: [{ ...yAxis, tickValues: [30, 70] }],
    }).yAxes[0].yScale;

    expect(yScale.domain()).toEqual([70, 10]);
  });
});

describe("domainPadding in a horizontal chart", () => {
  it("pads the value axis and the category axis", () => {
    const { xScale, yAxes } = transformHorizontalInputData({
      data: [
        { category: "a", value: 10 },
        { category: "b", value: -5 },
        { category: "c", value: 20 },
      ],
      xKey: "category",
      yKeys: ["value"],
      outputWindow: { xMin: 0, xMax: 500, yMin: 0, yMax: 300 },
      xAxis,
      yAxes: [{ ...yAxis, yKeys: ["value"] }],
      domainPadding: { left: 25, right: 50, top: 20, bottom: 40 },
    });

    // The value domain includes zero: [-5, 20].
    expect(xScale(-5)).toBeCloseTo(25, 9);
    expect(xScale(20)).toBeCloseTo(450, 9);
    expect(yAxes[0].yScale(0)).toBeCloseTo(20, 9);
    expect(yAxes[0].yScale(2)).toBeCloseTo(260, 9);
  });
});

describe("a user-given y domain with padding", () => {
  const SEED = 20261023;
  const bound = fc.double({ min: -1000, max: 1000, noNaN: true });
  const padding = fc.double({ min: 0, max: 40, noNaN: true });

  it("puts both given bounds exactly at the padded plot edges", () => {
    fc.assert(
      fc.property(bound, bound, padding, padding, (a, b, top, bottom) => {
        fc.pre(Math.abs(a - b) > 1e-3);
        const [low, high] = a < b ? [a, b] : [b, a];
        const yScale = transform({
          domain: { y: [low, high] },
          domainPadding: { top, bottom },
        }).yAxes[0].yScale;

        expect(Math.abs(yScale(high) - top)).toBeLessThan(1e-9);
        expect(Math.abs(yScale(low) - (300 - bottom))).toBeLessThan(1e-9);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("keeps a given lower bound exactly and the data inside the plot", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 2, noNaN: true }),
        padding,
        padding,
        (low, top, bottom) => {
          const yScale = transform({
            domain: { y: [low] },
            domainPadding: { top, bottom },
          }).yAxes[0].yScale;

          expect(Math.abs(yScale(low) - (300 - bottom))).toBeLessThan(1e-9);
          expect(yScale(97)).toBeGreaterThanOrEqual(top - 1e-9);
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });
});
