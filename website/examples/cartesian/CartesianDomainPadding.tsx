import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, Scatter } from "victory-native";
import inter from "../assets/inter-medium.ttf";

type Option = "none" | "domain" | "domainPadding" | "padding";

const OPTIONS: Option[] = ["none", "domain", "domainPadding", "padding"];

const DATA = [
  { week: 1, visits: 34 },
  { week: 2, visits: 41 },
  { week: 3, visits: 38 },
  { week: 4, visits: 52 },
  { week: 5, visits: 49 },
  { week: 6, visits: 61 },
  { week: 7, visits: 58 },
  { week: 8, visits: 72 },
];

/**
 * Weekly visits with padding options
 *
 * A blue line with a dot at each of eight weekly visit counts, rising from 34
 * to 72, inside a frame. Chips switch between the domain, domainPadding and
 * padding props.
 */
export default function CartesianDomainPadding() {
  const [option, setOption] = useState<Option>("domainPadding");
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
        {OPTIONS.map((item) => {
          const selected = item === option;
          return (
            <Pressable
              key={item}
              role="radio"
              aria-checked={selected}
              onPress={() => setOption(item)}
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
          xKey="week"
          yKeys={["visits"]}
          domain={option === "domain" ? { y: [0, 100] } : undefined}
          domainPadding={option === "domainPadding" ? 24 : undefined}
          padding={option === "padding" ? 24 : undefined}
          xAxis={axis}
          yAxis={[axis]}
          frame={{ lineColor: dark ? "#ffffff66" : "#00000066", lineWidth: 1 }}
        >
          {({ points }) => (
            <>
              <Line points={points.visits} color="#0a84ff" strokeWidth={3} />
              <Scatter points={points.visits} radius={6} color="#0a84ff" />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
