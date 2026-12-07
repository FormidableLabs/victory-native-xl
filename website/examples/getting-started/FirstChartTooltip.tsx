import { useColorScheme, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { Circle, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i,
  highTmp: 55 + 10 * Math.sin(i / 4) + 4 * Math.cos(i * 1.7),
}));

/**
 * First chart: highs with tooltip
 *
 * A blue line of daily high temperature over 31 days, with axes. An orange dot
 * follows the pressed point. Move the pointer over the chart, or press and
 * hold, then drag.
 */
export default function FirstChartTooltip() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state, isActive } = useChartPressState({ x: 0, y: { highTmp: 0 } });

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["highTmp"]}
        xAxis={axis}
        yAxis={[axis]}
        chartPressState={state}
      >
        {({ points }) => (
          <>
            <Line points={points.highTmp} color="#0a84ff" strokeWidth={3} />
            {isActive && (
              <ToolTip x={state.x.position} y={state.y.highTmp.position} />
            )}
          </>
        )}
      </CartesianChart>
    </View>
  );
}

function ToolTip({ x, y }: { x: SharedValue<number>; y: SharedValue<number> }) {
  return <Circle cx={x} cy={y} r={8} color="#d97706" />;
}
