import { describe, expect, it } from "vitest";
import { scaleLinear, scaleLog, scaleSqrt } from "d3-scale";
import { isSameScale } from "./isSameScale";

describe("isSameScale", () => {
  it("is false without a previous scale", () => {
    expect(isSameScale(undefined, scaleLinear())).toBe(false);
  });

  it("is true for two scales equal by value", () => {
    const a = scaleLinear().domain([0, 10]).range([0, 100]);
    const b = scaleLinear().domain([0, 10]).range([0, 100]);
    expect(isSameScale(a, b)).toBe(true);
  });

  it("is false for a different domain", () => {
    const a = scaleLinear().domain([0, 10]).range([0, 100]);
    const b = scaleLinear().domain([0, 20]).range([0, 100]);
    expect(isSameScale(a, b)).toBe(false);
  });

  it("is false for a different range", () => {
    const a = scaleLinear().domain([0, 10]).range([0, 100]);
    const b = scaleLinear().domain([0, 10]).range([0, 50]);
    expect(isSameScale(a, b)).toBe(false);
  });

  it("is false for another scale kind over the same domain and range", () => {
    const a = scaleLinear().domain([0, 10]).range([0, 100]);
    const b = scaleSqrt().domain([0, 10]).range([0, 100]);
    expect(isSameScale(a, b)).toBe(false);
  });

  it("is false for scales that place values alike but tick differently", () => {
    const a = scaleLog().base(10).domain([1, 64]).range([200, 0]);
    const b = scaleLog().base(2).domain([1, 64]).range([200, 0]);
    expect(isSameScale(a, b)).toBe(false);
    expect(isSameScale(a, a.copy())).toBe(true);
  });
});
