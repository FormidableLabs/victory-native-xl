import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Pie, PolarChart } from "victory-native";

const CORNER_RADII = [0, 4, 8, 16];

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Spending donut with rounded slices
 *
 * A donut of five spending categories, Housing the largest, with gaps between
 * slices. Chips set the corner radius from 0 to 16.
 */
export default function PieCornerRadius() {
  const [cornerRadius, setCornerRadius] = useState(8);
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {CORNER_RADII.map((radius) => {
          const selected = radius === cornerRadius;
          return (
            <Pressable
              key={radius}
              role="radio"
              aria-checked={selected}
              onPress={() => setCornerRadius(radius)}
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
                {`${radius} px`}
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
          <Pie.Chart
            innerRadius="55%"
            padAngle={3}
            cornerRadius={cornerRadius}
          />
        </PolarChart>
      </View>
    </View>
  );
}
