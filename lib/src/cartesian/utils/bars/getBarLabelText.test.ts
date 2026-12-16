import { describe, expect, it } from "vitest";
import type { MaybeNumber } from "../../../types";
import { getBarLabelText } from "./getBarLabelText";

const context = { datumIndex: 0, seriesIndex: 0, xValue: "a" };

describe("getBarLabelText", () => {
  it("keeps zero values visible by default", () => {
    expect(getBarLabelText(0, undefined, context)).toBe("0");
  });

  it("hides nullish values by default", () => {
    expect(getBarLabelText(null, undefined, context)).toBe("");
    expect(getBarLabelText(undefined, undefined, context)).toBe("");
  });

  it("passes MaybeNumber values to the formatter", () => {
    const values: MaybeNumber[] = [];
    const formatLabel = (value: MaybeNumber) => {
      values.push(value);
      return value == null ? "missing" : `${value}%`;
    };

    expect(getBarLabelText(0, formatLabel, context)).toBe("0%");
    expect(getBarLabelText(null, formatLabel, context)).toBe("missing");
    expect(getBarLabelText(undefined, formatLabel, context)).toBe("missing");
    expect(values).toEqual([0, null, undefined]);
  });

  it("passes the label context as the second argument", () => {
    const calls: unknown[][] = [];
    getBarLabelText(
      4,
      (...args) => {
        calls.push(args);
        return "";
      },
      context,
    );
    expect(calls).toEqual([[4, context]]);
  });
});
