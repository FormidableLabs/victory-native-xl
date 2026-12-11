import React from "react";
import type { SharedValue } from "react-native-reanimated";
import {
  CartesianChart,
  type ChartFollow,
  type ChartFollowConfig,
  type ChartTransformState,
  useChartFollowState,
} from "victory-native";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const assertType = <T extends true>(_value?: T) => {};

const data = [{ t: 1, y: 2 }];

export function FollowStateTypes() {
  const { state, isFollowing, pause, resume } = useChartFollowState({
    span: 10_000,
    delay: 500,
  });
  // The state is a transformState: the chart takes it as one.
  const asTransformState: ChartTransformState = state;
  assertType<Equal<typeof isFollowing, boolean>>();
  assertType<Equal<typeof pause, () => void>>();
  assertType<Equal<typeof resume, () => void>>();

  // The hook's state always has the follow fields, read-only.
  assertType<Equal<typeof state.follow, ChartFollow>>();
  const following: SharedValue<boolean> = state.follow.following;
  const span: number = state.follow.span;
  const delay: number = state.follow.delay;
  following.set(false);
  // @ts-expect-error span is read-only; change it through the hook
  state.follow.span = 5;
  // @ts-expect-error the shared value is set, not replaced
  state.follow.following = following;
  void [span, delay];

  const config: ChartFollowConfig = { span: 60 };
  // @ts-expect-error span is required
  const noSpan: ChartFollowConfig = { delay: 1 };
  // @ts-expect-error delay is a number of x units
  const badDelay: ChartFollowConfig = { span: 1, delay: "1s" };
  // @ts-expect-error the hook needs a config with a span
  useChartFollowState();
  void [asTransformState, config, noSpan, badDelay];

  return (
    <CartesianChart
      data={data}
      xKey="t"
      yKeys={["y"]}
      transformState={state}
      transformConfig={{ pan: { dimensions: "x" } }}
    >
      {() => null}
    </CartesianChart>
  );
}

// The field is optional on ChartTransformState: a state built without it
// still type-checks.
assertType<Equal<ChartTransformState["follow"], ChartFollow | undefined>>();
export function WithoutFollow({ base }: { base: ChartTransformState }) {
  const withoutFollow: ChartTransformState = {
    panActive: base.panActive,
    zoomActive: base.zoomActive,
    origin: base.origin,
    matrix: base.matrix,
    offset: base.offset,
    window: base.window,
    phase: base.phase,
  };
  return (
    <CartesianChart
      data={data}
      xKey="t"
      yKeys={["y"]}
      transformState={withoutFollow}
    >
      {() => null}
    </CartesianChart>
  );
}
