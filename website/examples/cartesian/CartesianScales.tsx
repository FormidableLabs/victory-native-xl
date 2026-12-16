import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, type AxisScaleType } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const SCALES: AxisScaleType[] = ["linear", "log"];

const DATA = [
  { month: "Jan", users: 120 },
  { month: "Feb", users: 260 },
  { month: "Mar", users: 480 },
  { month: "Apr", users: 1100 },
  { month: "May", users: 2300 },
  { month: "Jun", users: 4100 },
  { month: "Jul", users: 8800 },
  { month: "Aug", users: 15000 },
  { month: "Sep", users: 31000 },
  { month: "Oct", users: 52000 },
  { month: "Nov", users: 98000 },
  { month: "Dec", users: 160000 },
];

const formatUsers = (value: number) =>
  value >= 1e6
    ? `${value / 1e6}M`
    : value >= 1000
      ? `${value / 1000}k`
      : String(value);

/**
 * Monthly users on linear or log scale
 *
 * A green line of monthly users, from 120 in January to 160,000 in December.
 * Chips switch the y axis between linear and log; on log, the growth reads as
 * a near straight line.
 */
export default function CartesianScales() {
  const [scale, setScale] = useState<AxisScaleType>("log");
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
        {SCALES.map((item) => {
          const selected = item === scale;
          return (
            <Pressable
              key={item}
              role="radio"
              aria-checked={selected}
              onPress={() => setScale(item)}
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
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["users"]}
          domainPadding={{ top: 12, bottom: 8 }}
          xAxis={axis}
          yAxis={[{ ...axis, scale, formatYLabel: formatUsers }]}
        >
          {({ points }) => (
            <Line points={points.users} color="#24a148" strokeWidth={3} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
