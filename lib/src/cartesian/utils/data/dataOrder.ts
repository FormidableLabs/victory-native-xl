import type { InputFieldType } from "../../../types";

/**
 * How the chart's x-sorted copy of `data` maps to the caller's array. The
 * chart draws and hit-tests in sorted positions; every index it takes or
 * reports is an index into `data`.
 */
export type DataOrder = {
  /** Sorted position → index in `data`. */
  toData: readonly number[];
  /** Index in `data` → sorted position. */
  toSorted: readonly number[];
  /** The x values in `data` order: the selection keys. */
  keys: readonly InputFieldType[];
};

/**
 * Sort `data` by numeric x without touching the caller's array. Returns the
 * sorted copy and, when the sort moved a datum, the order from sorted
 * positions to indexes in `data`. Index sorting is stable like sorting the
 * rows, so equal x keep their order.
 */
export const sortByX = <T extends object>(
  data: readonly T[],
  getX: (datum: T) => number,
): { sorted: T[]; toData: number[] | undefined } => {
  const toData = data.map((_, i) => i);
  toData.sort((a, b) => {
    const left = data[a];
    const right = data[b];
    if (left === undefined || right === undefined) return 0;
    return getX(left) - getX(right);
  });
  if (toData.every((index, position) => index === position)) {
    return { sorted: [...data], toData: undefined };
  }
  const sorted: T[] = [];
  for (const index of toData) {
    const datum = data[index];
    if (datum !== undefined) sorted.push(datum);
  }
  return { sorted, toData };
};

/** The full order, from `sortByX`'s `toData` and the sorted x values. */
export const getDataOrder = (
  toData: readonly number[],
  sortedX: readonly InputFieldType[],
): DataOrder => {
  const toSorted: number[] = [];
  const keys: InputFieldType[] = [];
  toData.forEach((index, position) => {
    toSorted[index] = position;
    const key = sortedX[position];
    if (key !== undefined) keys[index] = key;
  });
  return { toData, toSorted, keys };
};

/** A sorted position as an index in `data`; -1 and others pass through. */
export const toDataIndex = (order: DataOrder | undefined, position: number) => {
  "worklet";
  if (!order || position < 0) return position;
  const index = order.toData[position];
  return index === undefined ? position : index;
};

/** An index in `data` as a sorted position; -1 and others pass through. */
export const toSortedPosition = (
  order: DataOrder | undefined,
  index: number,
) => {
  "worklet";
  if (!order || index < 0) return index;
  const position = order.toSorted[index];
  return position === undefined ? index : position;
};
