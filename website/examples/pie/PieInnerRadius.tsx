import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Pie, PolarChart } from "victory-native";

const INNER_RADII: (number | string)[] = [0, "30%", "50%", "70%", 40];

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Spending donut with hole sizes
 *
 * A pie of five spending categories, Housing the largest. Chips set the inner
 * radius from a full pie to a percentage hole or a fixed 40 pixels.
 */
export default function PieInnerRadius() {
  const [innerRadius, setInnerRadius] = useState<number | string>("50%");
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {INNER_RADII.map((radius) => {
          const selected = radius === innerRadius;
          return (
            <Pressable
              key={radius}
              role="radio"
              aria-checked={selected}
              onPress={() => setInnerRadius(radius)}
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
                {typeof radius === "number" ? `${radius} px` : radius}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <PolarChart
          data={DATA}
          labelKey="label"
          valueKey="value"
          colorKey="color"
        >
          <Pie.Chart innerRadius={innerRadius} />
        </PolarChart>
      </View>
    </View>
  );
}
