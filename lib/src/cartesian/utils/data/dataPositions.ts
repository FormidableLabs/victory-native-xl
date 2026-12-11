import type { MaybeNumber } from "../../../types";

/** Lazy canvas positions of the data, per axis role, for limits and snap. */
export const dataPositions = <YK extends PropertyKey>(
  data: { ox: number[]; y: { [K in YK]: { o: MaybeNumber[] } } },
  yKeys: readonly YK[],
) => ({
  valuePositions: () => yKeys.flatMap((key) => data.y[key].o),
  categoryPositions: () => data.ox,
});
