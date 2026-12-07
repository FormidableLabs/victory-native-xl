import { isList } from "../utils/tuples";

/**
 * Gesture Handler types an offset range as a mutable tuple. Copy a
 * readonly range, so a user's `as const` config is accepted.
 */
export const toGestureOffset = (
  offset: number | readonly [number, number],
): number | [number, number] =>
  isList(offset) ? [offset[0], offset[1]] : offset;
