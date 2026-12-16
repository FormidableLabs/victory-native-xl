import { useRef } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import {
  CartesianChart,
  type CartesianChartRef,
  Line,
  useChartTransformState,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 90 }, (_, day) => ({
  day,
  close: 120 + 14 * Math.sin(day / 9) + 5 * Math.cos(day / 2.7) + 0.15 * day,
}));

/**
 * Closing price with viewport buttons
 *
 * A blue line of a closing price over 90 days. Buttons jump to the first week,
 * the last 30 days or the whole chart. Drag to pan; pinch to zoom.
 */
export default function PanZoomViewport() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartTransformState();
  const chartRef = useRef<CartesianChartRef>(null);

  const buttons = [
    {
      label: "First week",
      onPress: () =>
        chartRef.current?.actions.setViewport({ x: [0, 6] }, { animate: true }),
    },
    {
      label: "Last 30 days",
      onPress: () =>
        chartRef.current?.actions.setViewport(
          { x: [DATA.length - 30, DATA.length - 1] },
          { animate: true },
        ),
    },
    {
      label: "Whole chart",
      onPress: () => chartRef.current?.actions.resetViewport({ animate: true }),
    },
  ];

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {buttons.map((button) => (
          <Pressable
            key={button.label}
            role="button"
            onPress={button.onPress}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: dark ? "#ffffff1a" : "#0000000d",
            }}
          >
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "600" }}>
              {button.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          ref={chartRef}
          data={DATA}
          xKey="day"
          yKeys={["close"]}
          xAxis={axis}
          yAxis={[{ ...axis, formatYLabel: (value) => value.toFixed(0) }]}
          transformState={state}
          transformConfig={{
            pan: { dimensions: "x" },
            pinch: { dimensions: "x" },
          }}
        >
          {({ points }) => (
            <Line points={points.close} color="#0a84ff" strokeWidth={2} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
