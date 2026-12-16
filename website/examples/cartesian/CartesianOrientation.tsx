import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import {
  Bar,
  CartesianChart,
  HorizontalBar,
  type CartesianChartOrientation,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const ORIENTATIONS: CartesianChartOrientation[] = ["vertical", "horizontal"];

const DATA = [
  { channel: "Search", signups: 48 },
  { channel: "Social", signups: 36 },
  { channel: "Email", signups: 27 },
  { channel: "Referral", signups: 19 },
  { channel: "Ads", signups: 12 },
];

/**
 * Signups by channel, flipping orientation
 *
 * Five bars of signups: Search 48, Social 36, Email 27, Referral 19 and Ads
 * 12, in falling order. Chips switch the bars between vertical and horizontal.
 */
export default function CartesianOrientation() {
  const [orientation, setOrientation] =
    useState<CartesianChartOrientation>("horizontal");
  const horizontal = orientation === "horizontal";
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
        {ORIENTATIONS.map((item) => {
          const selected = item === orientation;
          return (
            <Pressable
              key={item}
              role="radio"
              aria-checked={selected}
              onPress={() => setOrientation(item)}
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
          xKey="channel"
          yKeys={["signups"]}
          orientation={orientation}
          categoryLayout="band"
          padding={{ top: 12 }}
          // The value axis starts at 0: x when horizontal, y when vertical.
          domain={horizontal ? { x: [0] } : { y: [0] }}
          xAxis={axis}
          yAxis={[{ ...axis, tickCount: horizontal ? DATA.length : 5 }]}
        >
          {({ points, chartBounds }) =>
            horizontal ? (
              <HorizontalBar
                points={points.signups}
                chartBounds={chartBounds}
                color="#159ab0"
                roundedCorners={{ topRight: 6, bottomRight: 6 }}
              />
            ) : (
              <Bar
                points={points.signups}
                chartBounds={chartBounds}
                color="#159ab0"
                roundedCorners={{ topLeft: 6, topRight: 6 }}
              />
            )
          }
        </CartesianChart>
      </View>
    </View>
  );
}
