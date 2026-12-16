import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { CartesianChart, StackedBar } from "victory-native";

const SERIES = ["social", "video", "work"] as const;
const COLORS = ["#0a84ff", "#159ab0", "#5e5ce6"];

const DATA = [
  { day: "Mon", social: 1.6, video: 1.2, work: 3.1 },
  { day: "Tue", social: 1.4, video: 0.9, work: 3.4 },
  { day: "Wed", social: 1.9, video: 1.1, work: 2.8 },
  { day: "Thu", social: 1.2, video: 1.5, work: 3.2 },
  { day: "Fri", social: 2.1, video: 1.8, work: 2.4 },
  { day: "Sat", social: 2.6, video: 2.9, work: 0.6 },
  { day: "Sun", social: 2.4, video: 3.1, work: 0.3 },
];

/**
 * Screen time with a highlighted series
 *
 * Hours of social, video and work screen time for Monday to Sunday as stacked
 * bars. Chips highlight one series and fade the others.
 */
export default function StackedBarOptions() {
  // -1 highlights every series.
  const [highlight, setHighlight] = useState(-1);
  const dark = useColorScheme() === "dark";
  const options = ["all", ...SERIES];

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {options.map((label, index) => {
          const selected = index - 1 === highlight;
          return (
            <Pressable
              key={label}
              role="radio"
              aria-checked={selected}
              onPress={() => setHighlight(index - 1)}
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
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={[...SERIES]}
          categoryLayout="band"
          domain={{ y: [0, 8] }}
        >
          {({ points, chartBounds }) => (
            <StackedBar
              points={[points.social, points.video, points.work]}
              chartBounds={chartBounds}
              innerPadding={0.35}
              colors={COLORS}
              barOptions={({ seriesIndex, isTop }) => ({
                opacity:
                  highlight === -1 || highlight === seriesIndex ? 1 : 0.25,
                roundedCorners: isTop ? { topLeft: 6, topRight: 6 } : undefined,
              })}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
