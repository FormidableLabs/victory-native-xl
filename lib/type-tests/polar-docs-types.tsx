import * as React from "react";
import { View } from "react-native";
import { Fill, Group, Path, Text, type SkFont } from "react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import {
  Pie,
  PolarChart,
  useChartTransformState,
  usePolarChartContext,
  usePolarPressState,
  useSlicePath,
  type PieSliceData,
  type PolarPressState,
} from "victory-native";

// The snippets of website/docs/polar/polar-chart.md,
// website/docs/polar/pie/pie-press.md and use-slice-path.md compile.

declare const font: SkFont | null;

const DATA = [
  { label: "Rent", value: 1200, color: "#2563eb" },
  { label: "Food", value: 450, color: "#f97316" },
  { label: "Travel", value: 300, color: "#16a34a" },
  { label: "Other", value: 150, color: "#a855f7" },
];

// polar-chart.md

export function PressChart() {
  const { state } = usePolarPressState();
  const { state: transformState } = useChartTransformState();

  return (
    <PolarChart
      data={DATA}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      chartPressState={state}
      chartPressConfig={{ pan: { activateAfterLongPress: 0 } }}
      gestureHandlerConfig={{ enableContextMenu: false }}
      transformState={transformState}
      transformConfig={{
        panBounds: "canvas",
        zoomLimits: { x: { min: 1, max: 3 }, y: { min: 1, max: 3 } },
      }}
    >
      <Fill color="white" />
      <Pie.Chart />
    </PolarChart>
  );
}

export function CenterTitle({ font }: { font: SkFont | null }) {
  const { canvasSize } = usePolarChartContext();
  if (!font) return null;
  const width = font.measureText("Total").width;
  return (
    <Text
      font={font}
      text="Total"
      x={canvasSize.width / 2 - width / 2}
      y={canvasSize.height / 2}
    />
  );
}

// use-slice-path.md

function MyCustomSlice({ slice }: { slice: PieSliceData }) {
  const path = useSlicePath({ slice });
  return <Path path={path} color={slice.color} style="fill" />;
}

export function CustomSliceChart() {
  return (
    <PolarChart data={DATA} colorKey="color" valueKey="value" labelKey="label">
      <Pie.Chart>{({ slice }) => <MyCustomSlice slice={slice} />}</Pie.Chart>
    </PolarChart>
  );
}

// pie-press.md

function HighlightedSlice({
  slice,
  state,
}: {
  slice: PieSliceData;
  state: PolarPressState;
}) {
  const opacity = useDerivedValue(() => {
    if (!state.isActive.value || state.matchedIndex.value < 0) return 1;
    return DATA[state.matchedIndex.value]?.label === slice.label ? 1 : 0.35;
  });

  return (
    <Group opacity={opacity}>
      <Pie.Slice />
    </Group>
  );
}

const HOLE = 0.5;

export function usePressedOutsideHole(state: PolarPressState) {
  const { canvasSize } = usePolarChartContext();
  const holeRadius = (Math.min(canvasSize.width, canvasSize.height) / 2) * HOLE;

  return useDerivedValue(
    () =>
      state.isActive.value &&
      state.matchedIndex.value >= 0 &&
      state.radius.value >= holeRadius,
  );
}

function CenterLabel({
  font,
  state,
}: {
  font: SkFont | null;
  state: PolarPressState;
}) {
  const { canvasSize } = usePolarChartContext();
  const text = useDerivedValue(() =>
    state.isActive.value && state.matchedIndex.value >= 0
      ? `$${state.value.value}`
      : "",
  );
  const x = useDerivedValue(
    () => canvasSize.width / 2 - (font?.measureText(text.value).width ?? 0) / 2,
  );

  if (!font) return null;
  return <Text font={font} text={text} x={x} y={canvasSize.height / 2 + 6} />;
}

export function SpendingDonut() {
  const { state } = usePolarPressState();

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={state}
      >
        <Pie.Chart innerRadius="50%">
          {({ slice }) => <HighlightedSlice slice={slice} state={state} />}
        </Pie.Chart>
        <CenterLabel font={font} state={state} />
      </PolarChart>
    </View>
  );
}
