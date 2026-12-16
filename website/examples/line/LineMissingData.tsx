import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { CartesianChart, Line, Scatter } from "victory-native";

// The sensor was offline at these hours: their readings are `null`.
const OFFLINE = new Set([5, 6, 7, 15, 16]);

const DATA = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  temperature: OFFLINE.has(hour) ? null : 14 + 6 * Math.sin((hour - 9) / 3.8),
}));

/**
 * Hourly temperature with offline gaps
 *
 * Temperature over 24 hours as a blue line with dots. The sensor is offline for
 * hours 5 to 7 and 15 to 16, which leaves gaps. Chips choose whether the line
 * bridges them.
 */
export default function LineMissingData() {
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
        <CartesianChart
          data={DATA}
          xKey="hour"
          yKeys={["temperature"]}
          domainPadding={8}
        >
          {({ points }) => (
            <>
              <Line
                points={points.temperature}
                connectMissingData={connectMissingData}
                curveType="monotoneX"
                color="#0a84ff"
                strokeWidth={3}
              />
              <Scatter points={points.temperature} radius={3} color="#0a84ff" />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
