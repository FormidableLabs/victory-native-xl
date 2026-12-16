import type {
  AxisScaleType,
  ChartScale,
  ChartScaleFactory,
  XAxisScaleType,
} from "../../../types";

/**
 * One axis's scale type, resolved once per transform from its props. The
 * scale builders, the y domain and output rules, tick generation and the
 * press inverse read this instead of re-reading props or inspecting d3 scale
 * objects. Time and utc axes position epoch ms linearly.
 */
export type ResolvedAxisScale =
  | { kind: "linear"; fallback?: ScaleFallback }
  | { kind: "log" }
  | { kind: "time" }
  | { kind: "utc" }
  | ResolvedFactoryScale;

/**
 * A validated `ChartScaleFactory`. `create` returns a fresh copy of the one
 * instance the factory returned, with `clamp(false)` and `unknown(undefined)`
 * when the scale has them; the instance itself is never changed.
 * `zeroPlaceable` says whether the scale can place 0 (false for log), which
 * picks the linear or log domain defaults.
 */
export type ResolvedFactoryScale = {
  kind: "factory";
  create: () => ChartScale;
  zeroPlaceable: boolean;
};

/**
 * Why an axis set to a factory uses a linear scale instead: the factory
 * failed a validation check, or no domain it can place was found.
 */
export type ScaleFallback = {
  check: ScaleFactoryCheck | "domain";
  reason: string;
};

/**
 * Precedence: the axis's own `scale` (a preset or a factory), then the
 * deprecated `axisOptions.axisScales` entry, then linear. A factory that
 * fails validation resolves to linear with the reason.
 */
export const resolveAxisScale = (
  scale: XAxisScaleType | ChartScaleFactory | undefined,
  legacy: AxisScaleType | undefined,
): ResolvedAxisScale => {
  if (typeof scale !== "function") return { kind: scale ?? legacy ?? "linear" };
  const result = resolveScaleFactory(scale);
  return result.valid
    ? result.resolved
    : {
        kind: "linear",
        fallback: { check: result.check, reason: result.reason },
      };
};

/**
 * The preset whose domain rules (empty, single-value and invalid data) an
 * axis takes: log for log, and for a factory that cannot place 0; linear
 * otherwise.
 */
export const getAxisScaleFamily = (
  resolved: ResolvedAxisScale,
): AxisScaleType =>
  resolved.kind === "log" ||
  (resolved.kind === "factory" && !resolved.zeroPlaceable)
    ? "log"
    : "linear";

/** An axis whose factory could not place a domain: linear, with the reason. */
export const toDomainFallback = (): ResolvedAxisScale => ({
  kind: "linear",
  fallback: {
    check: "domain",
    reason:
      "the scale cannot place the axis's domain or its default domain (both ends must map to finite, distinct pixels)",
  },
});

/**
 * The development warning for an axis whose factory is not used, or `null`.
 * `axis` names the prop, for example `yAxis[1]`.
 */
export const getScaleFallbackWarning = (
  axis: string,
  resolved: ResolvedAxisScale,
) =>
  resolved.kind === "linear" && resolved.fallback
    ? `CartesianChart: the \`${axis}.scale\` factory is not used: ${resolved.fallback.reason}. The axis uses a linear scale.`
    : null;

/** Where a factory does not apply, so the axis resolves as if it were unset. */
export type IgnoredFactoryReason = "categorical" | "date" | "horizontal";

/**
 * The development warning for a factory the chart ignores. `axis` names the
 * prop, for example `yAxis[1]`.
 */
export const getIgnoredFactoryWarning = (
  axis: string,
  reason: IgnoredFactoryReason,
) => {
  const prefix = `CartesianChart: the \`${axis}.scale\` factory is ignored`;
  switch (reason) {
    case "categorical":
      return `${prefix} because the x column is not all numbers, so the axis is categorical.`;
    case "date":
      return `${prefix} because the x column holds Date values, which are spaced by index. Set \`xAxis.scale: "utc"\` (or "time") to space them by time.`;
    case "horizontal":
      return `${prefix} on a horizontal chart, where the y axis is the category axis. Set \`xAxis.scale\` for the value axis.`;
  }
};

/** The development warning for padding a factory cannot extend over. */
export const getScalePaddingWarning = (axis: string) =>
  `CartesianChart: the \`${axis}.scale\` factory cannot extend its domain over \`domainPadding\` (its invert is not finite at the plot edge), so the padding is left empty and the domain does not cover it.`;

export const isTimeScale = (
  resolved: ResolvedAxisScale,
): resolved is { kind: "time" } | { kind: "utc" } =>
  resolved.kind === "time" || resolved.kind === "utc";

