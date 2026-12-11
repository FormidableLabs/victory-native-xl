import { useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, HorizontalBar } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const POSITIONS = ["top", "bottom", "left", "right"] as const;
type LabelPosition = (typeof POSITIONS)[number];

// Share of revenue by channel, in percent.
const DATA = [
  { channel: "Web", share: 41 },
  { channel: "Books", share: 27 },
  { channel: "Audio", share: 22 },
  { channel: "Merch", share: 10 },
];

/**
 * Revenue share by channel with labels
 *
 * Four horizontal teal bars of revenue share: Web 41, Books 27, Audio 22 and
 * Merch 10 percent. Each bar has a percent label. Chips move the labels around
 * the bars.
 */
export default function HorizontalBarLabelPositions() {
  const [position, setPosition] = useState<LabelPosition>("right");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const labelColor = dark ? "#d4d4d8" : "#3f3f46";
  const lineColor = dark ? "#ffffff26" : "#00000026";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {POSITIONS.map((value) => {
          const selected = value === position;
          return (
            <Pressable
              key={value}
              role="radio"
              aria-checked={selected}
              onPress={() => setPosition(value)}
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
                {value}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          orientation="horizontal"
          data={DATA}
          xKey="channel"
          yKeys={["share"]}
          domain={{ x: [0, 50] }}
          domainPadding={{ top: 30, bottom: 30, left: 36, right: 36 }}
          xAxis={{ font, labelColor, lineColor, tickCount: 5 }}
          yAxis={[{ font, labelColor, lineWidth: 0 }]}
          frame={{ lineWidth: 0 }}
        >
          {({ points, chartBounds }) => (
            <HorizontalBar
              points={points.share}
              chartBounds={chartBounds}
              barWidth={20}
              color="#159ab0"
              labels={{
                font,
                color: labelColor,
                position,
                formatLabel: (value) => (value == null ? "" : `${value}%`),
              }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
