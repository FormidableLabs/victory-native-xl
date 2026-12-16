import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart, type RoundedCorners } from "victory-native";
import inter from "../assets/inter-medium.ttf";

type CornerOption = { label: string; corners?: RoundedCorners };

const CORNERS = [
  { label: "none" },
  { label: "top 6", corners: { topLeft: 6, topRight: 6 } },
  {
    label: "all 6",
    corners: { topLeft: 6, topRight: 6, bottomLeft: 6, bottomRight: 6 },
  },
  { label: "top 100", corners: { topLeft: 100, topRight: 100 } },
] as const satisfies readonly CornerOption[];

const DATA = [
  { month: "Jan", profit: 12 },
  { month: "Feb", profit: 18 },
  { month: "Mar", profit: -6 },
  { month: "Apr", profit: 9 },
  { month: "May", profit: -11 },
  { month: "Jun", profit: 15 },
];

/**
 * Monthly profit with rounded bar corners
 *
 * Profit for January to June as purple bars. May and March are negative and
 * drop below zero. Chips change which corners of the bars are rounded.
 */
export default function BarRoundedCorners() {
  const [selected, setSelected] = useState<CornerOption>(CORNERS[1]);
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {CORNERS.map((option) => {
          const isSelected = option === selected;
          return (
            <Pressable
              key={option.label}
              role="radio"
              aria-checked={isSelected}
              onPress={() => setSelected(option)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: isSelected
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
                  color: isSelected
                    ? dark
                      ? "#0b1437"
                      : "#ffffff"
                    : dark
                      ? "#e4e4e7"
                      : "#27272a",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["profit"]}
          categoryLayout="band"
          xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
          yAxis={[axis]}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.profit}
              chartBounds={chartBounds}
              innerPadding={0.4}
              roundedCorners={selected.corners}
              color="#bf5af2"
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