/** The validation check a factory failed. */
export type ScaleFactoryCheck = "shape" | "readback" | "invert" | "monotone";

export type ScaleFactoryResult =
  | { valid: true; resolved: ResolvedFactoryScale }
  | { valid: false; check: ScaleFactoryCheck; reason: string };

const SCALE_MEMBERS = ["domain", "range", "invert", "ticks", "copy"] as const;
const MONOTONE_SAMPLES = 9;
const INVERT_TOLERANCE_PX = 0.5;

const hasClamp = (
  scale: ChartScale,
): scale is ChartScale & { clamp: (clamp: boolean) => unknown } =>
  "clamp" in scale && typeof scale.clamp === "function";

const hasUnknown = (
  scale: ChartScale,
): scale is ChartScale & { unknown: (value: undefined) => unknown } =>
  "unknown" in scale && typeof scale.unknown === "function";

const preparedCopy = (scale: ChartScale) => {
  const copy = scale.copy();
  if (hasClamp(copy)) copy.clamp(false);
  if (hasUnknown(copy)) copy.unknown(undefined);
  return copy;
};

const hasMethod = (value: object, member: string) =>
  typeof Reflect.get(value, member) === "function";

const missingMembers = (value: object) =>
  SCALE_MEMBERS.filter((member) => !hasMethod(value, member));

/** A function with every member a chart scale calls. */
const isChartScaleShape = (value: unknown): value is ChartScale =>
  typeof value === "function" && missingMembers(value).length === 0;

const describeValue = (value: unknown) =>
  value === null || value === undefined ? String(value) : typeof value;

const readsBack = (actual: unknown[], expected: number[]) =>
  actual.length === expected.length &&
  actual.every(
    (value, i) => typeof value === "number" && value === expected[i],
  );

const reject = (
  check: ScaleFactoryCheck,
  reason: string,
): ScaleFactoryResult => ({ valid: false, check, reason });

/**
 * Calls `factory` once and checks the scale it returns can serve as an axis
 * scale: callable with `domain`, `range`, `invert`, `ticks` and `copy`; a
 * copy set to the domain [1, 2] and range [0, 100] reads both back as
 * numbers, maps 1 and 2 to finite distinct pixels, maps what it inverts
 * back to within half a pixel, and is strictly monotone over 9 samples. A
 * factory that throws is not caught.
 */
export const resolveScaleFactory = (
  factory: ChartScaleFactory,
): ScaleFactoryResult => {
  const scale: unknown = factory();
  if (typeof scale !== "function") {
    return reject(
      "shape",
      `the factory returned ${describeValue(scale)}, not a scale; pass a function that returns one (scale: () => scaleSqrt())`,
    );
  }
  if (!isChartScaleShape(scale)) {
    return reject(
      "shape",
      `the scale has no ${missingMembers(scale).join(", ")}`,
    );
  }

  const probe = preparedCopy(scale).domain([1, 2]).range([0, 100]);
  if (
    !readsBack(probe.domain(), [1, 2]) ||
    !readsBack(probe.range(), [0, 100])
  ) {
    return reject(
      "readback",
      "the scale's domain and range do not read back as the numbers set (time scales and scaleIdentity are not supported)",
    );
  }

  const [start, end] = [probe(1), probe(2)];
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) {
    return reject(
      "invert",
      "the scale does not map its domain ends to finite, distinct pixels",
    );
  }
  // In pixels, so a rounding interpolator on a nonlinear scale passes.
  const pixel = probe(1.5);
  const roundTrip = probe(probe.invert(pixel));
  if (!(Math.abs(roundTrip - pixel) <= INVERT_TOLERANCE_PX + 1e-9)) {
    return reject("invert", "the scale's invert does not undo the scale");
  }

  const samples = Array.from({ length: MONOTONE_SAMPLES }, (_, i) =>
    probe(1 + i / (MONOTONE_SAMPLES - 1)),
  );
  const direction = Math.sign(end - start);
  const isMonotone = samples.every((value, i) => {
    const previous = samples[i - 1];
    return (
      Number.isFinite(value) &&
      (previous === undefined || Math.sign(value - previous) === direction)
    );
  });
  if (!isMonotone) {
    return reject("monotone", "the scale is not strictly monotone");
  }

  return {
    valid: true,
    resolved: {
      kind: "factory",
      create: () => preparedCopy(scale),
      zeroPlaceable: Number.isFinite(
        preparedCopy(scale).domain([1, 2]).range([0, 1])(0),
      ),
    },
  };
};
