import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart, type BarLabelConfig } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const POSITIONS: BarLabelConfig["position"][] = [
  "top",
  "bottom",
  "left",
  "right",
];

const DATA = [
  { month: "Jan", rainfall: 78 },
  { month: "Feb", rainfall: 64 },
  { month: "Mar", rainfall: 52 },
  { month: "Apr", rainfall: 41 },
  { month: "May", rainfall: 35 },
];

/**
 * Monthly rainfall with value labels
 *
 * Rainfall for January to May as blue bars, each with a label in millimetres.
 * Rainfall falls each month. Chips move the labels above, inside or beside
 * the bars.
 */
export default function BarLabels() {
  const [position, setPosition] = useState<BarLabelConfig["position"]>("top");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";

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
          data={DATA}
          xKey="month"
          yKeys={["rainfall"]}
          categoryLayout="band"
          domain={{ y: [0, 90] }}
          // Room for "left" and "right" labels beside the end bars.
          domainPadding={{ left: 32, right: 32 }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.rainfall}
              chartBounds={chartBounds}
              innerPadding={0.55}
              color="#0a84ff"
              roundedCorners={{ topLeft: 4, topRight: 4 }}
              labels={{
                position,
                font,
                // A "bottom" label sits inside the bar, on the bar's colour.
                color:
                  position === "bottom"
                    ? "#000000"
                    : dark
                      ? "#e4e4e7"
                      : "#27272a",
              }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
