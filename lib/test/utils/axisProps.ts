import type { ComponentProps } from "react";
import type { CategoryYAxis } from "../../src/cartesian/components/CategoryYAxis";
import type { XAxis } from "../../src/cartesian/components/XAxis";
import type { YAxis } from "../../src/cartesian/components/YAxis";
import type { CartesianAxisTransform } from "../../src/cartesian/contexts/CartesianAxisTransformContext";
import { XAxisDefaults } from "../../src/cartesian/utils/axis/axisDefaults";
import { identity4 } from "../../src/utils/transform";
import { fakeSharedValue } from "./fakeSharedValue";

type YAxisElementProps = ComponentProps<typeof YAxis>;
type XAxisElementProps = ComponentProps<typeof XAxis>;
export type CategoryYAxisElementProps = ComponentProps<typeof CategoryYAxis>;

type WithOptional<P, K extends keyof P> = Omit<P, K> & Partial<Pick<P, K>>;

/**
 * Props for a `YAxis` element. The chart always passes `tickCount`, `yKeys`
 * and `domain`, but the axis does not read them, so a test can leave them out.
 */
export const makeYAxisProps = (
  props: WithOptional<YAxisElementProps, "tickCount" | "yKeys" | "domain">,
): YAxisElementProps => ({ tickCount: 5, yKeys: [], domain: null, ...props });

const {
  axisSide,
  labelPosition,
  labelOffset,
  labelColor,
  tickCount,
  yAxisSide,
} = XAxisDefaults;

/**
 * Props for an `XAxis` element. A test can leave out the props the axis
 * gives a default; they get the axis's default value. `yAxisSide` is not
 * read by the axis.
 */
export const makeXAxisProps = (
  props: WithOptional<
    XAxisElementProps,
    | "axisSide"
    | "labelPosition"
    | "labelOffset"
    | "labelColor"
    | "tickCount"
    | "ix"
    | "yAxisSide"
  >,
): XAxisElementProps => ({
  axisSide,
  labelPosition,
  labelOffset,
  labelColor,
  tickCount,
  ix: [],
  yAxisSide,
  ...props,
});

/** The axis transform of a chart with pan and zoom, at rest. */
export const liveAxisTransform = (): CartesianAxisTransform => ({
  matrix: fakeSharedValue(identity4),
  generated: { kx: 1, ky: 1, tx: 0, ty: 0 },
});
