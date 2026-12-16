import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Bar, CartesianChart } from "victory-native";

const PADDINGS = [0, 0.25, 0.5, 0.75];

const DATA = [
  { day: "Mon", orders: 32 },
  { day: "Tue", orders: 41 },
  { day: "Wed", orders: 38 },
  { day: "Thu", orders: 52 },
  { day: "Fri", orders: 61 },
  { day: "Sat", orders: 47 },
  { day: "Sun", orders: 29 },
];

/**
 * Daily orders with adjustable bar gap
 *
 * Orders for Monday to Sunday as blue bars. Chips change the inner padding,
 * which sets the gap between bars. Orders peak on Friday at 61.
 */
export default function BarInnerPadding() {
  const [innerPadding, setInnerPadding] = useState(0.25);
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {PADDINGS.map((padding) => {
          const selected = padding === innerPadding;
          return (
            <Pressable
              key={padding}
              role="radio"
              aria-checked={selected}
              onPress={() => setInnerPadding(padding)}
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
                innerPadding {padding}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["orders"]}
          categoryLayout="band"
          domain={{ y: [0] }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.orders}
              chartBounds={chartBounds}
              innerPadding={innerPadding}
              color="#0a84ff"
              animate={{ type: "timing", duration: 300 }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
