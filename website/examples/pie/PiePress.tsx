import { View, useColorScheme } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import { Group, Text, useFont, type SkFont } from "react-native-skia";
import {
  Pie,
  PolarChart,
  usePolarChartContext,
  usePolarPressState,
  type PieSliceData,
  type PolarPressState,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { label: "Rent", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#d97706" },
  { label: "Travel", value: 300, color: "#24a148" },
  { label: "Other", value: 150, color: "#bf5af2" },
];

function HighlightedSlice({
  slice,
  state,
}: {
  slice: PieSliceData;
  state: PolarPressState;
}) {
  const opacity = useDerivedValue(() => {
    if (!state.isActive.value || state.matchedIndex.value < 0) return 1;
    return state.matchedIndex.value === slice.index ? 1 : 0.35;
  });

  return (
    <Group opacity={opacity}>
      <Pie.Slice />
    </Group>
  );
}

function CenterLabel({
  font,
  state,
  color,
}: {
  font: SkFont | null;
  state: PolarPressState;
  color: string;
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
  return (
    <Text
      font={font}
      text={text}
      x={x}
      y={canvasSize.height / 2 + 6}
      color={color}
    />
  );
}

/**
 * Expenses donut with press highlight
 *
 * A donut of four expenses: Rent 1200, Food 450, Travel 300 and Other 150.
 * Pressing a slice dims the others and shows its value in the center. Press
 * and hold a slice, then drag around the ring. With a mouse, move the pointer
 * over the slices.
 */
export default function PiePress() {
  const { state } = usePolarPressState();
  const font = useFont(inter, 18);
  const dark = useColorScheme() === "dark";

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
        <CenterLabel
          font={font}
          state={state}
          color={dark ? "#e4e4e7" : "#27272a"}
        />
      </PolarChart>
    </View>
  );
}
