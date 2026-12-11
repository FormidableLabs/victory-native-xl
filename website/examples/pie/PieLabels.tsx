import { View } from "react-native";
import { useFont } from "react-native-skia";
import { Pie, PolarChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

const TOTAL = DATA.reduce((sum, datum) => sum + datum.value, 0);

/**
 * Spending pie with percent labels
 *
 * A pie of five spending categories with a percent label on each slice:
 * Housing 43, Savings 22, Food 16, Leisure 11 and Transport 8 percent.
 */
export default function PieLabels() {
  const font = useFont(inter, 14);

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart>
          {({ slice }) => (
            <Pie.Slice>
              <Pie.Label
                font={font}
                color="#0b1437"
                radiusOffset={0.7}
                text={`${Math.round((slice.value / TOTAL) * 100)}%`}
              />
            </Pie.Slice>
          )}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
