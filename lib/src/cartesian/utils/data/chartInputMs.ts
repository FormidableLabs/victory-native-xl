import type { ViewportInput } from "../../../types";
import { toMs } from "./dateColumn";

const toPair = (
  start: number | undefined,
  end: number | undefined,
): [number, number] | undefined =>
  start === undefined || end === undefined ? undefined : [start, end];

/** `domain` with its x values in epoch ms. */
export const toDomainMs = (
  domain: { x?: readonly (number | Date)[]; y?: readonly number[] } | undefined,
) => {
  if (domain === undefined) return undefined;
  const toRange = (
    range: readonly (number | Date)[] | undefined,
  ): [number] | [number, number] | undefined => {
    const start = toMs(range?.[0]);
    const end = toMs(range?.[1]);
    if (range === undefined || start === undefined) return undefined;
    return range.length === 1 || end === undefined ? [start] : [start, end];
  };
  return { x: toRange(domain.x), y: toRange(domain.y) };
};

/** `viewport` with its x values in epoch ms. */
export const toViewportMs = (viewport: ViewportInput | undefined) =>
  viewport === undefined
    ? undefined
    : {
        x: toPair(toMs(viewport.x?.[0]), toMs(viewport.x?.[1])),
        y: toPair(viewport.y?.[0], viewport.y?.[1]),
      };

/** Pan bounds for one axis with `Date`s in epoch ms. */
export const toBoundsMs = (
  bounds: readonly [number | Date, number | Date] | "data" | undefined,
): [number, number] | "data" | undefined =>
  bounds === "data"
    ? "data"
    : Array.isArray(bounds)
      ? toPair(toMs(bounds[0]), toMs(bounds[1]))
      : undefined;
