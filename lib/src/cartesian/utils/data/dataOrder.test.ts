import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  getDataOrder,
  sortByX,
  toDataIndex,
  toSortedPosition,
} from "./dataOrder";

type Row = { x: number; id: number };

// Repeated, negative and non-finite x, as a chart may get.
const rowsArbitrary = fc
  .array(
    fc.oneof(
      fc.integer({ min: -3, max: 3 }),
      fc.constantFrom(NaN, Infinity, -Infinity),
    ),
    { maxLength: 12 },
  )
  .map((xs) => xs.map((x, id): Row => ({ x, id })));

describe("sortByX", () => {
  it("draws the order the in-place row sort drew, and leaves data alone", () => {
    fc.assert(
      fc.property(rowsArbitrary, (rows) => {
        const before = [...rows];
        const rowSort = [...rows].sort((a, b) => a.x - b.x);
        const { sorted, toData } = sortByX(rows, (row) => row.x);

        expect(sorted).toEqual(rowSort);
        expect(rows).toEqual(before);
        expect(
          sorted.map((_, position) => rows[toData?.[position] ?? position]),
        ).toEqual(sorted);
        if (toData) {
          expect(toData.some((index, position) => index !== position)).toBe(
            true,
          );
        }
      }),
      { seed: 20261121, numRuns: 500 },
    );
  });
});

describe("getDataOrder", () => {
  it("maps both ways and keys each data index with its own x", () => {
    fc.assert(
      fc.property(rowsArbitrary, (rows) => {
        const { sorted, toData } = sortByX(rows, (row) => row.x);
        if (!toData) return;
        const order = getDataOrder(
          toData,
          sorted.map((row) => row.x),
        );

        rows.forEach((row, index) => {
          const position = toSortedPosition(order, index);
          expect(sorted[position]).toBe(row);
          expect(toDataIndex(order, position)).toBe(index);
          expect(order.keys[index]).toBe(row.x);
        });
        expect(toDataIndex(order, -1)).toBe(-1);
        expect(toSortedPosition(order, -1)).toBe(-1);
      }),
      { seed: 20261121, numRuns: 500 },
    );
  });
});
