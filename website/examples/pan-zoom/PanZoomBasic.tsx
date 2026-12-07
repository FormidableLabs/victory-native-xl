import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, useChartTransformState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 90 }, (_, day) => ({
  day,
  close: 120 + 14 * Math.sin(day / 9) + 5 * Math.cos(day / 2.7) + 0.15 * day,
}));

/**
 * Closing price with pan and zoom
 *
 * A blue line of a closing price over 90 days, drifting upward with ripples.
 * Drag to pan; pinch to zoom.
 */
export default function PanZoomBasic() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartTransformState();

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["close"]}
        xAxis={axis}
        yAxis={[{ ...axis, formatYLabel: (value) => value.toFixed(0) }]}
        transformState={state}
      >
        {({ points }) => (
          <Line points={points.close} color="#0a84ff" strokeWidth={2} />
        )}
      </CartesianChart>
    </View>
  );
}
