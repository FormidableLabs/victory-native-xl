import { useColorScheme, View } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import { Circle, Rect, Text, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, index) => ({
  day: index + 1,
  highTmp: 64 + 8 * Math.sin(index / 4) + 3 * Math.cos(index / 1.7),
}));

/**
 * Daily high with press tooltip
 *
 * A red line of the daily high over 31 days. Pressing adds a cursor, a dot and
 * a label with the day and temperature in degrees Fahrenheit. Press and hold,
 * then drag, to read a value. With a mouse, move the pointer over the chart.
 */
export default function GesturesPressTooltip() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state, isActive } = useChartPressState({ x: 0, y: { highTmp: 0 } });
  const label = useDerivedValue(
    () =>
      `Day ${state.x.value.value}: ${state.y.highTmp.value.value.toFixed(1)} °F`,
  );

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["highTmp"]}
        xAxis={axis}
        yAxis={[axis]}
        domainPadding={{ top: 32 }}
        chartPressState={state}
      >
        {({ points, chartBounds }) => (
          <>
            <Line points={points.highTmp} color="#ff453a" strokeWidth={3} />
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
                  cy={state.y.highTmp.position}
                  r={7}
                  color="#ff453a"
                />
                <Text
                  x={chartBounds.left + 8}
                  y={chartBounds.top + 16}
                  text={label}
                  font={font}
                  color={textColor}
                />
              </>
            )}
          </>
        )}
      </CartesianChart>
    </View>
  );
}
