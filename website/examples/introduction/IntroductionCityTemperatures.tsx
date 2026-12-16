import { useState } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { Circle, LinearGradient, Rect, useFont, vec } from "react-native-skia";
import { Area, CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const CITIES = ["Lisbon", "Oslo", "Tokyo"] as const;
type City = (typeof CITIES)[number];

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

// Average daily high in °C.
const DATA = [
  { month: 0, Lisbon: 15, Oslo: 0, Tokyo: 10 },
  { month: 1, Lisbon: 16, Oslo: 1, Tokyo: 11 },
  { month: 2, Lisbon: 19, Oslo: 5, Tokyo: 14 },
  { month: 3, Lisbon: 20, Oslo: 11, Tokyo: 19 },
  { month: 4, Lisbon: 22, Oslo: 16, Tokyo: 23 },
  { month: 5, Lisbon: 26, Oslo: 20, Tokyo: 26 },
  { month: 6, Lisbon: 28, Oslo: 22, Tokyo: 30 },
  { month: 7, Lisbon: 28, Oslo: 21, Tokyo: 31 },
  { month: 8, Lisbon: 26, Oslo: 16, Tokyo: 27 },
  { month: 9, Lisbon: 22, Oslo: 10, Tokyo: 22 },
  { month: 10, Lisbon: 18, Oslo: 4, Tokyo: 17 },
  { month: 11, Lisbon: 15, Oslo: 1, Tokyo: 12 },
];

/**
 * Monthly highs by city as an area
 *
 * Average daily high in degrees Celsius by month for Lisbon, Oslo or Tokyo, as
 * a blue line over a fading area. Chips pick the city. Move the pointer over
 * the chart, or press and hold, then drag.
 */
export default function IntroductionCityTemperatures() {
  const [city, setCity] = useState<City>("Lisbon");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { Lisbon: 0, Oslo: 0, Tokyo: 0 },
  });

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {CITIES.map((name) => {
          const selected = name === city;
          return (
            <Pressable
              key={name}
              role="radio"
              aria-checked={selected}
              onPress={() => setCity(name)}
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
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="month"
          yKeys={["Lisbon", "Oslo", "Tokyo"]}
          xAxis={{ ...axis, formatXLabel: (month) => MONTHS[month] ?? "" }}
          yAxis={[{ ...axis, formatYLabel: (value) => `${value}°` }]}
          chartPressState={state}
        >
          {({ points, chartBounds }) => (
            <>
              <Area
                points={points[city]}
                y0={chartBounds.bottom}
                curveType="monotoneX"
                animate={{ type: "timing", duration: 500 }}
              >
                <LinearGradient
                  start={vec(0, chartBounds.top)}
                  end={vec(0, chartBounds.bottom)}
                  colors={["#0a84ff59", "#0a84ff00"]}
                />
              </Area>
              <Line
                points={points[city]}
                curveType="monotoneX"
                color="#0a84ff"
                strokeWidth={3}
                animate={{ type: "timing", duration: 500 }}
              />
              {isActive && (
                <>
                  <Rect
                    x={state.x.position}
                    y={chartBounds.top}
                    width={1}
                    height={chartBounds.bottom - chartBounds.top}
                    color={dark ? "#ffffff66" : "#00000040"}
                  />
                  <Circle
                    cx={state.x.position}
                    cy={state.y[city].position}
                    r={6}
                    color="#0a84ff"
                  />
                </>
              )}
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
