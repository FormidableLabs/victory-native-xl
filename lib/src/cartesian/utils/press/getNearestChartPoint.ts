import type { CartesianChartOrientation, MaybeNumber } from "../../../types";
import type { PositionOrder } from "../data/getPositionOrder";

const isFiniteNumber = (value: MaybeNumber): value is number => {
  "worklet";
  return typeof value === "number" && Number.isFinite(value);
};

/**
 * The first index whose finite category lies at or past `touch` in the
 * positions' order. Every finite category before it lies before `touch`.
 */
const searchCategory = (
  positions: readonly number[],
  ascending: boolean,
  touch: number,
) => {
  "worklet";
  let low = 0;
  let high = positions.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    let probe = mid;
    while (probe < high && !isFiniteNumber(positions[probe])) probe++;
    const category = positions[probe];
    if (probe === high || category === undefined) {
      high = mid;
      continue;
    }
    if (ascending ? category < touch : category > touch) low = probe + 1;
    else high = mid;
  }
  return low;
};

/**
 * The index of the finite category nearest `touch`, or null when none is
 * finite. A touch halfway between two categories goes to the later datum,
 * and a repeated position to the first datum there. With the order known
 * (`ascending` or `descending`, as `getPositionOrder` gives it) the search
 * is a binary search; otherwise it scans every category.
 */
export const findClosestCategory = (
  positions: readonly number[],
  order: PositionOrder | undefined,
  touch: number,
): number | null => {
  "worklet";
  const n = positions.length;
  if (order === "ascending" || order === "descending") {
    const ascending = order === "ascending";
    // The first finite category at or past `value`.
    const firstAt = (value: number) => {
      let index = searchCategory(positions, ascending, value);
      while (index < n && !isFiniteNumber(positions[index])) index++;
      return index;
    };
    const next = firstAt(touch);
    let previous = next - 1;
    while (previous >= 0 && !isFiniteNumber(positions[previous])) previous--;
    const after = positions[next];
    const before = positions[previous];
    if (before === undefined) return after === undefined ? null : next;
    if (
      after === undefined ||
      Math.abs(touch - before) < Math.abs(after - touch)
    ) {
      return firstAt(before);
    }
    return next;
  }
  let index: number | null = null;
  let best = Infinity;
  for (let d = 0; d < n; d++) {
    const category = positions[d];
    if (!isFiniteNumber(category)) continue;
    const distance = Math.abs(touch - category);
    const tie =
      distance === best && index !== null && category !== positions[index];
    if (distance < best || tie) {
      best = distance;
      index = d;
    }
  }
  return index;
};

/**
 * The datum of the drawn point nearest a canvas point, in screen px: every
 * key's point at every datum whose
 * category and value positions are finite, measured with the zoom scale
 * `k` applied per axis. Ties go to the lowest datum. Null when no point is
 * finite.
 *
 * When the finite categories are sorted (`categoryOrder`), the search
 * starts at the touch's category and walks outward on each side until the
 * category distance alone exceeds the best distance; otherwise it scans
 * every datum.
 */
export const getNearestChartPoint = (
  ctx: {
    orientation: CartesianChartOrientation;
    yKeys: readonly string[];
    categoryPositions: readonly number[];
    categoryOrder?: PositionOrder;
    series: Record<string, { positions: readonly MaybeNumber[] }>;
  },
  point: { x: number; y: number },
  k: { x: number; y: number },
): { index: number; distance: number } | null => {
  "worklet";
  const horizontal = ctx.orientation === "horizontal";
  const categoryTouch = horizontal ? point.y : point.x;
  const valueTouch = horizontal ? point.x : point.y;
  const categoryScale = horizontal ? k.y : k.x;
  const valueScale = horizontal ? k.x : k.y;
  const positions = ctx.categoryPositions;

  let best = Infinity;
  let index = -1;
  // Measures datum `d`; false once its category alone is farther than the
  // best point, so no datum beyond it on that side can win.
  const visit = (d: number) => {
    const category = positions[d];
    if (!isFiniteNumber(category)) return true;
    const dc = categoryScale * (categoryTouch - category);
    const categoryDistance = dc * dc;
    if (categoryDistance > best) return false;
    for (const key of ctx.yKeys) {
      const value = ctx.series[key]?.positions[d];
      if (!isFiniteNumber(value)) continue;
      const dv = valueScale * (valueTouch - value);
      const distance = categoryDistance + dv * dv;
      if (distance < best || (distance === best && d < index)) {
        best = distance;
        index = d;
      }
    }
    return true;
  };

  const order = ctx.categoryOrder;
  if (order === "ascending" || order === "descending") {
    const start = searchCategory(
      positions,
      order === "ascending",
      categoryTouch,
    );
    for (let d = start; d < positions.length && visit(d); d++);
    for (let d = start - 1; d >= 0 && visit(d); d--);
  } else {
    for (let d = 0; d < positions.length; d++) visit(d);
  }
  return index === -1 ? null : { index, distance: Math.sqrt(best) };
};
