import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { CartesianChart, Scatter, type ScatterShape } from "victory-native";

const SHAPES: ScatterShape[] = ["circle", "square", "star"];

const DATA = Array.from({ length: 12 }, (_, month) => ({
  month,
  visits: 30 + 12 * Math.sin(month / 2) + 4 * Math.cos(month * 1.4),
}));

/**
 * Monthly visits with selectable marker shape
 *
 * Visits for twelve months as amber markers. Chips switch the marker shape
 * between circle, square and star.
 */
export default function ScatterShapes() {
  const [shape, setShape] = useState<ScatterShape>("star");
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {SHAPES.map((option) => {
          const selected = option === shape;
          return (
            <Pressable
              key={option}
              role="radio"
              aria-checked={selected}
              onPress={() => setShape(option)}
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
                {option}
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
          domainPadding={16}
        >
          {({ points }) => (
            <Scatter
              points={points.visits}
              shape={shape}
              radius={9}
              color="#d97706"
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
