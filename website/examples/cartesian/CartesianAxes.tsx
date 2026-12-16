import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const TICK_COUNTS = [2, 4, 8];

const DATA = [
  { month: "Jan", revenue: 42 },
  { month: "Feb", revenue: 47 },
  { month: "Mar", revenue: 55 },
  { month: "Apr", revenue: 51 },
  { month: "May", revenue: 63 },
  { month: "Jun", revenue: 71 },
  { month: "Jul", revenue: 68 },
  { month: "Aug", revenue: 74 },
  { month: "Sep", revenue: 80 },
  { month: "Oct", revenue: 77 },
  { month: "Nov", revenue: 88 },
  { month: "Dec", revenue: 96 },
];

const formatRevenue = (value: number) => `$${value}k`;

/**
 * Monthly revenue with titled axes
 *
 * A blue line of monthly revenue in thousands of dollars, January to December,
 * rising from 42 to 96. The axes carry titles. Chips set how many y ticks
 * show.
 */
export default function CartesianAxes() {
  const [tickCount, setTickCount] = useState(4);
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
        {TICK_COUNTS.map((count) => {
          const selected = count === tickCount;
          return (
            <Pressable
              key={count}
              role="radio"
              aria-checked={selected}
              onPress={() => setTickCount(count)}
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
                tickCount: {count}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["revenue"]}
          domainPadding={{ top: 12, bottom: 8 }}
          xAxis={{ ...axis, title: { text: "Month" } }}
          yAxis={[
            {
              ...axis,
              tickCount,
              formatYLabel: formatRevenue,
              title: { text: "Revenue" },
            },
          ]}
        >
          {({ points }) => (
            <Line points={points.revenue} color="#0a84ff" strokeWidth={3} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
