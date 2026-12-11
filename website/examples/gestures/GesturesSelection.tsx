import { useState } from "react";
import { Text, useColorScheme, View } from "react-native";
import { Circle, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, index) => ({
  day: index + 1,
  highTmp: 64 + 8 * Math.sin(index / 4) + 3 * Math.cos(index / 1.7),
}));

const INITIAL_INDEX = DATA.length - 1;

/**
 * Daily high with selected day
 *
 * A blue line of the daily high over 31 days. A dot marks the selected day,
 * starting on the last day, and a label names it. Tap or click a day to select
 * it. Press, drag and release to keep a day. With a mouse, the dot follows the
 * pointer.
 */
export default function GesturesSelection() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    INITIAL_INDEX,
  );
  const { state, isActive, isSelected } = useChartPressState(
    { x: 0, y: { highTmp: 0 } },
    {
      initialSelectedIndex: INITIAL_INDEX,
      onSelectionChange: setSelectedIndex,
    },
  );
  const selected = selectedIndex === null ? undefined : DATA[selectedIndex];

  return (
    <View style={{ height: 300, gap: 12 }}>
      <Text style={{ color: textColor, fontSize: 13, fontWeight: "600" }}>
        {selected
          ? `Selected: day ${selected.day}, ${selected.highTmp.toFixed(1)} °F`
          : "Nothing selected"}
      </Text>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["highTmp"]}
          xAxis={axis}
          yAxis={[axis]}
          chartPressState={state}
          chartPressConfig={{ tap: true, selectOnRelease: true }}
        >
          {({ points }) => (
            <>
              <Line points={points.highTmp} color="#0a84ff" strokeWidth={3} />
              {(isActive || isSelected) && (
                <Circle
                  cx={state.x.position}
                  cy={state.y.highTmp.position}
                  r={7}
                  color="#0a84ff"
                />
              )}
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
