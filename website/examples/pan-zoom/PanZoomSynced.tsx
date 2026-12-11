import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import {
  Bar,
  CartesianChart,
  Line,
  useChartTransformState,
  type ViewportInput,
  type ChartTransformConfig,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 60 }, (_, day) => ({
  day,
  close: 84 + 9 * Math.sin(day / 6) + 3 * Math.cos(day / 1.9) + 0.2 * day,
  volume: Math.round(
    1200 + 500 * Math.sin(day / 2.2) + 300 * Math.cos(day / 5),
  ),
}));

const VIEWPORT: ViewportInput = { x: [29.5, 59.5] };
const TRANSFORM_CONFIG: ChartTransformConfig = {
  pan: { dimensions: "x" },
  pinch: { dimensions: "x" },
  panBounds: { x: [-0.5, DATA.length - 0.5] },
};

/**
 * Price line and volume bars
 *
 * Two linked charts over 60 days: a blue line of price above, and purple bars
 * of volume below. Both show the last 30 days. Drag either chart to pan both;
 * pinch to zoom both.
 */
export default function PanZoomSynced() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartTransformState();

  return (
    <View style={{ height: 300, gap: 8 }}>
      <View style={{ flex: 2 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["close"]}
          categoryLayout="band"
          xAxis={{ lineColor: axis.lineColor }}
          yAxis={[
            {
              ...axis,
              labelWidth: 40,
              formatYLabel: (value) => `$${value.toFixed(0)}`,
            },
          ]}
          viewport={VIEWPORT}
          transformState={state}
          transformConfig={TRANSFORM_CONFIG}
        >
          {({ points }) => (
            <Line points={points.close} color="#0a84ff" strokeWidth={2} />
          )}
        </CartesianChart>
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["volume"]}
          categoryLayout="band"
          xAxis={axis}
          yAxis={[{ ...axis, labelWidth: 40, tickCount: 3 }]}
          domain={{ y: [0] }}
          viewport={VIEWPORT}
          transformState={state}
          transformConfig={TRANSFORM_CONFIG}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.volume}
              chartBounds={chartBounds}
              color="#bf5af2"
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
