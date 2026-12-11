import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { CartesianChart, StackedArea } from "victory-native";

const SOURCES = ["wind", "gas", "solar"] as const;
type Source = (typeof SOURCES)[number];

// Electricity supply over a day, in gigawatts.
const DATA = Array.from({ length: 25 }, (_, hour) => ({
  hour,
  wind: 6 + 2 * Math.cos(hour / 4),
  gas: 9 + 3 * Math.sin((hour - 12) / 4),
  solar: Math.max(0, 9 * Math.sin(((hour - 6) / 12) * Math.PI)),
}));

/**
 * Electricity supply with a highlighted layer
 *
 * Electricity supply over a day as stacked areas for wind, gas and solar. One
 * layer is full strength and the others are faded. Chips pick the highlighted
 * layer.
 */
export default function StackedAreaHighlight() {
  const [highlighted, setHighlighted] = useState<Source>("solar");
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {SOURCES.map((source) => {
          const selected = source === highlighted;
          return (
            <Pressable
              key={source}
              role="radio"
              aria-checked={selected}
              onPress={() => setHighlighted(source)}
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
                {source}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="hour"
          yKeys={[...SOURCES]}
          domain={{ y: [0, 35] }}
        >
          {({ points, chartBounds }) => (
            <StackedArea
              points={[points.wind, points.gas, points.solar]}
              y0={chartBounds.bottom}
              colors={["#159ab0", "#bf5af2", "#d97706"]}
              curveType="monotoneX"
              // Called once per layer, bottom layer first.
              areaOptions={({ rowIndex }) => ({
                opacity: SOURCES[rowIndex] === highlighted ? 1 : 0.25,
              })}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
