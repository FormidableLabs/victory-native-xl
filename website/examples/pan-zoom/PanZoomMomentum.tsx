import { useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart, useChartTransformState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const OPTIONS = ["momentum", "rubberBand", "snap"] as const;
type Option = (typeof OPTIONS)[number];

const DAYS = 56;
const DATA = Array.from({ length: DAYS }, (_, day) => ({
  day,
  steps: Math.round(
    8000 + 2500 * Math.sin(day / 3) + 1500 * Math.cos(day / 1.3),
  ),
}));

/**
 * Daily steps with momentum panning
 *
 * Green bars of daily steps over 56 days, showing two weeks at a time. Chips
 * toggle momentum, rubber band and snap. Drag sideways to pan, and let go
 * while you still move.
 */
export default function PanZoomMomentum() {
  const [enabled, setEnabled] = useState<Option[]>(["momentum"]);
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartTransformState();

  const toggle = (option: Option) =>
    setEnabled((current) =>
      current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option],
    );

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {OPTIONS.map((option) => {
          const selected = enabled.includes(option);
          return (
            <Pressable
              key={option}
              role="switch"
              aria-checked={selected}
              onPress={() => toggle(option)}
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
          xKey="day"
          yKeys={["steps"]}
          categoryLayout="band"
          xAxis={axis}
          yAxis={[axis]}
          domain={{ y: [0] }}
          viewport={{ x: [-0.5, 13.5] }}
          transformState={state}
          transformConfig={{
            pan: { dimensions: "x" },
            pinch: { enabled: false },
            panBounds: { x: [-0.5, DAYS - 0.5] },
            momentum: enabled.includes("momentum"),
            overscroll: enabled.includes("rubberBand") ? "rubberBand" : "clamp",
            snap: enabled.includes("snap") ? { x: 7 } : undefined,
          }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.steps}
              chartBounds={chartBounds}
              color="#24a148"
              roundedCorners={{ topLeft: 3, topRight: 3 }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
