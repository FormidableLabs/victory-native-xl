import { View } from "react-native";
import { Pie, PolarChart } from "victory-native";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

/**
 * Monthly spending as a pie
 *
 * A pie of five spending categories: Housing 1200, Food 450, Transport 220,
 * Leisure 310 and Savings 600, in five colors. Housing is the largest slice.
 */
export default function PieBasic() {
  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart />
      </PolarChart>
    </View>
  );
}
