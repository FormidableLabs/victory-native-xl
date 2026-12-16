import type { InputFieldType, MaybeNumber } from "../../types";
import { asNumber } from "../../utils/asNumber";

/** What a chart publishes that defines its data for the press machine. */
export type PressDataContent = {
  xKey: string;
  yKeys: readonly string[];
  ix: readonly InputFieldType[];
  y: Record<string, { i: readonly MaybeNumber[] }>;
  /** Sorted position → index in `data`, when the x sort moved a datum. */
  order?: readonly number[];
};

// Identical arrays short-circuit, so the element compare only runs for
// arrays rebuilt since the last publish.
const sameValues = <T>(
  a: readonly T[],
  b: readonly T[],
  same: (x: T | undefined, y: T | undefined) => boolean = Object.is,
) => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!same(a[i], b[i])) return false;
  }
  return true;
};

// The press reads y values through `asNumber`, so every non-number (null,
// undefined, a stray string) is the same missing value.
const sameYValue = (a: unknown, b: unknown) =>
  Object.is(asNumber(a), asNumber(b));

/**
 * Whether newly published chart data differs in content from the previous
 * publish: the x key, the set of y keys, the x values, any y values, or
 * which index in `data` each sorted datum has. A new
 * `data` array with the same content is not a change, so a parent that builds
 * `data` inline does not reset idle press states on every render. Runs on the
 * JS thread once per publish; O(points × y keys).
 */
export const hasPressDataChanged = (
  previous: PressDataContent,
  next: PressDataContent,
) => {
  if (previous.xKey !== next.xKey) return true;
  if (!sameValues([...previous.yKeys].sort(), [...next.yKeys].sort())) {
    return true;
  }
  if (!sameValues(previous.ix, next.ix)) return true;
  if (!sameValues(previous.order ?? [], next.order ?? [])) return true;
  for (const key of next.yKeys) {
    const before = previous.y[key]?.i;
    const after = next.y[key]?.i;
    if (!before || !after || !sameValues(before, after, sameYValue)) {
      return true;
    }
  }
  return false;
};
