import * as React from "react";
import { isDeepEqual } from "../utils/isDeepEqual";

/** Compares arrays element by element, by identity. */
export const isSameElements = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/** A function, or an object that is not plain, an array or a `Date`. */
const isOpaque = (value: unknown) =>
  typeof value === "function" ||
  (typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    !isPlainObject(value));

const comparePlain = (a: unknown, b: unknown, isLoose: boolean): boolean => {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return (
      a.length === b.length &&
      a.every((value, i) => comparePlain(value, b[i], isLoose))
    );
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every(
        (key) =>
          Object.prototype.hasOwnProperty.call(b, key) &&
          comparePlain(a[key], b[key], isLoose),
      )
    );
  }
  return isLoose && isOpaque(a) && isOpaque(b) && typeof a === typeof b;
};

/**
 * Compares plain objects and arrays by value, `Date`s by time, and anything
 * else by identity. A Skia host object (for example an `SkFont`) can list
 * the same keys as another one, so a deep compare could take a new font for
 * the old one.
 */
export const isSamePlainValue = (a: unknown, b: unknown) =>
  comparePlain(a, b, false);

/**
 * `useStableValue` with `isSamePlainValue`, for props that often hold inline
 * callbacks. When only a function or a host object is new, it returns the
 * new value without storing it: an inline callback is new on every render,
 * and storing it would cost a second render pass each time.
 */
export const useStablePlainValue = <T>(value: T): T => {
  const [stable, setStable] = React.useState(() => value);
  if (stable === value || isSamePlainValue(stable, value)) return stable;
  if (!comparePlain(stable, value, true)) setStable(() => value);
  return value;
};

/**
 * Returns the first value it saw for as long as each new value is equal to
 * it, so a user-supplied object written inline (`roundedCorners={{ ... }}`)
 * keeps one identity across renders and memo dependencies compare it by
 * value. A value that differs is returned at once and becomes the new one.
 */
export const useStableValue = <T>(
  value: T,
  isSame: (a: T, b: T) => boolean = isDeepEqual,
): T => {
  const [stable, setStable] = React.useState(() => value);
  if (stable !== value && !isSame(stable, value)) {
    // Adjusting state while rendering: React re-renders this component
    // before committing, with `value` as the stable one.
    setStable(() => value);
    return value;
  }
  return stable;
};
