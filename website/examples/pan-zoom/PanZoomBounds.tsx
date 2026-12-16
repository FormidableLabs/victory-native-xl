import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, useChartTransformState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 90 }, (_, day) => ({
  day,
  close: 120 + 14 * Math.sin(day / 9) + 5 * Math.cos(day / 2.7) + 0.15 * day,
}));

/**
 * Closing price with pan and zoom limits
 *
 * A blue line of a closing price over 90 days, opening on the last 30 days.
 * Panning stops at the first and last day and zoom has limits. Drag to pan;
 * pinch to zoom.
 */
export default function PanZoomBounds() {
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
        viewport={{ x: [60, 89] }}
        transformState={state}
        transformConfig={{
          pan: { dimensions: "x" },
          pinch: { dimensions: "x" },
          panBounds: { x: "data" },
          zoomLimits: { x: { min: 1 / 3, max: 4 } },
        }}
      >
        {({ points }) => (
          <Line points={points.close} color="#0a84ff" strokeWidth={2} />
        )}
      </CartesianChart>
    </View>
  );
}
