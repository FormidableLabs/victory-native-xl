import { describe, expect, it, vi } from "vitest";
import type {
  AxisLabelValue,
  InputDatum,
  InputFieldType,
  ValueOf,
  XAxisPropsWithDefaults,
  YAxisPropsWithDefaults,
} from "../../../types";
import type { ChartPressState } from "../../hooks/useChartPressState";
import {
  applyChartPressTouch,
  getChartPressTouchContext,
} from "../press/applyChartPressTouch";
import { getTouchDomainEndpoints } from "../press/getTouchDomainValue";
import { transformHorizontalInputData } from "./transformHorizontalInputData";
import { transformInputData } from "./transformInputData";
import { fakeSharedValue as shared } from "../../../../test/utils/fakeSharedValue";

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

const JAN_1 = new Date(Date.UTC(2026, 0, 1));
const JAN_2 = new Date(Date.UTC(2026, 0, 2));
const JAN_11 = new Date(Date.UTC(2026, 0, 11));
const DATE_DATA = [
  { x: JAN_1, y: 1 },
  { x: JAN_2, y: 2 },
  { x: JAN_11, y: 3 },
];

const transformDates = (
  data: { x: InputFieldType | Date; y: number }[] = DATE_DATA,
  formatXLabel: (label: AxisLabelValue) => string = xAxis.formatXLabel,
) =>
  transformInputData({
    data,
    xKey: "x",
    yKeys: ["y"],
    outputWindow: OUTPUT_WINDOW,
    xAxis: { ...xAxis, formatXLabel },
    yAxes: [{ ...yAxis, yKeys: ["y"] }],
  });

/**
 * What Worklets' `createSerializable` does to a value written to a shared
 * value: it walks plain objects and arrays and throws on a `Date`
 * ("[Worklets] Cannot copy value of type `Date`").
 */
const copyToUiRuntime = (value: unknown, path = "value"): void => {
  if (value instanceof Date) {
    throw new Error(`Cannot copy value of type \`Date\` at ${path}`);
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => copyToUiRuntime(item, `${path}[${i}]`));
  } else if (typeof value === "object" && value !== null) {
    Object.entries(value).forEach(([key, item]) =>
      copyToUiRuntime(item, `${path}.${key}`),
    );
  }
};

const createState = (): ChartPressState<{ x: number; y: { y: number } }> => ({
  isActive: shared(false),
  isSelected: shared(false),
  matchedIndex: shared(-1),
  x: { value: shared(0), position: shared(0) },
  y: { y: { value: shared(0), position: shared(0) } },
  yIndex: shared(-1),
});

describe("Date x values at the UI-thread boundary", () => {
  it("publishes tData the UI runtime can copy", () => {
    const { ix, ox, y } = transformDates();

    // CartesianChart writes { ix, ox, y } to the tData shared value on mount.
    expect(() => copyToUiRuntime({ ix, ox, y })).not.toThrow();
  });

  it("holds epoch ms in tData.ix, so points' xValue holds ms", () => {
    const { ix } = transformDates();

    expect(ix).toEqual([JAN_1.getTime(), JAN_2.getTime(), JAN_11.getTime()]);
  });

  it("writes epoch ms into press state x", () => {
    const { ix, ox, y, yAxes } = transformDates();
    const state = createState();
    const ctx = getChartPressTouchContext(
      { ix, ox, y },
      {
        orientation: "vertical",
        yKeys: ["y"],
        valueAxis: getTouchDomainEndpoints(yAxes[0].yScale, yAxes[0].scaleType),
      },
    );

    applyChartPressTouch(state, ox[1]!, 100, ctx);

    expect(state.matchedIndex.value).toBe(1);
    expect(state.x.value.value).toBe(JAN_2.getTime());
  });

  it("turns an Invalid Date into NaN", () => {
    const { ix } = transformDates([
      { x: JAN_1, y: 1 },
      { x: new Date("not a date"), y: 2 },
    ]);

    expect(ix[0]).toBe(JAN_1.getTime());
    expect(ix[1]).toBeNaN();
  });

  it("keeps index spacing and input order without a time scale", () => {
    const { isNumericalData, ox, ix } = transformDates([
      { x: JAN_11, y: 3 },
      { x: JAN_1, y: 1 },
      { x: JAN_2, y: 2 },
    ]);

    expect(isNumericalData).toBe(false);
    expect(ox).toEqual([0, 250, 500]);
    expect(ix).toEqual([JAN_11.getTime(), JAN_1.getTime(), JAN_2.getTime()]);
  });

  it("gives formatXLabel a Date rebuilt from the ms", () => {
    const formatXLabel = vi.fn((label: unknown) => String(label));
    transformDates(DATE_DATA, formatXLabel);

    const labels = formatXLabel.mock.calls.map(([label]) => label);
    expect(labels.length).toBeGreaterThan(0);
    labels.forEach((label) => expect(label).toBeInstanceOf(Date));
    expect(
      labels.map((label) => (label instanceof Date ? label.getTime() : label)),
    ).toEqual(expect.arrayContaining([JAN_1.getTime(), JAN_11.getTime()]));
  });

  it("flags a Date column, and not a number or string column", () => {
    expect(transformDates().isDateColumn).toBe(true);
    expect(
      transformDates([
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]).isDateColumn,
    ).toBe(false);
    expect(
      transformDates([
        { x: "a", y: 1 },
        { x: "b", y: 2 },
      ]).isDateColumn,
    ).toBe(false);
  });

  it("leaves number and string columns as they are", () => {
    expect(
      transformDates([
        { x: 3, y: 1 },
        { x: 1, y: 2 },
      ]).ix,
    ).toEqual([1, 3]);
    expect(
      transformDates([
        { x: "b", y: 1 },
        { x: "a", y: 2 },
      ]).ix,
    ).toEqual(["b", "a"]);
  });

  describe("on a horizontal chart (Date categories)", () => {
    const transformHorizontalDates = (
      formatYLabel: (label: AxisLabelValue) => string = yAxis.formatYLabel,
    ) =>
      transformHorizontalInputData({
        data: DATE_DATA,
        xKey: "x",
        yKeys: ["y"],
        outputWindow: OUTPUT_WINDOW,
        xAxis,
        yAxes: [{ ...yAxis, yKeys: ["y"], formatYLabel }],
      });

    it("publishes ms the UI runtime can copy", () => {
      const { ix, ox, y, isDateColumn } = transformHorizontalDates();

      expect(ix).toEqual([JAN_1.getTime(), JAN_2.getTime(), JAN_11.getTime()]);
      expect(isDateColumn).toBe(true);
      expect(() => copyToUiRuntime({ ix, ox, y })).not.toThrow();
    });

    it("gives the category labels Dates rebuilt from the ms", () => {
      const formatYLabel = vi.fn((label: unknown) => String(label));
      transformHorizontalDates(formatYLabel);

      expect(formatYLabel).toHaveBeenCalled();
      formatYLabel.mock.calls.forEach(([label]) =>
        expect(label).toBeInstanceOf(Date),
      );
    });
  });
});
