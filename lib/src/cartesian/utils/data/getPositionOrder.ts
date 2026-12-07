export type PositionOrder = "ascending" | "descending" | "unordered";

/**
 * Whether the finite positions never decrease, never increase, or neither.
 * Non-finite positions are gaps and do not count.
 */
export const getPositionOrder = (
  positions: readonly number[],
): PositionOrder => {
  let ascending = true;
  let descending = true;
  let last: number | undefined;
  for (const position of positions) {
    if (!Number.isFinite(position)) continue;
    if (last !== undefined) {
      if (position < last) ascending = false;
      if (position > last) descending = false;
      if (!ascending && !descending) return "unordered";
    }
    last = position;
  }
  return ascending ? "ascending" : "descending";
};
