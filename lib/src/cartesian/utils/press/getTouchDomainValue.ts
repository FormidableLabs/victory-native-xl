import type {
  CartesianChartOrientation,
  ChartBounds,
  ChartScale,
} from "../../../types";
import type { ResolvedAxisScale } from "../scales/resolveAxisScale";

export type TouchDomainScaleType = "linear" | "log";

/**
 * Invert a canvas position into a domain value using a scale's endpoints.
 *
 * d3 scale objects cannot cross into a worklet, so the scale's range and
 * domain ends are computed on the JS thread and passed in as numbers. Returns
 * `NaN` when the endpoints cannot be inverted (an empty range, or a log domain
 * that does not stay strictly on one side of zero).
 */
export const getTouchDomainValue = ({
  position,
  range,
  domain,
  type,
}: {
  position: number;
  range: readonly [number, number];
  domain: readonly [number, number];
  type: TouchDomainScaleType;
}) => {
  "worklet";

  const [r0, r1] = range;
  const [d0, d1] = domain;
  const span = r1 - r0;
  if (!Number.isFinite(span) || span === 0) return NaN;

  const t = (position - r0) / span;

  if (type === "log") {
    if (!(d0 * d1 > 0)) return NaN;
    return d0 * Math.pow(d1 / d0, t);
  }

  return d0 + t * (d1 - d0);
};

/**
 * A factory axis's inverse, sampled on the JS thread at `pressLayout`
 * cadence: `values[j]` is the base scale's `invert` at
 * `start + j·step`, for `j = 0..N`. An invalid table has no values.
 */
export type TouchDomainTable = {
  type: "table";
  start: number;
  step: number;
  values: number[];
};

export type TouchDomainEndpoints =
  | {
      range: [number, number];
      domain: [number, number];
      type: TouchDomainScaleType;
    }
  | TouchDomainTable;

/**
 * Look a canvas position up in a factory axis's table: linear interpolation
 * inside the sampled extent, linear extrapolation from the end cells outside
 * it. Returns `NaN` for an invalid table.
 */
export const getTableDomainValue = (
  position: number,
  { start, step, values }: TouchDomainTable,
) => {
  "worklet";

  const cells = values.length - 1;
  if (cells < 1 || !(step > 0)) return NaN;
  const u = (position - start) / step;
  if (!Number.isFinite(u)) return NaN;
  const j = Math.min(Math.max(Math.floor(u), 0), cells - 1);
  const v0 = values[j];
  const v1 = values[j + 1];
  if (v0 === undefined || v1 === undefined) return NaN;
  return v0 + (u - j) * (v1 - v0);
};

/** Invert a canvas position through either form of the value-axis inverse. */
export const getValueAxisValue = (
  position: number,
  axis: TouchDomainEndpoints,
) => {
  "worklet";

  return axis.type === "table"
    ? getTableDomainValue(position, axis)
    : getTouchDomainValue({
        position,
        range: axis.range,
        domain: axis.domain,
        type: axis.type,
      });
};

/** At most this many cells: 0.5 px each up to a 2048 px extent. */
const MAX_TABLE_CELLS = 4096;

export type TouchDomainTableIssue =
  | "empty extent"
  | "collapsed range"
  | "non-finite sample"
  | "non-monotone";

/**
 * Sample a factory scale's `invert` over the value-axis plot extent, on the
 * JS thread. Only the part of the extent inside the scale's range is
 * sampled: a bounded scale under the padding fallback keeps the inner
 * range, and the lookup extrapolates past it. The table is invalid (no
 * values) for an empty extent, a collapsed range or one outside the extent,
 * a non-finite sample or non-monotone samples, and the issue says which.
 */
