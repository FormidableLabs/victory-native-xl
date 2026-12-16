import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Pie, PolarChart } from "victory-native";

type Shape = { name: string; startAngle: number; circleSweepDegrees: number };

const SHAPES = [
  { name: "Default", startAngle: 0, circleSweepDegrees: 360 },
  { name: "From the top", startAngle: -90, circleSweepDegrees: 360 },
  { name: "Half circle", startAngle: 180, circleSweepDegrees: 180 },
  { name: "Three quarters", startAngle: 135, circleSweepDegrees: 270 },
] as const satisfies readonly Shape[];

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Spending donut with start angle
 *
 * A donut of five spending categories, Housing the largest. Chips set where
 * the donut starts and how far it sweeps: full circle, half circle or three
 * quarters.
 */
export default function PieStartAngle() {
  const [shape, setShape] = useState<Shape>(SHAPES[1]);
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
              key={option.name}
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
                {option.name}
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
            innerRadius="50%"
            startAngle={shape.startAngle}
            circleSweepDegrees={shape.circleSweepDegrees}
          />
        </PolarChart>
      </View>
    </View>
  );
}
