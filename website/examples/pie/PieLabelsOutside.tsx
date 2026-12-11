import { View, useColorScheme } from "react-native";
import { Text, useFont } from "react-native-skia";
import { Pie, PolarChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Spending donut with outside labels
 *
 * A donut of five spending categories in a smaller circle. Each slice has a
 * name label outside the ring: Housing, Food, Transport, Leisure and Savings.
 */
export default function PieLabelsOutside() {
  const font = useFont(inter, 13);
  const color = useColorScheme() === "dark" ? "#e4e4e7" : "#27272a";

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        {/* A pie smaller than the canvas leaves room for the labels. */}
        <Pie.Chart size={170} innerRadius="55%">
          {({ slice }) => (
            <Pie.Slice>
              <Pie.Label radiusOffset={1.15}>
                {({ x, y, midAngle }) => {
                  if (!font) return null;
                  const width = font.measureText(slice.label).width;
                  // Right of the center, the text starts at the point;
                  // left of it, the text ends there.
                  const onRight = Math.cos((midAngle * Math.PI) / 180) >= 0;
                  return (
                    <Text
                      font={font}
                      text={slice.label}
                      x={onRight ? x : x - width}
                      y={y + 4}
                      color={color}
                    />
                  );
                }}
              </Pie.Label>
            </Pie.Slice>
          )}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
