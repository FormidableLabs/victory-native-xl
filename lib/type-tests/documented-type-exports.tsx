import * as React from "react";
import { Circle, Path, Skia } from "react-native-skia";
import {
  AreaRange,
  CartesianChart,
  Line,
  Pie,
  StackedArea,
  useAnimatedPath,
  useChartPressState,
  useChartTransformState,
  useStackedAreaPaths,
  type AreaRangePointsArray,
  type AxisLabelPosition,
  type ChartPressState,
  type ChartPressX,
  type ChartTransformStateConfig,
  type CustomizablePathProps,
  type GestureHandlerConfig,
  type InputFieldType,
  type PathAnimationConfig,
  type PieLabelRenderArgs,
  type PieSliceAngularInsetData,
  type PointsArray,
  type StackedAreaPath,
  type UseStackedAreaPathsArgs,
} from "victory-native";

// Types that the docs print in signatures are importable from the root.
const band: AreaRangePointsArray = [
  { x: 0, xValue: 0, y: 10, y0: 40, yValue: 25 },
];

const spring: PathAnimationConfig = { type: "spring", damping: 12 };

const inset: PieSliceAngularInsetData = {
  angularStrokeWidth: 2,
  angularStrokeColor: "white",
};

const drawLayer = (layer: StackedAreaPath) => (
  <Path key={layer.key} path={layer.path} color={layer.color} />
);

export function StackedLayers({ points }: { points: PointsArray[] }) {
  const layers = useStackedAreaPaths({
    pointsArray: points,
    y0: 100,
    colors: ["red", "blue"],
  });
  return <>{layers.map(drawLayer)}</>;
}

export function AnimatedOutline() {
  const path = useAnimatedPath(Skia.Path.Make(), spring);
  return <Path path={path} />;
}

export function AnimatedMarksFixture({ points }: { points: PointsArray }) {
  return (
    <>
      <AreaRange points={band} animate={spring} />
      <Line points={points} animate={spring} />
      <Pie.SliceAngularInset angularInset={inset} />
    </>
  );
}

// Types the docs name in prop tables and signatures.
type Datum = { day: number; temp: number };
const sample: Datum[] = [{ day: 0, temp: 20 }];
const labelPosition: AxisLabelPosition = "inset";
const gestureConfig: GestureHandlerConfig = { enableContextMenu: false };
const pressX: InputFieldType = "Mon";
void pressX;

export function DocumentedChartTypes() {
  const transformConfig: ChartTransformStateConfig = { scaleX: 2 };
  const { state: transformState } = useChartTransformState(transformConfig);
  return (
    <CartesianChart
      data={sample}
      xKey="day"
      yKeys={["temp"]}
      xAxis={{ labelPosition }}
      gestureHandlerConfig={gestureConfig}
      transformState={transformState}
    >
      {({ points }) => <Line points={points.temp} color="red" />}
    </CartesianChart>
  );
}

export function resetX<
  I extends { x: InputFieldType; y: Record<string, number> },
>(state: ChartPressState<I>, init: I) {
  state.x.value.value = init.x;
}

export function usePressX() {
  const { state } = useChartPressState({ x: 0, y: { temp: 0 } });
  resetX(state, { x: 1, y: { temp: 0 } });
}

// migrating-to-v45.md: a function generic over the x type names it with
// ChartPressX.
export function usePressAt<X extends InputFieldType>(
  x: X,
): ChartPressState<{ x: ChartPressX<X>; y: { high: number } }> {
  const { state } = useChartPressState({ x, y: { high: 0 } });
  state.x.value.value = x;
  return state;
}

const layerPaint = ({
  rowIndex,
}: {
  rowIndex: number;
}): CustomizablePathProps => ({
  opacity: rowIndex === 0 ? 1 : 0.6,
});

export function StackedLayerArgs(args: UseStackedAreaPathsArgs) {
  const layers = useStackedAreaPaths({ ...args, areaOptions: layerPaint });
  return <>{layers.map(drawLayer)}</>;
}

export function StackedAreaPaint({ points }: { points: PointsArray[] }) {
  return <StackedArea points={points} y0={100} areaOptions={layerPaint} />;
}

const dot = ({ x, y, midAngle }: PieLabelRenderArgs) => (
  <Circle cx={x} cy={y} r={midAngle > 180 ? 2 : 3} color="white" />
);

export function PieDots() {
  return (
    <Pie.Chart>
      {() => (
        <Pie.Slice>
          <Pie.Label>{dot}</Pie.Label>
        </Pie.Slice>
      )}
    </Pie.Chart>
  );
}
