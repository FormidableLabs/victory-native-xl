import { useColorScheme, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { Circle, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const INIT_STATE = { x: 0, y: { highTmp: 0 } };

const DATA = Array.from({ length: 31 }, (_, day) => ({
  day,
  highTmp: 55 + 12 * Math.sin(day / 4) + 4 * Math.cos(day / 1.6),
}));

/**
 * Daily high with two press markers
 *
 * A red line of the daily high over 31 days. Each of two touches adds a marker
 * dot, one blue and one green, on the line. Hold two fingers on the chart and
 * drag them. A mouse moves only the blue dot.
 */
export default function GesturesMultiPress() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state: firstPress, isActive: isFirstPressActive } =
    useChartPressState(INIT_STATE);
  const { state: secondPress, isActive: isSecondPressActive } =
    useChartPressState(INIT_STATE);

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["highTmp"]}
        xAxis={axis}
        yAxis={[axis]}
        chartPressState={[firstPress, secondPress]}
      >
        {({ points }) => (
          <>
            <Line points={points.highTmp} color="#ff453a" strokeWidth={3} />
            {isFirstPressActive && (
              <ToolTip
                x={firstPress.x.position}
                y={firstPress.y.highTmp.position}
                color="#0a84ff"
              />
            )}
            {isSecondPressActive && (
              <ToolTip
                x={secondPress.x.position}
                y={secondPress.y.highTmp.position}
                color="#24a148"
              />
            )}
          </>
        )}
      </CartesianChart>
    </View>
  );
}

function ToolTip({
  x,
  y,
  color,
}: {
  x: SharedValue<number>;
  y: SharedValue<number>;
  color: string;
}) {
  return <Circle cx={x} cy={y} r={8} color={color} />;
}
