import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const BASELINES = [0, 50];

const DATA = [
  { team: "A", score: 62 },
  { team: "B", score: 47 },
  { team: "C", score: 55 },
  { team: "D", score: 38 },
  { team: "E", score: 71 },
  { team: "F", score: 52 },
];

/**
 * Team scores as bars from a baseline
 *
 * Scores for teams A to F as orange bars. Chips set the baseline to 0 or 50. At
 * 50, scores below it hang down from it.
 */
export default function BarBaseline() {
  const [baseline, setBaseline] = useState(50);
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {BASELINES.map((value) => {
          const selected = value === baseline;
          return (
            <Pressable
              key={value}
              role="radio"
              aria-checked={selected}
              onPress={() => setBaseline(value)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: selected
                  ? dark
                    ? "#f3f4f7"
                    : "#0b1437"
                  : dark
                    ? "#ffffff1a"
                    : "#0000000d",
              }}
            >
              <Text
                style={{
                  color: selected
                    ? dark
                      ? "#0b1437"
                      : "#ffffff"
                    : dark
                      ? "#e4e4e7"
                      : "#27272a",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                baseline {value}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="team"
          yKeys={["score"]}
          categoryLayout="band"
          domain={{ y: [0, 80] }}
          xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
          yAxis={[axis]}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.score}
              chartBounds={chartBounds}
              baseline={baseline}
              innerPadding={0.4}
              color="#d97706"
              roundedCorners={{ topLeft: 5, topRight: 5 }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
