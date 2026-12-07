import { useEffect, useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, useChartFollowState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

// A reading every 250 ms; x is the time in seconds.
const INTERVAL_MS = 250;
const KEEP = 240;

const reading = (index: number) => {
  const second = index / 4;
  return {
    second,
    load: 50 + 22 * Math.sin(second / 3) + 9 * Math.sin(second * 1.7),
  };
};

/**
 * Live load with follow mode
 *
 * A blue line of a load reading that arrives four times a second, showing
 * the newest 10 seconds as it scrolls in at the right edge. Drag to pan back
 * in time; the chart pauses, and a Back to live button resumes it.
 */
export default function PanZoomFollow() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const textColor = dark ? "#e4e4e7" : "#27272a";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const [data, setData] = useState(() =>
    Array.from({ length: 60 }, (_, index) => reading(index)),
  );
  // Show 10 seconds; the newest reading scrolls in at the right edge.
  const { state, isFollowing, resume } = useChartFollowState({ span: 10 });

  useEffect(() => {
    let index = 60;
    const id = setInterval(() => {
      const next = reading(index++);
      setData((rows) => [...rows.slice(-(KEEP - 1)), next]);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 30,
        }}
      >
        <Text style={{ color: textColor, fontSize: 13, fontWeight: "600" }}>
          {isFollowing ? "Live" : "Paused"}
        </Text>
        {isFollowing ? null : (
          <Pressable
            role="button"
            onPress={resume}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: dark ? "#ffffff1a" : "#0000000d",
            }}
          >
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "600" }}>
              Back to live
            </Text>
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={data}
          xKey="second"
          yKeys={["load"]}
          // A fixed y domain: new readings never rescale y.
          domain={{ y: [0, 100] }}
          // New x ticks as the view moves.
          xAxis={{
            ...axis,
            enableRescaling: true,
            formatXLabel: (second) => `${second}s`,
          }}
          yAxis={[{ ...axis, formatYLabel: (value) => `${value}%` }]}
          transformState={state}
          transformConfig={{
            pan: { dimensions: "x" },
            pinch: { dimensions: "x" },
          }}
        >
          {({ points }) => (
            <Line points={points.load} color="#0a84ff" strokeWidth={2} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
