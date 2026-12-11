import { useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { Circle, Rect, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const OPTIONS = [
  { label: "hover: default", hover: undefined },
  { label: "hover: false", hover: false },
];

const DATA = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  visitors: Math.round(
    420 + 300 * Math.sin((hour - 8) / 3.8) + 60 * Math.cos(hour / 1.3),
  ),
}));

/**
 * Hourly visitors with hover cursor
 *
 * A purple line of visitors over 24 hours. A vertical cursor and a dot mark
 * the pointed hour, and a label shows whether the chart is active. Chips turn
 * hover off. Hover or press and drag to read a value.
 */
export default function GesturesHover() {
  const [hover, setHover] = useState<boolean | undefined>(undefined);
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { visitors: 0 },
  });

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
        }}
      >
        {OPTIONS.map((option) => {
          const selected = option.hover === hover;
          return (
            <Pressable
              key={option.label}
              role="radio"
              aria-checked={selected}
              onPress={() => setHover(option.hover)}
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
                  color: selected ? (dark ? "#0b1437" : "#ffffff") : textColor,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
        <Text style={{ color: textColor, fontSize: 13 }}>
          isActive: {String(isActive)}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="hour"
          yKeys={["visitors"]}
          xAxis={axis}
          yAxis={[axis]}
          chartPressState={state}
          chartPressConfig={{ hover }}
        >
          {({ points, chartBounds }) => (
            <>
              <Line points={points.visitors} color="#bf5af2" strokeWidth={3} />
              {isActive && (
                <>
                  <Rect
                    x={state.x.position}
                    y={chartBounds.top}
                    width={1}
                    height={chartBounds.bottom - chartBounds.top}
                    color={textColor}
                  />
                  <Circle
                    cx={state.x.position}
                    cy={state.y.visitors.position}
                    r={7}
                    color="#bf5af2"
                  />
                </>
              )}
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
