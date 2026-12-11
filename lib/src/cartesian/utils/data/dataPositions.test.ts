import { describe, expect, it } from "vitest";
import { dataPositions } from "./dataPositions";

describe("dataPositions", () => {
  const data = {
    ox: [10, 20, 30],
    y: { a: { o: [1, 2, 3] }, b: { o: [4, null, 6] } },
  };

  it("gives the category positions from ox", () => {
    expect(dataPositions(data, ["a", "b"]).categoryPositions()).toEqual([
      10, 20, 30,
    ]);
  });

  it("gives the value positions of the listed y keys, in key order", () => {
    expect(dataPositions(data, ["b", "a"]).valuePositions()).toEqual([
      4,
      null,
      6,
      1,
      2,
      3,
    ]);
    expect(dataPositions(data, ["a"]).valuePositions()).toEqual([1, 2, 3]);
  });
});
