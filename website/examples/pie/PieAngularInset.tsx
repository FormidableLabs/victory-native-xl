import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Pie, PolarChart } from "victory-native";

const STROKE_WIDTHS = [0, 2, 4, 8];

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Spending pie with gap lines
 *
 * A pie of five spending categories, Housing the largest. Chips set the width
 * of the gap lines between slices: 0, 2, 4 or 8 pixels.
 */
export default function PieAngularInset() {
  const [strokeWidth, setStrokeWidth] = useState(4);
  const dark = useColorScheme() === "dark";
  // Lines in the page's background color read as gaps.
  const background = dark ? "#1f1f21" : "#ffffff";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {STROKE_WIDTHS.map((width) => {
          const selected = width === strokeWidth;
          return (
            <Pressable
              key={width}
              role="radio"
              aria-checked={selected}
              onPress={() => setStrokeWidth(width)}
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
                {`${width} px`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <PolarChart
          data={DATA}
          labelKey="label"
          valueKey="value"
          colorKey="color"
        >
          <Pie.Chart>
            {() => (
              <>
                <Pie.Slice />
                <Pie.SliceAngularInset
                  angularInset={{
                    angularStrokeWidth: strokeWidth,
                    angularStrokeColor: background,
                  }}
                />
              </>
            )}
          </Pie.Chart>
        </PolarChart>
      </View>
    </View>
  );
}
