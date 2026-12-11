import * as React from "react";
import { Group, type Matrix4 } from "react-native-skia";
import {
  type DerivedValue,
  type SharedValue,
  useDerivedValue,
} from "react-native-reanimated";
import { isSameElements, useStableValue } from "../../hooks/useStableValue";
import {
  type LiveAxisTransforms,
  useCartesianAxisTransform,
} from "../contexts/CartesianAxisTransformContext";
import {
  type AxisTransformSnapshot,
  baseAxisPosition,
  IDENTITY_BASIS,
  projectAxisPosition,
} from "../utils/axis/axisTransform";
import { getCollidingEdgeTicks } from "../utils/axis/fitCategoryTicks";
import type { AxisLabelFitRange } from "../utils/axis/getCartesianAxisLayout";

type AxisTickGroupProps = React.PropsWithChildren<{
  axis: "x" | "y";
  /** The tick's position along the axis as rendered. */
  position: number;
  /**
   * Where the children were drawn along the axis, and how that follows the
   * tick: `start = clamp(tick - offset, min, max)`, as the x labels clamp
   * into the plot. Without it the children move with the tick.
   */
  clamp?: { start: number; offset: number; min: number; max: number };
  /** Hide the children while the tick is outside this range. */
  visible?: AxisLabelFitRange;
  /** Hide the children while `ticks` holds `tick`. */
  hiddenBy?: { ticks: DerivedValue<readonly number[]>; tick: number };
}>;

/**
 * Moves one axis tick's line or label from where it was rendered to where
 * the current transform puts it, on the UI thread, so axes follow pan and
 * zoom every frame without React re-rendering. Renders its children as they
 * are when the chart has no transform.
 */
export function AxisTickGroup(props: AxisTickGroupProps) {
  const { matrix, generated, axes } = useCartesianAxisTransform();
  if (!matrix || !axes) return <>{props.children}</>;
  return (
    <LiveAxisTickGroup
      {...props}
      matrix={matrix}
      generated={generated}
      live={axes[props.axis]}
    />
  );
}

const shift = (axis: "x" | "y", by: number) => {
  "worklet";
  return axis === "x" ? [{ translateX: by }] : [{ translateY: by }];
};

/**
 * The tick's position comes from the chart's live axis transforms: `move`
 * scales and translates the base plot, a plain translation puts the tick at
 * its base position, and `unscale` keeps the children's size. Those values
 * run from the chart's mount, so a tick drawn for the first time while the
 * matrix moves is already in place; only values on the base plot are in its
 * own props, so a render that keeps the tick changes nothing it draws.
 *
 * A clamped label and the visibility need per-tick mappers (TickMappers).
 * Until a new mapper starts, they keep the value computed in render: a label
 * keeps its clamp offset and visibility for those frames.
 */
function LiveAxisTickGroup({
  axis,
  position,
  clamp,
  visible,
  hiddenBy,
  children,
  matrix,
  generated,
  live,
}: AxisTickGroupProps & {
  matrix: SharedValue<Matrix4>;
  generated: AxisTransformSnapshot;
  live: LiveAxisTransforms;
}) {
  const base = baseAxisPosition(position, axis, generated);
  // The children relative to the tick: a clamped label from its start
  // before the clamp, which TickMappers adds back.
  const drawnAt = clamp ? clamp.start + clamp.offset : position;
  const local = <Group transform={shift(axis, -drawnAt)}>{children}</Group>;
  let content = local;
  if (clamp || visible || hiddenBy) {
    const inclusive = visible?.inclusive ?? true;
    const inputs: TickMapperInputs = {
      axis,
      base,
      clamped: clamp !== undefined,
      clampOffset: clamp?.offset ?? 0,
      clampMin: clamp?.min ?? -Infinity,
      clampMax: clamp?.max ?? Infinity,
      visibleMin: visible?.min ?? -Infinity,
      visibleMax: visible?.max ?? Infinity,
      minInclusive: typeof inclusive === "boolean" ? inclusive : inclusive.min,
      maxInclusive: typeof inclusive === "boolean" ? inclusive : inclusive.max,
      hideTick: hiddenBy?.tick ?? NaN,
    };
    content = (
      <TickMappers
        key={mapperKey(inputs)}
        matrix={matrix}
        hiddenTicks={hiddenBy?.ticks}
        {...inputs}
      >
        {local}
      </TickMappers>
    );
  }
  return (
    <Group transform={live.move}>
      <Group transform={shift(axis, base)}>
        <Group transform={live.unscale}>{content}</Group>
      </Group>
    </Group>
  );
}

