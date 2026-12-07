import { useState } from "react";
import { useColorScheme, View } from "react-native";
import { useAnimatedReaction } from "react-native-reanimated";
import { LinearGradient, useFont, vec } from "react-native-skia";
import { Bar, CartesianChart, useChartPressState } from "victory-native";
import { scheduleOnRN } from "react-native-worklets";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i,
  highTmp: 55 + 10 * Math.sin(i / 4) + 4 * Math.cos(i * 1.7),
}));

const DEFAULT_INDEX = 2;

/**
 * Daily highs as pressed bars
 *
 * Thirty-one bars of daily high temperature that spring into place, in a
 * purple fade. The pressed bar, or the third bar when idle, turns green and
 * blue. Press and hold, then drag, to highlight a bar. With a mouse, move the
 * pointer over the chart.
 */
export default function CustomBarsPressed() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });
  const [activeIndex, setActiveIndex] = useState(DEFAULT_INDEX);

  // The pressed bar's index, or a default when nothing is pressed.
  useAnimatedReaction(
    () => state.matchedIndex.value,
    (index) => {
      scheduleOnRN(setActiveIndex, index < 0 ? DEFAULT_INDEX : index);
    },
  );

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
        {({ points, chartBounds }) =>
          points.highTmp.map((point, index) => (
            <Bar
              key={index}
              barCount={points.highTmp.length}
              points={[point]}
              chartBounds={chartBounds}
              animate={{ type: "spring" }}
            >
              <LinearGradient
                start={vec(0, chartBounds.top)}
                end={vec(0, chartBounds.bottom)}
                colors={
                  index === activeIndex
                    ? ["#24a148", "#0a84ff"]
                    : ["#bf5af2", "#bf5af250"]
                }
              />
            </Bar>
          ))
        }
      </CartesianChart>
    </View>
  );
}
