import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { CartesianChart, Line, Scatter, type CurveType } from "victory-native";

const CURVES: CurveType[] = ["linear", "natural", "monotoneX", "bumpX", "step"];

const DATA = [
  { x: 0, y: 12 },
  { x: 1, y: 28 },
  { x: 2, y: 22 },
  { x: 3, y: 46 },
  { x: 4, y: 38 },
  { x: 5, y: 41 },
  { x: 6, y: 18 },
  { x: 7, y: 30 },
];

/**
 * Line with selectable curve type
 *
 * Eight values as a blue line with a dot on each point. Chips switch the curve
 * type: linear, natural, monotoneX, bumpX or step.
 */
export default function LineCurveTypes() {
  const [curveType, setCurveType] = useState<CurveType>("linear");
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {CURVES.map((curve) => {
          const selected = curve === curveType;
          return (
            <Pressable
              key={curve}
              role="radio"
              aria-checked={selected}
              onPress={() => setCurveType(curve)}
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
                {curve}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart data={DATA} xKey="x" yKeys={["y"]} domainPadding={8}>
          {({ points }) => (
            <>
              <Line
                points={points.y}
                curveType={curveType}
                color="#0a84ff"
                strokeWidth={3}
                animate={{ type: "timing", duration: 300 }}
              />
              <Scatter points={points.y} radius={4} color="#0a84ff" />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
