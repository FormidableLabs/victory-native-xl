import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, Line, type FrameConfig } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const STYLES = ["hairline", "2 px", "left + bottom", "dashed"] as const;

type FrameStyle = (typeof STYLES)[number];

const FRAMES: Record<FrameStyle, FrameConfig> = {
  hairline: {},
  "2 px": { lineWidth: 2 },
  "left + bottom": { lineWidth: { top: 0, right: 0, bottom: 2, left: 2 } },
  dashed: {
    lineWidth: 1,
    linePathEffect: <DashPathEffect intervals={[4, 4]} />,
  },
};

const DATA = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  load: Math.round(40 + 25 * Math.sin((hour - 8) / 3.5) + 6 * Math.cos(hour)),
}));

/**
 * Hourly load with frame styles
 *
 * A purple line of load over 24 hours, rising and falling through the day,
 * inside a frame. Chips switch the frame between hairline, 2 px, left and
 * bottom only, and dashed.
 */
export default function CartesianFrame() {
  const [style, setStyle] = useState<FrameStyle>("left + bottom");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineWidth: 0,
  };

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {STYLES.map((item) => {
          const selected = item === style;
          return (
            <Pressable
              key={item}
              role="radio"
              aria-checked={selected}
              onPress={() => setStyle(item)}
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
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="hour"
          yKeys={["load"]}
          domainPadding={{ top: 12, bottom: 8 }}
          xAxis={axis}
          yAxis={[axis]}
          frame={{
            ...FRAMES[style],
            lineColor: dark ? "#ffffff80" : "#00000080",
          }}
        >
          {({ points }) => (
            <Line points={points.load} color="#bf5af2" strokeWidth={3} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
