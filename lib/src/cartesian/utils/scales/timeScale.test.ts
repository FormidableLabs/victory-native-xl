import { scaleLinear, scaleUtc } from "d3-scale";
import { describe, expect, it, vi } from "vitest";
import type {
  InputDatum,
  InputFieldType,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import { buildChartAxis } from "../../hooks/useBuildChartAxis";
import { getCoveredTicks } from "../axis/axisTransform";
import { getDateColumnWarning } from "../data/dateColumn";
import { getXAxisTicks } from "../axis/getXAxisTicks";
import {
  formatTimeLabel,
  formatUtcLabel,
  getNonTemporalIndex,
  getTimeScaleWarning,
  widenTimeDomain,
} from "./timeScale";
import { getXTickGenerator, scaleTicks, utcTicks } from "../axis/tickGenerator";
import { transformHorizontalInputData } from "../data/transformHorizontalInputData";
import { transformInputData } from "../data/transformInputData";

vi.mock("react-native", () => ({
  StyleSheet: {
    hairlineWidth: 1,
  },
}));

const DAY = 86_400_000;
const OUTPUT_WINDOW = { xMin: 0, xMax: 500, yMin: 0, yMax: 300 };

const xAxis = {
  lineColor: "hsla(0, 0%, 0%, 0.25)",
  lineWidth: 0.5,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "bottom",
  yAxisSide: "left",
  labelPosition: "outset",
  formatXLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
} satisfies XAxisPropsWithDefaults<never, never>;

const yAxis = {
  lineColor: "hsla(0, 0%, 0%, 0.25)",
  lineWidth: 0.5,
  tickCount: 5,
  labelOffset: 0,
  axisSide: "left",
  labelPosition: "outset",
  formatYLabel: (label: ValueOf<InputDatum>) => String(label),
  labelColor: "#000000",
  yKeys: [],
  domain: null,
} satisfies YAxisPropsWithDefaults<never, never>;

const JAN_1 = Date.UTC(2026, 0, 1);
const JAN_2 = Date.UTC(2026, 0, 2);
const JAN_11 = Date.UTC(2026, 0, 11);

type XAxisOverrides = Partial<XAxisPropsWithDefaults<never, never>>;

const transform = (
  xs: (InputFieldType | Date)[],
  overrides: XAxisOverrides = {},
  extra: { domain?: { x?: [number] | [number, number] } } = {},
) =>
  transformInputData({
    data: xs.map((x, i) => ({ x, y: i + 1 })),
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    xAxis: { ...xAxis, ...overrides },
    yAxes: [{ ...yAxis, yKeys: ["y"] }],
    ...extra,
  });

const fraction = (ox: number[], i: number) =>
  (ox[i]! - ox[0]!) / (ox.at(-1)! - ox[0]!);

describe("time and utc x scales", () => {
  describe("positions", () => {
    it("spaces a Date column by time under utc (#683's fixture)", () => {
      const { ox, ix, xScale, isNumericalData } = transform(
        [new Date(JAN_1), new Date(JAN_2), new Date(JAN_11)],
        { scale: "utc" },
      );

      expect(isNumericalData).toBe(true);
      expect(ix).toEqual([JAN_1, JAN_2, JAN_11]);
      expect(fraction(ox, 1)).toBeCloseTo(0.1, 9);
      ix.forEach((ms, i) => expect(ox[i]).toBe(xScale(Number(ms))));
    });

    it("spaces an epoch-ms column by time under utc", () => {
      const { ox } = transform([JAN_1, JAN_2, JAN_11], { scale: "utc" });

      expect(fraction(ox, 1)).toBeCloseTo(0.1, 9);
    });

    it("spaces a Date column by time under time", () => {
      const { ox } = transform(
        [new Date(JAN_1), new Date(JAN_2), new Date(JAN_11)],
        { scale: "time" },
      );

      expect(fraction(ox, 1)).toBeCloseTo(0.1, 9);
    });

    it("sorts a temporal column by ms, Dates and numbers mixed", () => {
      const { ix } = transform([new Date(JAN_11), JAN_1, new Date(JAN_2)], {
        scale: "utc",
      });

      expect(ix).toEqual([JAN_1, JAN_2, JAN_11]);
    });

    it("keeps index spacing for a Date column without a time scale", () => {
      const { ox, isNumericalData } = transform([
        new Date(JAN_1),
        new Date(JAN_2),
        new Date(JAN_11),
      ]);

      expect(isNumericalData).toBe(false);
      expect(fraction(ox, 1)).toBeCloseTo(0.5, 9);
    });
  });

  describe("classification", () => {
    it("falls back to today's rule when a value is not temporal", () => {
      const result = transform(
        [new Date(JAN_1), new Date("not a date"), new Date(JAN_11)],
        { scale: "utc" },
      );

      expect(result.isNumericalData).toBe(false);
      expect(result.nonTemporalIndex).toBe(1);
      expect(result.ix[0]).toBe(JAN_1);
      expect(result.ix[1]).toBeNaN();
    });

    it.each([Infinity, Number.NaN])(
      "keeps index spacing and input order for epoch ms with %s",
      (bad) => {
        const result = transform([JAN_11, bad, JAN_1], { scale: "utc" });

        expect(result.isNumericalData).toBe(false);
        expect(result.nonTemporalIndex).toBe(1);
        expect(result.ix).toEqual([JAN_11, bad, JAN_1]);
        expect(result.ox).toEqual([0, 250, 500]);
        expect(result.xTicksNormalized).toEqual([0, 1, 2]);
      },
    );

    it("treats a string column under utc as categorical", () => {
      const result = transform(["a", "b"], { scale: "utc" });

      expect(result.isNumericalData).toBe(false);
      expect(result.nonTemporalIndex).toBe(0);
    });

    it("finds the first value a time scale cannot place", () => {
      expect(getNonTemporalIndex([new Date(JAN_1), JAN_2])).toBe(-1);
      expect(getNonTemporalIndex([JAN_1, Number.NaN])).toBe(1);
      expect(getNonTemporalIndex([JAN_1, Infinity])).toBe(1);
      expect(getNonTemporalIndex([JAN_1, "2026-01-02"])).toBe(1);
      expect(getNonTemporalIndex([])).toBe(-1);
    });

    it("reports no non-temporal index without a time scale", () => {
      expect(transform(["a", "b"]).nonTemporalIndex).toBe(-1);
    });
  });

  describe("domain", () => {
    it("widens a one-value utc domain by a day each side", () => {
      const { xScale } = transform([new Date(JAN_2)], { scale: "utc" });

      expect(xScale.domain()).toEqual([JAN_1, JAN_2 + DAY]);
    });

    it("widens by a calendar day (UTC here: 24 h)", () => {
      expect(widenTimeDomain("utc", JAN_2)).toEqual([JAN_1, JAN_2 + DAY]);
      expect(widenTimeDomain("time", JAN_2)).toEqual([JAN_1, JAN_2 + DAY]);
    });

    it("keeps ±1 for a one-value number column without a time scale", () => {
      const { xScale } = transform([5]);

      expect(xScale.domain()).toEqual([4, 6]);
    });

    it("takes domain.x and tickValues in ms", () => {
      expect(
        transform(
          [JAN_2],
          { scale: "utc" },
          { domain: { x: [JAN_1, JAN_11] } },
        ).xScale.domain(),
      ).toEqual([JAN_1, JAN_11]);
      expect(
        transform([JAN_2], {
          scale: "utc",
          tickValues: [JAN_1, JAN_11],
        }).xScale.domain(),
      ).toEqual([JAN_1, JAN_11]);
    });
  });

  describe("ticks", () => {
    it("generates the d3 utc scale's ticks for the visible domain", () => {
      const { xScale, xTicksNormalized } = transform(
        [new Date(JAN_1), new Date(JAN_2), new Date(JAN_11)],
        { scale: "utc" },
      );
      const [d0 = NaN, d1 = NaN] = xScale.domain();
      const expected = scaleUtc()
        .domain([new Date(d0), new Date(d1)])
        .ticks(5)
        .map(Number);

      expect(xTicksNormalized).toEqual(expected);
      xTicksNormalized.forEach((tick) => {
        expect(tick).toBeGreaterThanOrEqual(d0);
        expect(tick).toBeLessThanOrEqual(d1);
        expect(new Date(tick).getUTCHours()).toBe(0);
      });
    });

    it("keeps today's ticks for a number column", () => {
      const { xScale, xTicksNormalized } = transform([0, 3, 10]);

      expect(xTicksNormalized).toEqual(xScale.ticks(5));
    });

    it("gives getXAxisTicks the generator; the default is the scale's ticks", () => {
      const scale = scaleLinear([JAN_1, JAN_11], [0, 500]);
      const args = {
        isNumericalData: true,
        ix: [JAN_1, JAN_11],
        tickCount: 5,
        xScale: scale,
      };

      expect(getXAxisTicks(args)).toEqual(scale.ticks(5));
      expect(getXAxisTicks({ ...args, generateTicks: utcTicks })).toEqual(
        utcTicks(scale, scale.domain(), 5),
      );
      expect(getXAxisTicks({ ...args, generateTicks: scaleTicks })).toEqual(
        scale.ticks(5),
      );
    });

    it("picks the generator from the resolved scale", () => {
      expect(getXTickGenerator({ kind: "utc" })).toBe(utcTicks);
      expect(getXTickGenerator({ kind: "linear" })).toBe(scaleTicks);
      expect(getXTickGenerator({ kind: "log" })).toBe(scaleTicks);
    });

    it("covers a live transform with utc ticks", () => {
      // Two days visible: day ticks, extended half a span each side.
      const scale = scaleLinear([JAN_1, JAN_1 + 2 * DAY], [0, 200]);
      const covered = getCoveredTicks(scale, 2, utcTicks);
      const visible = utcTicks(scale, scale.domain(), 2);

      for (const tick of visible) expect(covered).toContain(tick);
      covered.forEach((tick) => expect(new Date(tick).getUTCHours()).toBe(0));
      expect(covered[0]).toBe(JAN_1 - DAY);
      expect(covered.at(-1)).toBe(JAN_1 + 3 * DAY);
    });
  });

  describe("labels", () => {
    it("formats with d3's multi-scale utc format", () => {
      expect(formatUtcLabel(new Date(JAN_1))).toBe("2026");
      expect(formatUtcLabel(JAN_2)).toBe("Fri 02");
      expect(formatUtcLabel(Date.UTC(2026, 2, 1))).toBe("March");
      expect(formatUtcLabel(Date.UTC(2026, 2, 8, 18))).toBe("06 PM");
      expect(formatTimeLabel(JAN_2)).toBe("Fri 02");
      expect(formatUtcLabel("label")).toBe("label");
    });

    it("labels an invalid date as String(label), not d3's 0NaN", () => {
      expect(formatUtcLabel(new Date(NaN))).toBe("Invalid Date");
      expect(formatTimeLabel(new Date(NaN))).toBe("Invalid Date");
      expect(formatUtcLabel(NaN)).toBe("NaN");
      expect(formatTimeLabel(NaN)).toBe("NaN");
    });

    it.each([
      ["utc", formatUtcLabel],
      ["time", formatTimeLabel],
    ] as const)(
      "labels an Invalid Date under a %s fallback as without a scale",
      (scale, defaultFormat) => {
        const labelsOf = (overrides: XAxisOverrides) => {
          const measured: string[] = [];
          transform([new Date(JAN_1), new Date(NaN), new Date(JAN_11)], {
            ...overrides,
            labelRenderer: {
              measure: ({ text }: { text: string }) => {
                measured.push(text);
                return { width: 10, height: 10 };
              },
              render: () => null,
            },
          });
          return measured;
        };

        // buildChartAxis sets the time format as formatXLabel under a scale.
        const scaled = labelsOf({ scale, formatXLabel: defaultFormat });
        expect(scaled[1]).toBe("Invalid Date");
        expect(scaled[1]).toBe(labelsOf({ formatXLabel: undefined })[1]);
      },
    );

    it("measures the default utc format and passes formatXLabel a Date", () => {
      const measured: unknown[] = [];
      const formatXLabel = vi.fn((label: unknown) => formatUtcLabel(label));
      transform([new Date(JAN_1), new Date(JAN_2), new Date(JAN_11)], {
        scale: "utc",
        formatXLabel,
        labelRenderer: {
          measure: ({ text }: { text: string }) => {
            measured.push(text);
            return { width: 10, height: 10 };
          },
          render: () => null,
        },
      });

      formatXLabel.mock.calls.forEach(([label]) =>
        expect(label).toBeInstanceOf(Date),
      );
      expect(measured).toEqual(
        formatXLabel.mock.calls.map(([label]) => formatUtcLabel(label)),
      );
    });

    it("passes formatXLabel the number for an ms column", () => {
      const formatXLabel = vi.fn((label: unknown) => String(label));
      transform([JAN_1, JAN_11], { scale: "utc", formatXLabel });

      formatXLabel.mock.calls.forEach(([label]) =>
        expect(typeof label).toBe("number"),
      );
    });
  });

  describe("buildChartAxis", () => {
    type Datum = { day: Date; sales: number };

    it("defaults formatXLabel to the time format under utc and time", () => {
      expect(
        buildChartAxis<Datum, "day", "sales">({
          xAxis: { scale: "utc" },
          yKeys: ["sales"],
        }).xAxis.formatXLabel,
      ).toBe(formatUtcLabel);
      expect(
        buildChartAxis<Datum, "day", "sales">({
          xAxis: { scale: "time" },
          yKeys: ["sales"],
        }).xAxis.formatXLabel,
      ).toBe(formatTimeLabel);
    });

    it("keeps a user formatXLabel, and today's default otherwise", () => {
      const formatXLabel = (label: Date) => label.toISOString();
      expect(
        buildChartAxis<Datum, "day", "sales">({
          xAxis: { scale: "utc", formatXLabel },
          yKeys: ["sales"],
        }).xAxis.formatXLabel,
      ).toBe(formatXLabel);
      const linear = buildChartAxis<Datum, "day", "sales">({
        xAxis: { scale: "linear" },
        yKeys: ["sales"],
      }).xAxis.formatXLabel;
      expect(linear).not.toBe(formatUtcLabel);
      expect(linear?.(new Date(JAN_1))).toBe(String(new Date(JAN_1)));
    });

    it("keeps today's default format on a horizontal chart", () => {
      expect(
        buildChartAxis<Datum, "day", "sales">({
          xAxis: { scale: "utc" },
          yKeys: ["sales"],
          orientation: "horizontal",
        }).xAxis.formatXLabel,
      ).not.toBe(formatUtcLabel);
    });

    it("converts Date tickValues to ms", () => {
      expect(
        buildChartAxis<Datum, "day", "sales">({
          xAxis: { scale: "utc", tickValues: [new Date(JAN_1), JAN_2] },
          yKeys: ["sales"],
        }).xAxis.tickValues,
      ).toEqual([JAN_1, JAN_2]);
    });
  });

  describe("horizontal charts", () => {
    it("ignores time and utc on the value axis", () => {
      const { xScaleType } = transformHorizontalInputData({
        data: [
          { x: "a", y: 1 },
          { x: "b", y: 2 },
        ],
        xKey: "x",
        yKeys: ["y"],
        outputWindow: OUTPUT_WINDOW,
        xAxis: { ...xAxis, scale: "utc" },
        yAxes: [{ ...yAxis, yKeys: ["y"] }],
      });

      expect(xScaleType).toEqual({ kind: "linear" });
    });
  });

  describe("warnings", () => {
    it("warns once for time on a horizontal chart or a non-temporal column", () => {
      expect(
        getTimeScaleWarning({
          scale: "utc",
          orientation: "horizontal",
          nonTemporalIndex: -1,
        }),
      ).toMatch(/ignored on a horizontal chart/);
      expect(
        getTimeScaleWarning({
          scale: "time",
          orientation: "vertical",
          nonTemporalIndex: 3,
        }),
      ).toMatch(/index 3/);
      expect(
        getTimeScaleWarning({
          scale: "utc",
          orientation: "vertical",
          nonTemporalIndex: -1,
        }),
      ).toBeNull();
      expect(
        getTimeScaleWarning({
          scale: "linear",
          orientation: "horizontal",
          nonTemporalIndex: 0,
        }),
      ).toBeNull();
    });

    it("drops the Date-column hint once a time scale is set", () => {
      expect(
        getDateColumnWarning({
          isDateColumn: true,
          orientation: "vertical",
          timeScale: true,
        }),
      ).toBeNull();
      expect(
        getDateColumnWarning({
          isDateColumn: true,
          orientation: "vertical",
          timeScale: false,
        }),
      ).toMatch(/xAxis.scale/);
    });
  });
});
