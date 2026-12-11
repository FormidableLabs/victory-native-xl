import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Bar, CartesianChart } from "victory-native";

type SizeOption = { label: string; barWidth?: number; barCount?: number };

const SIZES = [
  { label: "default" },
  { label: "barWidth 12", barWidth: 12 },
  { label: "barCount 12", barCount: 12 },
] as const satisfies readonly SizeOption[];

const DATA = [
  { month: "Jan", visits: 820 },
  { month: "Feb", visits: 940 },
  { month: "Mar", visits: 1180 },
  { month: "Apr", visits: 1050 },
  { month: "May", visits: 1320 },
  { month: "Jun", visits: 1240 },
];

/**
 * Monthly visits with bar sizing
 *
 * Visits for January to June as green bars. Chips compare the default bar width
 * with a fixed width of 12 and with a bar count of 12.
 */
export default function BarWidthCount() {
  const [size, setSize] = useState<SizeOption>(SIZES[0]);
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {SIZES.map((option) => {
          const selected = option === size;
          return (
            <Pressable
              key={option.label}
              role="radio"
              aria-checked={selected}
              onPress={() => setSize(option)}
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
          yKeys={["visits"]}
          categoryLayout="band"
          domain={{ y: [0] }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.visits}
              chartBounds={chartBounds}
              barWidth={size.barWidth}
              barCount={size.barCount}
              color="#24a148"
              roundedCorners={{ topLeft: 4, topRight: 4 }}
              animate={{ type: "timing", duration: 300 }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