export const buildTouchDomainTable = (
  scale: { range: () => readonly number[]; invert: ChartScale["invert"] },
  [e0, e1]: readonly [number, number],
): { table: TouchDomainTable; issue?: TouchDomainTableIssue } => {
  const invalid = (issue: TouchDomainTableIssue) => ({
    table: { type: "table" as const, start: e0, step: 0, values: [] },
    issue,
  });
  if (!(Number.isFinite(e1 - e0) && e1 > e0)) return invalid("empty extent");
  const range = scale.range();
  const r0 = range[0] ?? NaN;
  const r1 = range.at(-1) ?? NaN;
  const start = Math.max(e0, Math.min(r0, r1));
  const extent = Math.min(e1, Math.max(r0, r1)) - start;
  if (!(Number.isFinite(extent) && extent > 0)) {
    return invalid("collapsed range");
  }

  const cells = Math.min(MAX_TABLE_CELLS, Math.max(1, Math.ceil(2 * extent)));
  const step = extent / cells;
  const values: number[] = new Array(cells + 1);
  for (let j = 0; j <= cells; j++) {
    const value = +scale.invert(start + j * step);
    if (!Number.isFinite(value)) return invalid("non-finite sample");
    values[j] = value;
  }
  const first = values[0];
  const last = values[cells];
  if (first === undefined || last === undefined) {
    return invalid("non-finite sample");
  }
  const direction = Math.sign(last - first);
  if (direction === 0) return invalid("non-monotone");
  for (let j = 0; j < cells; j++) {
    const from = values[j];
    const to = values[j + 1];
    if (from === undefined || to === undefined) continue;
    if ((to - from) * direction < 0) {
      return invalid("non-monotone");
    }
  }
  return { table: { type: "table", start, step, values } };
};

/**
 * Read a d3 scale's endpoints on the JS thread, for `getTouchDomainValue` on
 * the UI thread. The inverse follows the axis's resolved scale type.
 */
export const getTouchDomainEndpoints = (
  scale: {
    range: () => number[];
    domain: () => number[];
  },
  scaleType: ResolvedAxisScale,
): TouchDomainEndpoints => {
  const range = scale.range();
  const domain = scale.domain();

  return {
    range: [range[0] ?? 0, range.at(-1) ?? 0],
    domain: [domain[0] ?? 0, domain.at(-1) ?? 0],
    type: scaleType.kind === "log" ? "log" : "linear",
  };
};

type EndpointScale = Parameters<typeof getTouchDomainEndpoints>[0] & {
  invert: ChartScale["invert"];
};

/**
 * The press value axis's inverse, for both orientations: a y axis of a
 * vertical chart (`yAxisIndex`, default 0), the x axis of a horizontal one. A preset axis
 * inverts in closed form (log as log either way); a factory axis gets a
 * table over the plot extent on that axis (top→bottom or left→right). A
 * non-monotone table comes with a development warning.
 */
export const getValueAxisInverse = ({
  orientation,
  chartBounds,
  xScale,
  xScaleType,
  yScale,
  yScaleType,
  yAxisIndex = 0,
}: {
  orientation: CartesianChartOrientation;
  chartBounds: ChartBounds;
  xScale: EndpointScale;
  xScaleType: ResolvedAxisScale;
  yScale: EndpointScale;
  yScaleType: ResolvedAxisScale;
  yAxisIndex?: number;
}): { valueAxis: TouchDomainEndpoints; warning?: string } => {
  const horizontal = orientation === "horizontal";
  const scale = horizontal ? xScale : yScale;
  const scaleType = horizontal ? xScaleType : yScaleType;
  if (scaleType.kind !== "factory") {
    return { valueAxis: getTouchDomainEndpoints(scale, scaleType) };
  }

  const { table, issue } = buildTouchDomainTable(
    scale,
    horizontal
      ? [chartBounds.left, chartBounds.right]
      : [chartBounds.top, chartBounds.bottom],
  );
  return {
    valueAxis: table,
    warning:
      issue === "non-monotone"
        ? `CartesianChart: the \`${horizontal ? "xAxis" : `yAxis[${yAxisIndex}]`}.scale\` factory is not monotone over the plot, so a press reports no \`yIndex\`.`
        : undefined,
  };
};
