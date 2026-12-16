import { useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const OPTIONS = [
  { label: "tap: true", tap: true },
  { label: 'target: "lane"', tap: { target: "lane" } },
  { label: 'target: "mark"', tap: { target: "mark" } },
] as const;

const DATA = [
  { month: "Jan", rainfall: 78 },
  { month: "Feb", rainfall: 12 },
  { month: "Mar", rainfall: 64 },
  { month: "Apr", rainfall: 8 },
  { month: "May", rainfall: 95 },
  { month: "Jun", rainfall: 41 },
  { month: "Jul", rainfall: 5 },
  { month: "Aug", rainfall: 70 },
];

/**
 * Monthly rainfall with tap targets
 *
 * Eight bars of rainfall, January to August, from 5 in July to 95 in May. The
 * selected month shows in orange. Chips set how close a tap must be. Tap or
 * click a bar to select its month.
 */
export default function GesturesTapTarget() {
  const [option, setOption] = useState<(typeof OPTIONS)[number]>(OPTIONS[0]);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartPressState(
    { x: "", y: { rainfall: 0 } },
    {
      onSelectionChange: (index) =>
        setSelectedMonth(index === null ? null : DATA[index]?.month ?? null),
    },
  );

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
        {OPTIONS.map((item) => {
          const selected = item === option;
          return (
            <Pressable
              key={item.label}
              role="radio"
              aria-checked={selected}
              onPress={() => setOption(item)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: selected
                  ? dark
                    ? "#f3f4f7"
                    : "#0b1437"
                  : dark
                    ? "#ffffff1a"
                    : "#0000000d",
              }}
            >
              <Text
                style={{
                  color: selected ? (dark ? "#0b1437" : "#ffffff") : textColor,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
        <Text style={{ color: textColor, fontSize: 13 }}>
          Selected: {selectedMonth ?? "none"}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["rainfall"]}
          categoryLayout="band"
          xAxis={axis}
          yAxis={[axis]}
          domain={{ y: [0] }}
          chartPressState={state}
          chartPressConfig={{ tap: option.tap }}
        >
          {({ points, chartBounds }) => (
            <>
              <Bar
                points={points.rainfall}
                chartBounds={chartBounds}
                color="#159ab0"
                innerPadding={0.4}
                roundedCorners={{ topLeft: 4, topRight: 4 }}
              />
              <Bar
                points={points.rainfall.filter(
                  (point) => point.xValue === selectedMonth,
                )}
                chartBounds={chartBounds}
                color="#d97706"
                innerPadding={0.4}
                roundedCorners={{ topLeft: 4, topRight: 4 }}
              />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
