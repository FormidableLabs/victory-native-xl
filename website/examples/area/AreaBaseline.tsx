import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Area, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const BASELINES = ["chartBounds.bottom", "yScale(0)"] as const;
type Baseline = (typeof BASELINES)[number];

// Monthly net cash flow, in thousands.
const DATA = [
  { month: "Jan", cashFlow: 12 },
  { month: "Feb", cashFlow: 8 },
  { month: "Mar", cashFlow: -4 },
  { month: "Apr", cashFlow: -9 },
  { month: "May", cashFlow: 3 },
  { month: "Jun", cashFlow: 15 },
  { month: "Jul", cashFlow: 22 },
  { month: "Aug", cashFlow: 10 },
  { month: "Sep", cashFlow: -6 },
  { month: "Oct", cashFlow: 4 },
  { month: "Nov", cashFlow: 18 },
  { month: "Dec", cashFlow: 25 },
];

/**
 * Monthly net cash flow as an area
 *
 * Net cash flow for twelve months in thousands, drawn as a green area. Values
 * dip below zero from March to April and in September. Chips switch the area
 * baseline between the plot bottom and the zero line.
 */
export default function AreaBaseline() {
  const [baseline, setBaseline] = useState<Baseline>("yScale(0)");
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
        {BASELINES.map((option) => {
          const selected = option === baseline;
          return (
            <Pressable
              key={option}
              role="radio"
              aria-checked={selected}
              onPress={() => setBaseline(option)}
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
                  color: selected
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
                y0={option}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["cashFlow"]}
          xAxis={axis}
          yAxis={[{ ...axis, formatYLabel: (value) => `${value}k` }]}
        >
          {({ points, chartBounds, yScale }) => (
            <Area
              points={points.cashFlow}
              y0={baseline === "yScale(0)" ? yScale(0) : chartBounds.bottom}
              color="#24a148"
              opacity={0.8}
              animate={{ type: "timing", duration: 300 }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
