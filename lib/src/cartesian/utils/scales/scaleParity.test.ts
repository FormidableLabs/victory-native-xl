import { describe, expect, it } from "vitest";
import { scaleLinear, scaleLog } from "d3-scale";
import type {
  ChartScaleFactory,
  InputDatum,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

// Preset output recorded before custom scale factories. Each case runs a
// whole transform with a "linear" or "log" axis and records the scale's
// domain and range and the output pixels: padding extension, nice, domain
// defaults and gaps. The factory equivalents (`() => scaleLinear()`,
// `() => scaleLog()`) must reproduce these numbers exactly, so they are
// compared with RECORDED, not with the preset run.

type Datum = { x: number; y: number | null };
type AxisScale = "linear" | "log";
// A preset, or a factory.
type ScaleInput = AxisScale | ChartScaleFactory;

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

/** The y axis case: `scale` is the y axis's `scale`. */
const vertical = (scale: ScaleInput, options: VerticalOptions) => {
  const { yAxes } = transformInputData<Datum, "x", "y">({
    data: points([3, 97]),
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    xAxis,
    ...options,
    yAxes: [{ ...yAxis, ...options.yAxes?.[0], scale }],
  });
  const { yScale, yData } = yAxes[0];
  return {
    domain: yScale.domain(),
    range: yScale.range(),
    o: yData.y!.o,
  };
};

/** The x axis case: `scale` is the x axis's `scale`. */
const verticalX = (scale: ScaleInput, options: VerticalOptions) => {
  const { xScale, ox } = transformInputData<Datum, "x", "y">({
    data: points([3, 97]),
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    yAxes: [yAxis],
    ...options,
    xAxis: { ...xAxis, scale },
  });
  return { domain: xScale.domain(), range: xScale.range(), o: ox };
};

type HDatum = { cat: string; v: number | null };
type HorizontalOptions = Partial<
  Parameters<typeof transformHorizontalInputData<HDatum, "cat", "v">>[0]
>;

/** The horizontal value axis (x) case. */
const horizontal = (
  scale: ScaleInput,
  values: (number | null)[],
  options: HorizontalOptions,
) => {
  const { xScale, yAxes } = transformHorizontalInputData<HDatum, "cat", "v">({
    data: values.map((v, i) => ({ cat: `c${i}`, v })),
    xKey: "cat",
    yKeys: ["v"],
    outputWindow: OUTPUT_WINDOW,
    yAxes: [{ ...yAxis, yKeys: ["v"] }],
    ...options,
    xAxis: { ...xAxis, scale },
  });
  return {
    domain: xScale.domain(),
    range: xScale.range(),
    o: yAxes[0].yData.v!.o,
  };
};

const PARITY_CASES = {
  "y: data, niced": (s: ScaleInput) => vertical(s, {}),
  "y: 25 px padding extends the domain": (s: ScaleInput) =>
    vertical(s, { domainPadding: 25 }),
  "y: uneven padding": (s: ScaleInput) =>
    vertical(s, { domainPadding: { top: 10, bottom: 40 } }),
  "y: padding wider than the range": (s: ScaleInput) =>
    vertical(s, { domainPadding: { top: 200, bottom: 200 } }),
  "y: user domain kept as given": (s: ScaleInput) =>
    vertical(s, { domain: { y: [2, 120] } }),
  "y: one user end, one niced": (s: ScaleInput) =>
    vertical(s, { domain: { y: [2] } }),
  "y: single value": (s: ScaleInput) => vertical(s, { data: points([40, 40]) }),
  "y: all missing": (s: ScaleInput) =>
    vertical(s, { data: points([null, null]) }),
  "y: values at and below zero are gaps on log": (s: ScaleInput) =>
    vertical(s, { data: points([5, 0, -3, 50, null]) }),
  "y: viewport": (s: ScaleInput) => vertical(s, { viewport: { y: [10, 50] } }),
  "y: viewport with padding": (s: ScaleInput) =>
    vertical(s, { viewport: { y: [10, 50] }, domainPadding: 20 }),
  "x: data with padding": (s: ScaleInput) =>
    verticalX(s, { data: points([3, 97, 40, 8]), domainPadding: 15 }),
  "x: viewport": (s: ScaleInput) =>
    verticalX(s, { data: points([3, 97, 40, 8]), viewport: { x: [2, 3] } }),
  "horizontal value axis: user domain with padding": (s: ScaleInput) =>
    horizontal(s, [10, 100, 900], {
      domain: { x: [1, 1000] },
      domainPadding: 10,
    }),
  "horizontal value axis: data": (s: ScaleInput) =>
    horizontal(s, [10, 100, 900], {}),
} satisfies Record<string, (s: ScaleInput) => unknown>;
type ParityCase = keyof typeof PARITY_CASES;
const isParityCase = (name: string): name is ParityCase => name in PARITY_CASES;
const PARITY_NAMES = Object.keys(PARITY_CASES).filter(isParityCase);

type Recorded = {
  domain: number[];
  range: number[];
  o: (number | null | undefined)[];
};

// The horizontal log "data" case was NaN (the domain included 0) until the
// log preset left 0 out.
const RECORDED: Record<
  keyof typeof PARITY_CASES,
  Record<AxisScale, Recorded>
> = {
  "y: data, niced": {
    linear: {
      domain: [100, 0],
      range: [0, 300],
      o: [291, 9.000000000000007],
    },
    log: {
      domain: [100, 1],
      range: [0, 300],
      o: [228.43181179205064, 1.984239860063286],
    },
  },
  "y: 25 px padding extends the domain": {
    linear: {
      domain: [110.00000000000001, -10.000000000000009],
      range: [0, 300],
      o: [267.5, 32.500000000000014],
    },
    log: {
      domain: [158.48931924611153, 0.6309573444801929],
      range: [0, 300],
      o: [215.3598431600422, 26.65353321671946],
    },
  },
  "y: uneven padding": {
    linear: {
      domain: [104, -15.999999999999993],
      range: [0, 300],
      o: [252.50000000000003, 17.500000000000004],
    },
    log: {
      domain: [120.22644346174135, 0.4786300923226385],
      range: [0, 300],
      o: [200.35984316004223, 11.653533216719413],
    },
  },
  "y: padding wider than the range": {
    linear: {
      domain: [100, 0],
      range: [150, 150],
      o: [150, 150],
    },
    log: {
      domain: [100, 1],
      range: [150, 150],
      o: [150, 150],
    },
  },
  "y: user domain kept as given": {
    linear: {
      domain: [120, 2],
      range: [0, 300],
      o: [297.4576271186441, 58.47457627118645],
    },
    log: {
      domain: [120, 2],
      range: [0, 300],
      o: [270.2908412851232, 15.590829817448137],
    },
  },
  "y: one user end, one niced": {
    linear: {
      domain: [100, 2],
      range: [0, 300],
      o: [296.9387755102041, 9.183673469387765],
    },
    log: {
      domain: [100, 2],
      range: [0, 300],
      o: [268.90623284585297, 2.335815058534574],
    },
  },
  "y: single value": {
    linear: {
      domain: [41, 39],
      range: [0, 300],
      o: [150, 150],
    },
    log: {
      domain: [1000, 1],
      range: [0, 300],
      o: [139.79400086720375, 139.79400086720375],
    },
  },
  "y: all missing": {
    linear: {
      domain: [1, -1],
      range: [0, 300],
      o: [null, null],
    },
    log: {
      domain: [10, 1],
      range: [0, 300],
      o: [null, null],
    },
  },
  "y: values at and below zero are gaps on log": {
    linear: {
      domain: [50, -5],
      range: [0, 300],
      o: [245.45454545454544, 272.7272727272727, 289.09090909090907, 0, null],
    },
    // The bound ≤ 0 becomes the smallest positive value (5), niced.
    log: {
      domain: [100, 1],
      range: [0, 300],
      o: [195.1544993495972, null, null, 45.154499349597224, null],
    },
  },
  "y: viewport": {
    linear: {
      domain: [100, 0],
      range: [-375, 375],
      o: [352.5, -352.5],
    },
    log: {
      domain: [100, 1],
      range: [-129.20296742201808, 729.2029674220181],
      o: [524.4211090762225, -123.52535651524333],
    },
  },
  "y: viewport with padding": {
    linear: {
      domain: [100, 0],
      range: [-305, 345],
      o: [325.5, -285.49999999999994],
    },
    log: {
      domain: [100, 1],
      range: [-91.97590509908233, 651.9759050990823],
      o: [474.4982945327261, -87.05530897987755],
    },
  },
  "x: data with padding": {
    linear: {
      domain: [0.8333333333333334, 4.166666666666667],
      range: [0, 300],
      o: [14.999999999999996, 104.99999999999997, 194.99999999999997, 285],
    },
    log: {
      domain: [0.9258747122872905, 4.320238955569224],
      range: [0, 300],
      o: [14.999999999999995, 150, 228.96993759735608, 285],
    },
  },
  "x: viewport": {
    linear: {
      domain: [1, 4],
      range: [-300, 600],
      o: [-300, -2.842170943040401e-14, 300, 600],
    },
    log: {
      domain: [1, 4],
      range: [-512.8533874054366, 512.8533874054366],
      o: [-512.8533874054366, 0, 300, 512.8533874054366],
    },
  },
  "horizontal value axis: user domain with padding": {
    linear: {
      domain: [-34.67857142857143, 1035.6785714285716],
      range: [0, 300],
      o: [12.522522522522523, 37.747747747747745, 261.971971971972],
    },
    log: {
      domain: [0.7813707376518094, 1279.8022139979546],
      range: [0, 300],
      o: [103.33333333333333, 196.66666666666666, 285.72930088100367],
    },
  },
  "horizontal value axis: data": {
    linear: {
      domain: [0, 900],
      range: [0, 300],
      o: [3.3333333333333335, 33.33333333333333, 300],
    },
    // The log preset leaves 0 out, as a log factory does.
    log: {
      domain: [10, 900],
      range: [0, 300],
      o: [0, 153.5121657373375, 300],
    },
  },
};

describe("preset output parity record", () => {
  describe.each(["linear", "log"] as const)("%s", (scale) => {
    it.each(PARITY_NAMES)("%s", (name) => {
      expect(PARITY_CASES[name](scale)).toEqual(RECORDED[name][scale]);
    });
  });
});

const FACTORIES: Record<AxisScale, ChartScaleFactory> = {
  linear: () => scaleLinear(),
  log: () => scaleLog(),
};

describe("factory output parity", () => {
  describe.each(["linear", "log"] as const)("() => scale %s", (scale) => {
    it.each(PARITY_NAMES)("%s", (name) => {
      expect(PARITY_CASES[name](FACTORIES[scale])).toEqual(
        RECORDED[name][scale],
      );
    });
  });

  it("the log preset leaves 0 out of a horizontal value axis domain, through axisScales too", () => {
    const { xScale, yAxes } = transformHorizontalInputData<HDatum, "cat", "v">({
      data: [10, 100, 900].map((v, i) => ({ cat: `c${i}`, v })),
      xKey: "cat",
      yKeys: ["v"],
      outputWindow: OUTPUT_WINDOW,
      yAxes: [{ ...yAxis, yKeys: ["v"] }],
      xAxis,
      axisScales: { xAxisScale: "log" },
    });

    expect(xScale.domain()).toEqual([10, 900]);
    expect(yAxes[0].yData.v!.o).toEqual(
      RECORDED["horizontal value axis: data"].log.o,
    );
  });

  it("a log factory leaves 0 out of a horizontal value axis domain", () => {
    const result = PARITY_CASES["horizontal value axis: data"](FACTORIES.log);
    const [d0 = NaN, d1 = NaN] = result.domain;

    expect(Math.min(d0, d1)).toBeGreaterThan(0);
    expect(result.o.every((o) => typeof o === "number" && isFinite(o))).toBe(
      true,
    );
  });
});

type TickOptions = VerticalOptions & { axis: "x" | "y" };

// Ticks are not in RECORDED: compare a live preset run with the factory run.
const TICK_CASES: Record<string, TickOptions> = {
  "y: data": { axis: "y" },
  "y: padding": { axis: "y", domainPadding: 25 },
  "y: user domain": { axis: "y", domain: { y: [2, 120] } },
  "y: reversed user domain": { axis: "y", domain: { y: [120, 2] } },
  "y: viewport": { axis: "y", viewport: { y: [10, 50] } },
  "y: single value": { axis: "y", data: points([40, 40]) },
  "y: all missing": { axis: "y", data: points([null, null]) },
  "x: padding": {
    axis: "x",
    data: points([3, 97, 40, 8]),
    domainPadding: 15,
  },
  "x: viewport": {
    axis: "x",
    data: points([3, 97, 40, 8]),
    viewport: { x: [2, 3] },
  },
};

const ticks = (scale: ScaleInput, { axis, ...options }: TickOptions) => {
  const result = transformInputData<Datum, "x", "y">({
    data: points([3, 97]),
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    ...options,
    xAxis: axis === "x" ? { ...xAxis, scale } : xAxis,
    yAxes: [axis === "y" ? { ...yAxis, scale } : yAxis],
  });
  const [{ yScale, yTicksNormalized, yData }] = result.yAxes;
  return {
    xTicks: result.xTicksNormalized,
    yTicks: yTicksNormalized,
    xDomain: result.xScale.domain(),
    yDomain: yScale.domain(),
    ox: result.ox,
    oy: yData.y!.o,
  };
};

describe("factory tick parity", () => {
  describe.each(["linear", "log"] as const)("() => scale %s", (scale) => {
    it.each(Object.keys(TICK_CASES))("%s", (name) => {
      const options = TICK_CASES[name]!;
      expect(ticks(FACTORIES[scale], options)).toEqual(ticks(scale, options));
    });
  });
});
