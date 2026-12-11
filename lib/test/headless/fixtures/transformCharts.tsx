import React from "react";
import {
  CartesianChart,
  Pie,
  PolarChart,
  useChartPressState,
  useChartTransformState,
  usePolarPressState,
} from "victory-native";

const CARTESIAN_DATA = [
  { x: 1, y: 40 },
  { x: 2, y: 80 },
];

const POLAR_DATA = [
  { label: "a", value: 30, color: "#E45756" },
  { label: "b", value: 70, color: "#4C78A8" },
];

const SIZE = { width: 200, height: 120 };

export type ChartFeatures = {
  transform?: boolean;
  press?: boolean;
  customGestures?: React.ComponentProps<
    typeof CartesianChart<(typeof CARTESIAN_DATA)[number], "x", "y">
  >["customGestures"];
};

type CartesianFixtureProps = ChartFeatures & {
  /** Called every time the chart renders its content. */
  onRenderContent?: () => void;
};

type CartesianProps = React.ComponentProps<
  typeof CartesianChart<(typeof CARTESIAN_DATA)[number], "x", "y">
>;

const Cartesian = ({
  onRenderContent,
  ...props
}: Pick<
  CartesianProps,
  "transformState" | "chartPressState" | "customGestures"
> &
  Pick<CartesianFixtureProps, "onRenderContent">) => (
  <CartesianChart
    data={CARTESIAN_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={SIZE}
    {...props}
  >
    {() => {
      onRenderContent?.();
      return null;
    }}
  </CartesianChart>
);

const CartesianWithTransform = (props: CartesianFixtureProps) => {
  const { state } = useChartTransformState();
  return <Cartesian {...props} transformState={state} />;
};

const CartesianWithPress = (props: CartesianFixtureProps) => {
  const { state } = useChartPressState({ x: 0, y: { y: 0 } });
  return <Cartesian {...props} chartPressState={state} />;
};

/**
 * A chart with its own canvas, as in an app, and only the features asked
 * for: the hooks of a feature are not even called when it is not used.
 */
export const CartesianFixture = ({
  transform,
  press,
  ...props
}: CartesianFixtureProps) => {
  if (transform) return <CartesianWithTransform {...props} />;
  if (press) return <CartesianWithPress {...props} />;
  return <Cartesian {...props} />;
};

const Polar = ({
  transformState,
  chartPressState,
}: Pick<
  React.ComponentProps<typeof PolarChart>,
  "transformState" | "chartPressState"
>) => (
  <PolarChart
    data={POLAR_DATA}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={SIZE}
    transformState={transformState}
    chartPressState={chartPressState}
  >
    <Pie.Chart />
  </PolarChart>
);

const PolarWithTransform = () => {
  const { state } = useChartTransformState();
  return <Polar transformState={state} />;
};

const PolarWithPress = () => {
  const { state } = usePolarPressState();
  return <Polar chartPressState={state} />;
};

export const PolarFixture = ({ transform, press }: ChartFeatures) => {
  if (transform) return <PolarWithTransform />;
  if (press) return <PolarWithPress />;
  return <Polar />;
};

type TransformState = ReturnType<typeof useChartTransformState>["state"];

/**
 * Reports the transform state it gets on every render.
 */
export const TransformStateProbe = ({
  onState,
}: {
  onState: (state: TransformState) => void;
  // Only there to render the component again.
  tick: number;
}) => {
  onState(useChartTransformState().state);
  return null;
};

/**
 * A chart with a zoomed transform state that it may not use yet, and a
 * padding that changes its plot.
 */
export const LateTransformFixture = ({
  withTransform,
  left,
  onState,
}: {
  withTransform: boolean;
  left: number;
  onState: (state: TransformState) => void;
}) => {
  const { state } = useChartTransformState({ scaleX: 2 });
  onState(state);
  return (
    <CartesianChart
      data={CARTESIAN_DATA}
      xKey="x"
      yKeys={["y"]}
      explicitSize={SIZE}
      padding={{ left }}
      transformState={withTransform ? state : undefined}
    >
      {() => null}
    </CartesianChart>
  );
};
