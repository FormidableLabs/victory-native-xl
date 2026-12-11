import { useColorScheme, View } from "react-native";
import { Circle, useFont } from "react-native-skia";
import {
  CartesianChart,
  Line,
  useChartPressState,
  useChartTransformState,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 90 }, (_, day) => ({
  day,
  temperature: 60 + 12 * Math.sin(day / 7) + 4 * Math.cos(day / 2.3),
}));

/**
 * Daily temperature with press and pan
 *
 * A green line of temperature over 90 days. A dot marks the pressed point.
 * Drag sideways to pan; press and hold, then drag, to read a value. With a
 * mouse, the dot follows the pointer.
 */
export default function PanZoomPress() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state: transformState } = useChartTransformState();
  const { state: pressState, isActive } = useChartPressState({
    x: 0,
    y: { temperature: 0 },
  });

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["temperature"]}
        xAxis={axis}
        yAxis={[axis]}
        transformState={transformState}
        transformConfig={{
          pan: { dimensions: "x" },
          pinch: { dimensions: "x" },
        }}
        chartPressState={pressState}
        chartPressConfig={{ pan: { activateAfterLongPress: 150 } }}
      >
        {({ points }) => (
          <>
            <Line points={points.temperature} color="#24a148" strokeWidth={3} />
            {isActive && (
              <Circle
                cx={pressState.x.position}
                cy={pressState.y.temperature.position}
                r={7}
                color="#24a148"
              />
            )}
          </>
        )}
      </CartesianChart>
    </View>
  );
}