type TickMapperInputs = {
  axis: "x" | "y";
  base: number;
  clamped: boolean;
  clampOffset: number;
  clampMin: number;
  clampMax: number;
  visibleMin: number;
  visibleMax: number;
  minInclusive: boolean;
  maxInclusive: boolean;
  hideTick: number;
};

// To a thousandth of a pixel, so float noise in the base position does not
// remount a kept tick on every render.
const mapperKey = (inputs: TickMapperInputs) =>
  Object.values(inputs)
    .map((value) =>
      typeof value === "number" ? Math.round(value * 1000) : String(value),
    )
    .join("|");

/**
 * A clamped label's offset from its unclamped start, and the visibility,
 * from the live matrix. Keyed by every closure input, so a render that
 * changes one remounts the mappers, and a new mapper computes its first
 * value in render.
 */
function TickMappers({
  matrix,
  hiddenTicks,
  children,
  ...inputs
}: React.PropsWithChildren<
  TickMapperInputs & {
    matrix: SharedValue<Matrix4>;
    hiddenTicks: DerivedValue<readonly number[]> | undefined;
  }
>) {
  const {
    axis,
    base,
    clamped,
    clampOffset,
    clampMin,
    clampMax,
    visibleMin,
    visibleMax,
    minInclusive,
    maxInclusive,
    hideTick,
  } = inputs;

  const opacity = useDerivedValue((): number => {
    const at = projectAxisPosition(base, axis, IDENTITY_BASIS, matrix.value);
    const aboveMin = minInclusive ? at >= visibleMin : at > visibleMin;
    const belowMax = maxInclusive ? at <= visibleMax : at < visibleMax;
    const hidden = hiddenTicks ? hiddenTicks.value.includes(hideTick) : false;
    return aboveMin && belowMax && !hidden ? 1 : 0;
  });

  if (!clamped) return <Group opacity={opacity}>{children}</Group>;
  return (
    <ClampOffset
      matrix={matrix}
      axis={axis}
      base={base}
      clampOffset={clampOffset}
      clampMin={clampMin}
      clampMax={clampMax}
      opacity={opacity}
    >
      {children}
    </ClampOffset>
  );
}

/** A clamped label's offset from its unclamped start; a mapper per label. */
function ClampOffset({
  matrix,
  axis,
  base,
  clampOffset,
  clampMin,
  clampMax,
  opacity,
  children,
}: React.PropsWithChildren<{
  matrix: SharedValue<Matrix4>;
  axis: "x" | "y";
  base: number;
  clampOffset: number;
  clampMin: number;
  clampMax: number;
  opacity: DerivedValue<number>;
}>) {
  const transform = useDerivedValue(() => {
    const at = projectAxisPosition(base, axis, IDENTITY_BASIS, matrix.value);
    const start =
      clampMax < clampMin
        ? clampMin
        : Math.min(Math.max(at - clampOffset, clampMin), clampMax);
    return shift(axis, start - (at - clampOffset));
  });
  return (
    <Group transform={transform} opacity={opacity}>
      {children}
    </Group>
  );
}

const NO_TICKS: readonly number[] = [];

type EdgeTickSources = {
  axis: "x" | "y";
  matrix: SharedValue<Matrix4>;
  ticks: readonly number[];
  /** Each tick's position on the base plot. */
  bases: number[];
  plot: readonly [number, number];
  labelWidth: number;
  footprint: number;
};

const isSameEdgeTickSources = (
  a: EdgeTickSources | null,
  b: EdgeTickSources | null,
) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.axis === b.axis &&
    a.matrix === b.matrix &&
    a.labelWidth === b.labelWidth &&
    a.footprint === b.footprint &&
    isSameElements(a.plot, b.plot) &&
    isSameElements(a.ticks, b.ticks) &&
    isSameElements(a.bases, b.bases));

/**
 * The ticks whose labels `getCollidingEdgeTicks` drops at the positions
 * the live matrix gives them along `sources.axis`, on the UI thread, for
 * `hiddenBy`; none without `sources`. `labelWidth` and `footprint` are the
 * label's length along that axis. `sources` is compared by value: a new
 * object would restart the mapper on every render.
 */
export const useCollidingEdgeTicks = (sourcesProp: EdgeTickSources | null) => {
  const sources = useStableValue(sourcesProp, isSameEdgeTickSources);
  return useDerivedValue(() => {
    if (!sources) return NO_TICKS;
    const positions: number[] = [];
    for (let i = 0; i < sources.bases.length; i++) {
      const base = sources.bases[i];
      positions.push(
        base === undefined
          ? NaN
          : projectAxisPosition(
              base,
              sources.axis,
              IDENTITY_BASIS,
              sources.matrix.value,
            ),
      );
    }
    return getCollidingEdgeTicks(sources.ticks, positions, sources);
  });
};
