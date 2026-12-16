import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Area, CartesianChart } from "victory-native";

// The meter sent no reading on these days: their values are `null`.
const MISSING = new Set([6, 7, 8, 19]);

const DATA = Array.from({ length: 28 }, (_, day) => ({
  day,
  energy: MISSING.has(day) ? null : 32 + 9 * Math.sin(day / 3.2),
}));

/**
 * Daily energy readings with gaps
 *
 * Daily energy readings over 28 days as an amber area. Four days have no
 * reading and leave gaps. Chips choose whether the area bridges the gaps.
 */
export default function AreaMissingData() {
  const [connectMissingData, setConnectMissingData] = useState(false);
  const dark = useColorScheme() === "dark";
  const text = dark ? "#e4e4e7" : "#27272a";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: text, fontSize: 13 }}>connectMissingData</Text>
        {[false, true].map((value) => {
          const selected = value === connectMissingData;
          return (
            <Pressable
              key={String(value)}
              role="radio"
              aria-checked={selected}
              onPress={() => setConnectMissingData(value)}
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
                  color: selected ? (dark ? "#0b1437" : "#ffffff") : text,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {String(value)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart data={DATA} xKey="day" yKeys={["energy"]}>
          {({ points, chartBounds }) => (
            <Area
              points={points.energy}
              y0={chartBounds.bottom}
              connectMissingData={connectMissingData}
              curveType="monotoneX"
              color="#d97706"
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
