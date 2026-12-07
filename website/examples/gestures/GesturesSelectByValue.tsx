import { useRef, useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import {
  Bar,
  CartesianChart,
  type CartesianChartRef,
  useChartPressState,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { day: "Mon", steps: 8432 },
  { day: "Tue", steps: 10211 },
  { day: "Wed", steps: 6120 },
  { day: "Thu", steps: 9050 },
  { day: "Fri", steps: 11874 },
  { day: "Sat", steps: 14302 },
  { day: "Sun", steps: 4980 },
];

const MOST = Math.max(...DATA.map((datum) => datum.steps));
const FEWEST = Math.min(...DATA.map((datum) => datum.steps));

/**
 * Daily steps with highlighted day
 *
 * Seven bars of steps, Monday to Sunday, from 4,980 on Sunday to 14,302 on
 * Saturday. The selected day shows in orange. Buttons select the day with the
 * most or fewest steps, or clear the selection.
 */
export default function GesturesSelectByValue() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const { state } = useChartPressState(
    { x: "", y: { steps: 0 } },
    {
      onSelectionChange: (index) =>
        setSelectedDay(index === null ? null : DATA[index]?.day ?? null),
    },
  );
  const chartRef = useRef<CartesianChartRef<typeof state>>(null);

  const selectSteps = (steps: number) => {
    const index = DATA.findIndex((datum) => datum.steps === steps);
    if (index === -1) chartRef.current?.actions.clearSelection(state);
    else chartRef.current?.actions.select(state, index);
  };

  const buttons = [
    { label: "Most steps", onPress: () => selectSteps(MOST) },
    { label: "Fewest steps", onPress: () => selectSteps(FEWEST) },
    {
      label: "Clear",
      onPress: () => chartRef.current?.actions.clearSelection(state),
    },
  ];

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
        }}
      >
        {buttons.map((button) => (
          <Pressable
            key={button.label}
            role="button"
            onPress={button.onPress}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: dark ? "#ffffff1a" : "#0000000d",
            }}
          >
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "600" }}>
              {button.label}
            </Text>
          </Pressable>
        ))}
        <Text style={{ color: textColor, fontSize: 13 }}>
          Selected: {selectedDay ?? "none"}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          ref={chartRef}
          data={DATA}
          xKey="day"
          yKeys={["steps"]}
          categoryLayout="band"
          xAxis={axis}
          yAxis={[axis]}
          domain={{ y: [0] }}
          chartPressState={state}
        >
          {({ points, chartBounds }) => (
            <>
              <Bar
                points={points.steps}
                chartBounds={chartBounds}
                color="#0a84ff"
                roundedCorners={{ topLeft: 4, topRight: 4 }}
              />
              <Bar
                points={points.steps.filter(
                  (point) => point.xValue === selectedDay,
                )}
                chartBounds={chartBounds}
                color="#d97706"
                roundedCorners={{ topLeft: 4, topRight: 4 }}
              />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
